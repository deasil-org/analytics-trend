import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute, renderSending } from "../lib/render.tsx";
import { json, mockApi } from "../lib/test-fixtures.ts";
import { safeNext } from "../lib/url.ts";
import { action, loader, ConnectView, type Described } from "./oauth-authorize.tsx";
import { LOCALES } from "../i18n/locales.ts";

// The approval page.

const ACME = { id: "a1", name: "Acme", role: "admin", mayUse: true, canManage: true };
const BETA = { id: "a2", name: "Beta", role: "read", mayUse: true, canManage: false };
const DESCRIBED: Described = {
    client: { name: "Claude", host: "claude.ai", local: false },
    scope: "read",
    accounts: [ACME],
};
const PARAMS = {
    client_id: "c1",
    redirect_uri: "https://claude.ai/cb?x=1&y=2",
    response_type: "code",
};

const view = (described: Partial<Described> = {}) => (
    <ConnectView described={{ ...DESCRIBED, ...described }} params={PARAMS} error={null} />
);

describe("ConnectView", () => {
    it("names the app and the host it sends you back to", () => {
        renderRoute(view());
        expect(screen.getByText("Claude").tagName).toBe("STRONG");
        expect(screen.getByText("claude.ai").tagName).toBe("STRONG");
    });

    it("warns when the app is on this computer", () => {
        const { unmount } = renderRoute(view());
        expect(screen.queryByText(/runs on your own computer/)).toBeNull();
        unmount();
        renderRoute(view({ client: { name: "Tool", host: "localhost", local: true } }));
        expect(
            screen.getByText(/runs on your own computer, where any program can use any name/),
        ).toBeTruthy();
    });

    it("offers manage only to a Write or Admin", () => {
        const { unmount } = renderRoute(view({ accounts: [BETA] }));
        expect(screen.getByRole("radio", { name: "Read reports" })).toBeTruthy();
        expect(screen.queryByRole("radio", { name: /create and change goals/ })).toBeNull();
        unmount();
        renderRoute(view());
        expect(screen.getByRole("radio", { name: /create and change goals/ })).toBeTruthy();
    });

    // A manage connection is a manage token: it may create projects too, and the
    // page that makes tokens already says so. The approval must not say less.
    it("describes manage as the token page does, in every language", async () => {
        for (const locale of LOCALES) {
            const connect = (await import(`../i18n/messages/${locale}/connect.ts`)).default as {
                accessManage: string;
            };
            const account = (await import(`../i18n/messages/${locale}/account.ts`)).default as {
                kindManage: string;
            };
            expect(connect.accessManage, locale).toBe(account.kindManage);
        }
    });

    it("preselects manage only when the app asked for it", () => {
        const { unmount } = renderRoute(view());
        expect(
            (screen.getByRole("radio", { name: "Read reports" }) as HTMLInputElement).checked,
        ).toBe(true);
        expect(
            (screen.getByRole("radio", { name: /create and change goals/ }) as HTMLInputElement)
                .checked,
        ).toBe(false);
        unmount();
        renderRoute(view({ scope: "manage" }));
        expect(
            (screen.getByRole("radio", { name: /create and change goals/ }) as HTMLInputElement)
                .checked,
        ).toBe(true);
    });

    it("preselects 1 month among 1 week, 2 weeks, 1 month and 6 months", async () => {
        const user = userEvent.setup();
        const { container } = renderRoute(view());
        const trigger = screen.getByRole("button", { name: /Stays connected for/ });
        expect(trigger).toHaveTextContent("1 month");
        // What the form posts, from the select behind the list.
        expect(container.querySelector<HTMLSelectElement>('select[name="expiry"]')?.value).toBe(
            "1m",
        );
        await user.click(trigger);
        expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual([
            "1 week",
            "2 weeks",
            "1 month",
            "6 months",
        ]);
    });

    it("chooses the account when more than one may be used", async () => {
        const user = userEvent.setup();
        renderRoute(
            view({ accounts: [ACME, BETA, { ...BETA, id: "a3", name: "Off", mayUse: false }] }),
        );
        await user.click(screen.getByRole("button", { name: /Account/ }));
        expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual([
            "Acme",
            "Beta",
        ]);
    });

    it("offers only Cancel, and the Admin line, without the switch", () => {
        renderRoute(view({ accounts: [{ ...BETA, mayUse: false }] }));
        expect(
            screen.getByText("An Admin can allow you access tokens on Account → Members."),
        ).toBeTruthy();
        expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
        expect(screen.queryByLabelText("Stays connected for")).toBeNull();
    });

    it("shows an error and no form", () => {
        renderRoute(
            <ConnectView described={null} params={PARAMS} error="That app is not known." />,
        );
        expect(screen.getByText("That app is not known.")).toBeTruthy();
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            "This connection cannot be made",
        );
        expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
    });

    it("offers the way back to the app by its host, as a link the person follows", () => {
        renderRoute(
            <ConnectView
                described={null}
                params={PARAMS}
                error="The app's request could not be accepted."
                back="https://app.example/cb?error=invalid_request"
            />,
        );
        expect(screen.getByRole("link", { name: "Back to app.example" })).toHaveAttribute(
            "href",
            "https://app.example/cb?error=invalid_request",
        );
    });

    it("sends a decision once when Allow is clicked twice", async () => {
        const { sends } = renderSending(view());
        const user = userEvent.setup();
        await user.dblClick(screen.getByRole("button", { name: "Allow" }));
        expect(sends()).toBe(1);
    });

    it("renders in the login's language, not the address's", () => {
        renderRoute(view(), { locale: "de", path: "/fr/oauth/authorize" });
        expect(screen.getByRole("button", { name: "Zulassen" })).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            view({
                accounts: [ACME, BETA],
                client: { name: "Tool", host: "localhost", local: true },
            }),
        );
        await expectNoAxeViolations(container);
    });
});

