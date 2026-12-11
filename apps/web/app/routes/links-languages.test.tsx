import { afterEach, describe, expect, it, vi } from "vitest";
import { englishLeft } from "../i18n/english-left.ts";
import { hasAlternates } from "../i18n/public-routes.ts";
import { renderRoute } from "../lib/render.tsx";
import { ConfirmEmailView } from "./confirm-email.tsx";
import { ResendView } from "./confirm-email-resend.tsx";
import { action as invitationAction, InvitationPage, type InvitationInfo } from "./invitation.tsx";
import { UnsubscribeView } from "./unsubscribe.tsx";

// The pages emails link to: confirming an address,
// unsubscribing, and an invitation, each in the language of its address,
// which is its email's recipient's (or, for an invitation, its inviter's).

const INVITATION: InvitationInfo = {
    accountName: "Acme",
    email: "bob@acme.test",
    role: "write",
    invitedByEmail: "ana@acme.test",
    open: true,
    hasLogin: false,
    projectGone: false,
};

const PAGES = {
    "a confirmation link": () => <ConfirmEmailView state={{ email: "bob@acme.test" }} />,
    "a dead confirmation link": () => <ConfirmEmailView state={{ dead: true, signedIn: false }} />,
    "a new confirmation link": () => <ResendView email="bob@acme.test" result={null} />,
    "an unsubscribe link": () => (
        <UnsubscribeView state={{ kind: "weekly-report", accountName: "Acme", on: true }} />
    ),
    "an invitation": () => (
        <InvitationPage token="t" invitation={INVITATION} signedInAs={null} error={null} />
    ),
    "a closed invitation": () => (
        <InvitationPage
            token="t"
            invitation={{ ...INVITATION, open: false }}
            signedInAs={null}
            error={null}
        />
    ),
};

describe("the pages emails link to", () => {
    it("are in every language", () => {
        for (const path of [
            "/confirm-email",
            "/confirm-email/abc",
            "/unsubscribe/abc",
            "/invitations/abc",
        ])
            expect(hasAlternates(path), path).toBe(true);
    });
});

describe.each(["fr", "es", "pt", "de"] as const)("in %s", (locale) => {
    it.each(Object.keys(PAGES) as (keyof typeof PAGES)[])("%s leaves no English", (name) => {
        const { container } = renderRoute(PAGES[name](), {
            locale,
            path: `/${locale}/invitations/t`,
        });
        expect(englishLeft(container, locale, ["links", "common"])).toEqual([]);
    });
});

describe("an invitation opened in Portuguese", () => {
    afterEach(() => vi.unstubAllGlobals());

    // The new login starts in the invitation page's language.
    it("signs up a new login in Portuguese", async () => {
        const fetch = vi.fn(
            async () => new Response(JSON.stringify({ accountId: "a1" }), { status: 201 }),
        );
        vi.stubGlobal("fetch", fetch);
        const form = new FormData();
        form.set("intent", "signup");
        form.set("password", "a-long-enough-password");
        const result = (await invitationAction({
            request: new Request("http://localhost/pt/invitations/t", {
                method: "POST",
                body: form,
            }),
            params: { token: "t" },
        })) as Response;
        const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
        expect(JSON.parse(String(init.body))).toMatchObject({ locale: "pt" });
        expect(result.headers.get("location")).toBe("/pt/login/setup");
    });
});
