import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { json, mockApi } from "../lib/test-fixtures.ts";
import { action, InvitationPage, loader, type InvitationInfo } from "./invitation.tsx";

const OPEN: InvitationInfo = {
    accountName: "Acme",
    email: "bob@acme.test",
    role: "write",
    invitedByEmail: "founder@acme.test",
    open: true,
    hasLogin: false,
    projectGone: false,
};

function page(overrides: Partial<Parameters<typeof InvitationPage>[0]> = {}) {
    return renderRoute(
        <InvitationPage
            token="tok"
            invitation={OPEN}
            signedInAs={null}
            error={null}
            {...overrides}
        />,
    );
}

describe("InvitationPage", () => {
    it("says who invited whom, to what, as what", () => {
        page();
        expect(screen.getByRole("heading", { name: "Join Acme" })).toBeTruthy();
        expect(
            screen.getByText(/founder@acme\.test invited bob@acme\.test to join as Write/),
        ).toBeTruthy();
    });

    it("offers a password for an address with no login yet", () => {
        page();
        expect(screen.getByLabelText("Password")).toBeRequired();
        expect(screen.getByRole("button", { name: "Create login and join" })).toBeTruthy();
    });

    it("sends an address with a login to sign in and come back", () => {
        page({ invitation: { ...OPEN, hasLogin: true } });
        expect(screen.getByRole("link", { name: "Sign in to join" })).toHaveAttribute(
            "href",
            "/login?next=%2Finvitations%2Ftok",
        );
    });

    it("offers to join when signed in as the invited address", () => {
        page({ signedInAs: "bob@acme.test" });
        expect(screen.getByRole("button", { name: "Join Acme" })).toBeTruthy();
    });

    it("asks someone signed in as another address to sign out first", () => {
        page({ signedInAs: "eve@acme.test" });
        expect(screen.getByText(/You're signed in as eve@acme\.test/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Sign out" }).closest("form")).toHaveAttribute(
            "action",
            "/logout",
        );
        expect(screen.queryByRole("button", { name: "Join Acme" })).toBeNull();
    });

    it("explains a closed invitation and who to ask", () => {
        page({ invitation: { ...OPEN, open: false } });
        expect(screen.getByRole("heading", { name: "This invitation has closed" })).toBeTruthy();
        expect(screen.getByText(/Ask founder@acme\.test for a new one/)).toBeTruthy();
    });

    it("says the project is gone, and offers no way to join, when every project it was for was deleted", () => {
        for (const signedInAs of [null, "bob@acme.test"]) {
            const { unmount } = page({ invitation: { ...OPEN, projectGone: true }, signedInAs });
            expect(
                screen.getByText("The project this invitation was for is no longer available."),
            ).toBeTruthy();
            expect(screen.queryByRole("button", { name: /join/i })).toBeNull();
            expect(screen.queryByLabelText("Password")).toBeNull();
            unmount();
        }
    });

    it("says plainly when there is no such invitation", () => {
        page({ invitation: null });
        expect(screen.getByRole("heading", { name: "Invitation not found" })).toBeTruthy();
    });

    it("has no accessibility violations in any state", async () => {
        for (const overrides of [
            {},
            { signedInAs: "bob@acme.test" },
            { signedInAs: "eve@acme.test" },
            { invitation: null },
            { invitation: { ...OPEN, hasLogin: true } },
            { invitation: { ...OPEN, projectGone: true } },
        ]) {
            const { container, unmount } = page(overrides);
            await expectNoAxeViolations(container);
            unmount();
        }
    });
});

describe("invitation loader and action", () => {
    it("reads the invitation, and who is signed in if anyone", async () => {
        const api = mockApi((method, path) => {
            if (path === "/api/invitations/tok") return json(OPEN);
            if (path === "/api/me") return json({ error: "Not signed in" }, 401);
            return undefined;
        });
        const data = await loader({
            request: new Request("http://localhost/invitations/tok"),
            params: { token: "tok" },
        });
        api.restore();

        expect(data).toMatchObject({ token: "tok", invitation: OPEN, signedInAs: null });
    });

    it("treats a vanished invitation as not found rather than failing", async () => {
        const api = mockApi((method, path) =>
            path === "/api/invitations/tok"
                ? json({ error: "No such invitation" }, 404)
                : json({}, 401),
        );
        const data = await loader({
            request: new Request("http://localhost/invitations/tok"),
            params: { token: "tok" },
        });
        api.restore();

        expect(data.invitation).toBeNull();
    });

    it("joins and lands in the new account", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/invitations/tok/accept"
                ? new Response(JSON.stringify({ accountId: "a1" }), {
                      status: 200,
                      headers: { "content-type": "application/json", "set-cookie": "s=joined" },
                  })
                : undefined,
        );
        const form = new FormData();
        form.set("intent", "accept");
        const response = (await action({
            request: new Request("http://localhost/invitations/tok", {
                method: "POST",
                body: form,
            }),
            params: { token: "tok" },
        })) as Response;
        api.restore();

        expect(response.headers.get("location")).toBe("/projects");
        expect(response.headers.get("set-cookie")).toContain("joined");
    });

    it("shows the API's reason when joining is refused", async () => {
        const api = mockApi(() =>
            json(
                { error: "This invitation has expired or been withdrawn. Ask for a new one." },
                410,
            ),
        );
        const form = new FormData();
        form.set("intent", "signup");
        form.set("password", "a-long-enough-password");
        const result = await action({
            request: new Request("http://localhost/invitations/tok", {
                method: "POST",
                body: form,
            }),
            params: { token: "tok" },
        });
        api.restore();

        expect(result).toEqual({
            error: "This invitation has expired or been withdrawn. Ask for a new one.",
        });
    });
});