const URL_IN = `http://localhost/oauth/authorize?client_id=c1&redirect_uri=${encodeURIComponent("https://app.example/cb?x=1&y=2")}&response_type=code`;
const get = (url = URL_IN) =>
    loader({ request: new Request(url, { headers: { cookie: "analyticstrend_session=s" } }) });
const caught = (promise: Promise<unknown>) =>
    promise.then(
        () => null,
        (thrown: unknown) => thrown as Response,
    );

describe("loader", () => {
    it("sends someone not signed in to sign-in with the whole request as next", async () => {
        const mock = mockApi((_m, path) =>
            path.startsWith("/api/oauth/authorize") ? json({ error: "no" }, 401) : undefined,
        );
        try {
            const response = await caught(get());
            expect(response?.status).toBe(302);
            const location = response!.headers.get("location")!;
            expect(location.startsWith("/login?next=")).toBe(true);
            const next = location.slice("/login?next=".length);
            const back = safeNext(decodeURIComponent(next));
            const original = new URL(URL_IN);
            expect(back).toBe(original.pathname + original.search);
            expect(new URL(back!, "http://x").searchParams.get("redirect_uri")).toBe(
                "https://app.example/cb?x=1&y=2",
            );
            // The API was asked the same request, query intact.
            expect(mock.calls[0]).toBe(`GET /api/oauth/authorize${original.search}`);
        } finally {
            mock.restore();
        }
    });

    // Anyone may register an app and name its return address, so sending the
    // browser there at once would make this page a link that starts here and
    // lands on anyone's site. The app's error is shown here instead, with a
    // link back that names the host, for the person to follow or not.
    it("shows an error the app made, with a link back, rather than sending the browser there", async () => {
        const mock = mockApi((_m, path) =>
            path.startsWith("/api/oauth/authorize")
                ? json({ redirect: "https://app.example/cb?error=invalid_request" }, 400)
                : undefined,
        );
        try {
            const data = (await get()) as { described: null; back: string; error: string };
            expect(data).toMatchObject({
                described: null,
                back: "https://app.example/cb?error=invalid_request",
            });
            expect(data.error).toBe("The app's request could not be accepted.");
        } finally {
            mock.restore();
        }
    });

    it("answers an error without a form, in the login's language", async () => {
        const mock = mockApi((_m, path) =>
            path.startsWith("/api/oauth/authorize")
                ? json({ error: "Diese App ist unbekannt." }, 400)
                : path === "/api/me/locale"
                  ? json({ locale: "de" })
                  : undefined,
        );
        try {
            const data = (await get()) as {
                error: string;
                described: null;
                messages: { connect: { allow: string } };
            };
            expect(data).toMatchObject({ error: "Diese App ist unbekannt.", described: null });
            expect(data.messages.connect.allow).toBe("Zulassen");
        } finally {
            mock.restore();
        }
    });

    it("answers the description with the login's language", async () => {
        const mock = mockApi((_m, path) =>
            path.startsWith("/api/oauth/authorize")
                ? json(DESCRIBED)
                : path === "/api/me/locale"
                  ? json({ locale: "de" })
                  : undefined,
        );
        try {
            const data = (await get()) as {
                described: Described;
                params: Record<string, string>;
                messages: { connect: { allow: string } };
            };
            expect(data.described).toEqual(DESCRIBED);
            expect(data.params.redirect_uri).toBe("https://app.example/cb?x=1&y=2");
            expect(data.messages.connect.allow).toBe("Zulassen");
        } finally {
            mock.restore();
        }
    });
});

