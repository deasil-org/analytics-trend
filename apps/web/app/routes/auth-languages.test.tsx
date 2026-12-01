import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LOCALES, type Locale } from "../i18n/locales.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { mockApi } from "../lib/test-fixtures.ts";
import { ForgotPasswordForm } from "./forgot-password.tsx";
import { LoginCodeForm } from "./login-code.tsx";
import { LostView } from "./login-lost.tsx";
import { RecoveryCodesView, SetupForm } from "./login-setup.tsx";
import { action as loginAction, LoginForm } from "./login.tsx";
import { ResetPasswordForm } from "./reset-password.tsx";
import { action as signupAction, SignupForm } from "./signup.tsx";
import { ResetLinkView } from "./two-factor-reset.tsx";

// Signing up and signing in, in every language (translations, release 1):
// each screen in its page's language, its links and redirects staying in it,
// and sign-up giving the new login the page's language.

const prefix = (locale: Locale) => (locale === "en" ? "" : `/${locale}`);
const own = (container: HTMLElement) =>
    [...container.querySelectorAll("a[href^='/']")]
        .map((link) => link.getAttribute("href")!)
        .filter((href) => href !== "/projects");

const setup = { key: "ABCD EFGH", uri: "otpauth://totp/x", qrSvg: "<svg></svg>" };

describe.each(LOCALES)("the sign-in screens in %s", (locale) => {
    const t = allMessages(locale).auth!;
    const render = (element: React.ReactElement, path: string) =>
        renderRoute(element, { locale, path: `${prefix(locale)}${path}` });

    const screens: [string, () => ReturnType<typeof render>, string][] = [
        [
            "sign-up",
            () => render(<SignupForm error={null} inviteRequired={false} />, "/signup"),
            t.signupTitle,
        ],
        ["sign-in", () => render(<LoginForm error={null} />, "/login"), t.signInTitle],
        [
            "forgotten password",
            () => render(<ForgotPasswordForm sent={false} error={null} />, "/forgot-password"),
            t.forgotTitle,
        ],
        [
            "new password",
            () => render(<ResetPasswordForm token="x" error={null} />, "/reset-password"),
            t.newPasswordTitle,
        ],
        [
            "code",
            () =>
                render(
                    <LoginCodeForm email="a@b.test" error={null} recovery={false} next={null} />,
                    "/login/code",
                ),
            t.codeTitle,
        ],
        [
            "setup",
            () => render(<SetupForm setup={setup} error={null} />, "/login/setup"),
            t.setupTitle,
        ],
        [
            "recovery codes",
            () =>
                render(
                    <RecoveryCodesView codes={["aaaa-bbbb"]} next="/projects" />,
                    "/login/setup",
                ),
            t.saveCodesTitle,
        ],
        [
            "lost authenticator",
            () => render(<LostView result={null} />, "/login/lost"),
            t.lostAuthenticator,
        ],
        [
            "a waiting reset",
            () => render(<LostView result={{ dueAt: "2026-11-10T00:00:00Z" }} />, "/login/lost"),
            t.resetWaitingTitle,
        ],
        [
            "the reset link",
            () => render(<ResetLinkView state={{ email: "a@b.test" }} />, "/two-factor-reset/x"),
            t.resetTwoFactorTitle,
        ],
    ];

    it.each(screens)(
        "titles the %s screen in that language, and links within it",
        (_name, show, title) => {
            const { container } = show();
            expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(title);
            for (const href of own(container))
                expect(href.startsWith(`${prefix(locale)}/`), href).toBe(true);
        },
    );

    it.each(screens)("has no accessibility violations on the %s screen", async (_name, show) => {
        const { container } = show();
        await expectNoAxeViolations(container);
    });

    it("writes a waiting reset's day as the language writes dates", () => {
        render(<LostView result={{ dueAt: "2026-11-10T00:00:00Z" }} />, "/login/lost");
        const day = new Intl.DateTimeFormat(locale, {
            day: "numeric",
            month: "long",
            timeZone: "UTC",
        }).format(new Date("2026-11-10T00:00:00Z"));
        expect(document.body.textContent).toContain(day);
    });
});

const post = (url: string, fields: Record<string, string>, address: string) =>
    new Request(url, {
        method: "POST",
        body: new URLSearchParams(fields),
        headers: { "x-forwarded-for": address },
    });

describe.each(LOCALES.filter((locale) => locale !== "en"))(
    "signing up and in from the %s pages",
    (locale) => {
        it("gives the new login the page's language, asks the API in it, and goes on in it", async () => {
            let body: Record<string, unknown> = {};
            let language: string | null = null;
            const api = mockApi((_method, _path, init) => {
                body = JSON.parse(String(init?.body));
                language = new Headers(init?.headers).get("accept-language");
                return new Response("{}", { status: 201 });
            });
            const response = (await signupAction({
                request: post(
                    `https://analyticstrend.com/${locale}/signup`,
                    { accountName: "x", email: "a@b.test", password: "a-long-enough-password" },
                    `192.0.2.${80 + LOCALES.indexOf(locale)}`,
                ),
            })) as Response;
            api.restore();
            expect(body.locale).toBe(locale);
            expect(language).toBe(locale);
            expect(response.headers.get("location")).toBe(`/${locale}/login/setup`);
        });

        it("goes on to the code in the page's language after the password", async () => {
            const api = mockApi(
                () => new Response(JSON.stringify({ step: "code" }), { status: 200 }),
            );
            const response = (await loginAction({
                request: post(
                    `https://analyticstrend.com/${locale}/login`,
                    { email: "a@b.test", password: "x" },
                    "192.0.2.90",
                ),
            })) as Response;
            api.restore();
            expect(response.headers.get("location")).toBe(`/${locale}/login/code`);
        });

        it("says a wrong password in the page's language", async () => {
            const api = mockApi(() => new Response("{}", { status: 401 }));
            const result = (await loginAction({
                request: post(
                    `https://analyticstrend.com/${locale}/login`,
                    { email: "a@b.test", password: "x" },
                    "192.0.2.91",
                ),
            })) as { error: string };
            api.restore();
            expect(result.error).toBe(allMessages(locale).auth!.wrongEmailOrPassword);
        });
    },
);
