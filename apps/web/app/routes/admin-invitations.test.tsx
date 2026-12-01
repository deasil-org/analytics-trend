import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNotFoundToNonOperators, OPERATOR, post } from "../lib/admin-test-fixtures.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";
import { action, InvitationsView, loader, type AdminInvitation } from "./admin-invitations.tsx";

const INVITATION: AdminInvitation = {
    id: "i1",
    accountId: "a1",
    accountName: "Acme",
    email: "bob@acme.test",
    role: "write",
    invitedByEmail: "founder@acme.test",
    expiresAt: "2026-10-09T09:00:00.000Z",
    emailState: { status: "failed", at: "2026-10-02T09:00:01.000Z", error: "550 no" },
};

function renderView(overrides: Partial<Parameters<typeof InvitationsView>[0]> = {}) {
    return renderRoute(
        <InvitationsView
            context={OPERATOR}
            invitations={[INVITATION]}
            notice={null}
            {...overrides}
        />,
    );
}

describe("InvitationsView", () => {
    it("lists each open invitation with its account, role, expiry and latest email", () => {
        renderView();
        const row = screen.getByRole("row", { name: /bob@acme\.test/ });
        expect(within(row).getByText("Acme")).toBeTruthy();
        expect(within(row).getByText("write")).toBeTruthy();
        expect(within(row).getByText("founder@acme.test")).toBeTruthy();
        expect(within(row).getByText("Oct 9, 2026, 9:00 AM UTC")).toBeTruthy();
        expect(within(row).getByText("Failed Oct 2, 2026, 9:00 AM UTC: 550 no")).toBeTruthy();
    });

    it("offers a resend for each, posting which invitation", () => {
        renderView();
        const form = screen
            .getByRole("button", { name: "Resend invitation to bob@acme.test" })
            .closest("form")!;
        expect(within(form).getByDisplayValue("resend")).toHaveAttribute("name", "intent");
        expect(within(form).getByDisplayValue("i1")).toHaveAttribute("name", "invitationId");
    });

    it("says so when there are none", () => {
        renderView({ invitations: [] });
        expect(screen.getByText("No open invitations.")).toBeTruthy();
    });

    it("is marked in the operator menu", () => {
        renderView();
        expect(screen.getByRole("link", { name: "Invitations" })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderView({ notice: { text: "Sent to bob@acme.test." } });
        await expectNoAxeViolations(container);
    });
});

describe("the invitations loader", () => {
    it("reads every open invitation", async () => {
        const api = mockApi((method, path) =>
            path === "/api/admin/invitations"
                ? json({ invitations: [INVITATION] })
                : accountRoutes(method, path),
        );
        const data = await loader({ request: new Request("http://localhost/admin/invitations") });
        api.restore();
        expect(data.invitations).toEqual([INVITATION]);
    });

    it("is a 404 to anyone but an operator", async () => {
        await expectNotFoundToNonOperators(loader, "http://localhost/admin/invitations");
    });
});

describe("the invitations action", () => {
    it("resends and says what happened", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/invitations/i1/resend"
                ? json({ ok: true, outcome: "sent", error: null, to: "bob@acme.test" })
                : undefined,
        );
        const result = await action({
            request: post("/admin/invitations", { intent: "resend", invitationId: "i1" }),
        });
        api.restore();
        expect(result).toEqual({ notice: { text: "Sent to bob@acme.test." } });
    });

    it("gives the API's reason when it refuses", async () => {
        const api = mockApi(() =>
            json({ error: "That account has no room for another member" }, 409),
        );
        const result = await action({
            request: post("/admin/invitations", { intent: "resend", invitationId: "i1" }),
        });
        api.restore();
        expect(result).toEqual({
            notice: { text: "That account has no room for another member", failed: true },
        });
    });
});