describe("action", () => {
    const post = (fields: Record<string, string>) => {
        const form = new FormData();
        for (const [name, value] of Object.entries(fields)) form.set(name, value);
        return action({
            request: new Request("http://localhost/oauth/authorize", {
                method: "POST",
                body: form,
                headers: { cookie: "analyticstrend_session=s" },
            }),
        });
    };

    it("posts the decision and goes where the API says", async () => {
        let sent: Record<string, string> = {};
        const mock = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/oauth/authorize") {
                sent = JSON.parse(String(init?.body));
                return json({ redirect: "http://localhost:5555/cb?code=x" });
            }
            return undefined;
        });
        try {
            const response = (await post({
                ...PARAMS,
                decision: "allow",
                accountId: "a1",
                kind: "read",
                expiry: "1m",
                junk: "no",
            })) as Response;
            expect(response.headers.get("location")).toBe("http://localhost:5555/cb?code=x");
            expect(sent).toEqual({
                ...PARAMS,
                decision: "allow",
                accountId: "a1",
                kind: "read",
                expiry: "1m",
            });
        } finally {
            mock.restore();
        }
    });

    it("sends an expired session to sign-in with the approval request as next", async () => {
        const mock = mockApi((method, path) =>
            method === "POST" && path === "/api/oauth/authorize"
                ? json({ error: "no" }, 401)
                : undefined,
        );
        try {
            const response = (await post({
                ...PARAMS,
                decision: "allow",
                accountId: "a1",
            })) as Response;
            expect(response.status).toBe(302);
            const location = response.headers.get("location")!;
            expect(location.startsWith("/login?next=")).toBe(true);
            const back = safeNext(decodeURIComponent(location.slice("/login?next=".length)))!;
            const url = new URL(back, "http://x");
            expect(url.pathname).toBe("/oauth/authorize");
            // Exactly the request's own parameters, none of the decision's.
            expect(Object.fromEntries(url.searchParams)).toEqual(PARAMS);
        } finally {
            mock.restore();
        }
    });

    it("shows the API's error", async () => {
        const mock = mockApi(() => json({ error: "Zu viele Tokens." }, 400));
        try {
            expect(await post({ ...PARAMS, decision: "allow" })).toEqual({
                error: "Zu viele Tokens.",
            });
        } finally {
            mock.restore();
        }
    });
});
