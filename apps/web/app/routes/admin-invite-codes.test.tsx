import { screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNotFoundToNonOperators, OPERATOR, post } from "../lib/admin-test-fixtures.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRecording, renderRoute } from "../lib/render.tsx";
import { json, mockApi } from "../lib/test-fixtures.ts";
import { action, InviteCodesView, loader, type AdminInvite } from "./admin-invite-codes.tsx";
import {
    action as mintAction,
    loader as mintLoader,
    MintCodesView,
} from "./admin-invite-codes-new.tsx";

const INVITES: AdminInvite[] = [
    { code: "AAAA-BBBB", usedBy: null, usedAt: null },
    { code: "CCCC-DDDD", usedBy: "user-1", usedAt: "2026-09-01T00:00:00.000Z" },
];

function renderView(overrides: Partial<Parameters<typeof InviteCodesView>[0]> = {}) {
    return renderRoute(
        <InviteCodesView
            context={OPERATOR}
            invites={INVITES}
            notice={null}
            inviteRequired
            {...overrides}
        />,
    );
}

describe("InviteCodesView", () => {
    it("says invite codes only matter while signup is by code", () => {
        const { unmount } = renderView({ inviteRequired: false });
        expect(screen.getByText(/Signup is open. Codes are only needed if/)).toBeTruthy();
        unmount();
        renderView({ inviteRequired: true });
        expect(screen.getByText("Signup is by invite code.")).toBeTruthy();
    });

    it("counts unused and redeemed invites", () => {
        renderView();
        expect(screen.getByText(/1 unused, 1 redeemed/i)).toBeTruthy();
    });

    it("sends the operator to a page of its own to mint more, with no form here", () => {
        renderView();
        expect(screen.getByRole("link", { name: "Mint codes" })).toHaveAttribute(
            "href",
            "/admin/invite-codes/new",
        );
        expect(screen.queryByRole("textbox", { name: "How many" })).toBeNull();
    });

    it("offers revocation only for codes nobody has spent", () => {
        renderView();
        expect(screen.getByRole("button", { name: /revoke AAAA-BBBB/i })).toBeTruthy();
        expect(screen.queryByRole("button", { name: /revoke CCCC-DDDD/i })).toBeNull();
    });

    it("shows invite codes in monospace", () => {
        renderView();
        expect(screen.getByText("AAAA-BBBB").className).toMatch(/identifier/);
    });

    it("reports the result of an action", () => {
        renderView({ notice: { text: "AAAA-BBBB revoked." } });
        expect(screen.getByRole("status").textContent).toMatch(/revoked/i);
    });

    it("is marked in the operator menu", () => {
        renderView();
        expect(screen.getByRole("link", { name: "Invite codes" })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderView();
        await expectNoAxeViolations(container);
    });
});

describe("the invite codes loader", () => {
    it("is a 404 to anyone but an operator", async () => {
        await expectNotFoundToNonOperators(loader, "http://localhost/admin/invite-codes");
    });
});

describe("the invite codes action", () => {
    it("says a spent code cannot be revoked", async () => {
        const api = mockApi(() => json({ error: "used" }, 409));
        const result = await action({
            request: post("/admin/invite-codes", { intent: "revoke", code: "CCCC-DDDD" }),
        });
        api.restore();
        expect(result).toEqual({
            notice: { text: "CCCC-DDDD has been used and cannot be revoked.", failed: true },
        });
    });
});

describe("the page that mints invite codes", () => {
    it("asks how many, five to start with", () => {
        renderRoute(<MintCodesView context={OPERATOR} result={null} />);
        expect(screen.getByRole("heading", { level: 1, name: "Mint codes" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to invite codes" })).toHaveAttribute(
            "href",
            "/admin/invite-codes",
        );
        expect(screen.getByRole("textbox", { name: "How many" })).toHaveValue("5");
    });

    it("sends the number asked for", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(<MintCodesView context={OPERATOR} result={null} />, {
            path: "/admin/invite-codes/new",
        });
        const count = screen.getByRole("textbox", { name: "How many" });
        await user.clear(count);
        await user.type(count, "3");
        await user.click(screen.getByRole("button", { name: "Mint codes" }));
        await waitFor(() => expect(sent).toEqual([{ count: "3" }]));
    });

    it("shows the codes it minted, ready to copy, in place of the form", () => {
        renderRoute(
            <MintCodesView context={OPERATOR} result={{ codes: ["AAAA-BBBB", "EEEE-FFFF"] }} />,
        );
        expect(screen.getByRole("heading", { level: 1, name: "Minted 2" })).toBeTruthy();
        expect(screen.getByRole("status", { name: "Minted codes" })).toHaveTextContent(
            "AAAA-BBBB EEEE-FFFF",
        );
        expect(screen.getByRole("button", { name: "Copy codes" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Mint more" })).toHaveAttribute(
            "href",
            "/admin/invite-codes/new",
        );
        expect(screen.queryByRole("textbox", { name: "How many" })).toBeNull();
    });

    it("has no accessibility violations, minted or refused", async () => {
        const { container, unmount } = renderRoute(
            <MintCodesView context={OPERATOR} result={{ codes: ["AAAA-BBBB"] }} />,
        );
        await expectNoAxeViolations(container);
        unmount();
        const refused = renderRoute(
            <MintCodesView
                context={OPERATOR}
                result={{ error: "Those codes could not be minted." }}
            />,
        );
        expect(screen.getByRole("alert")).toHaveTextContent("Those codes could not be minted.");
        await expectNoAxeViolations(refused.container);
    });

    it("mints with the API and hands back the codes", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/invites"
                ? json({ codes: ["AAAA-BBBB"] })
                : undefined,
        );
        const result = await mintAction({
            request: post("/admin/invite-codes/new", { count: "1" }),
        });
        api.restore();
        expect(result).toEqual({ codes: ["AAAA-BBBB"] });
    });

    it("is a 404 to anyone but an operator", async () => {
        await expectNotFoundToNonOperators(mintLoader, "http://localhost/admin/invite-codes/new");
    });
});
