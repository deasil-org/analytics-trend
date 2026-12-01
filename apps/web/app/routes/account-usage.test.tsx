import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, accountRoutes, asRole, json, mockApi } from "../lib/test-fixtures.ts";
import type { AccountUsage } from "../lib/usage.ts";
import { loader, UsageView } from "./account-usage.tsx";

// Plan and usage: the plan, this month's events
// against it, each project's share and the months before.

const TRIAL: AccountUsage = {
    plan: "trial",
    trialEndsAt: null,
    month: "2026-10",
    events: 150_000,
    limit: null,
    pauseAt: 6_000_000,
    fits: "growth",
    state: "ok",
    projects: [
        { id: "p1", name: "Acme Shop", events: 120_000 },
        { id: "p2", name: "Tab Tidy", events: 30_000 },
    ],
    months: [
        { month: "2026-04", events: 0, over: false },
        { month: "2026-05", events: 0, over: false },
        { month: "2026-06", events: 0, over: false },
        { month: "2026-07", events: 10_000, over: false },
        { month: "2026-08", events: 90_000, over: false },
        { month: "2026-09", events: 130_000, over: true },
    ],
};
const STARTER: AccountUsage = {
    ...TRIAL,
    plan: "starter",
    limit: 100_000,
    pauseAt: 120_000,
    events: 104_000,
    state: "over",
};

describe("Plan and usage", () => {
    it("shows a trial's events and the plan they fit", () => {
        renderRoute(<UsageView context={ACCOUNT} usage={TRIAL} />);
        expect(screen.getByRole("region", { name: "Plan" }).textContent).toContain(
            "Free trial, free until paid plans open.",
        );
        const month = screen.getByRole("region", { name: "This month" });
        expect(month.textContent).toContain("150,000 events in October 2026");
        expect(month.textContent).toContain("At this rate, the Growth plan fits.");
    });

    it("shows a paid plan's limit and where collection pauses", () => {
        renderRoute(<UsageView context={ACCOUNT} usage={STARTER} />);
        const month = screen.getByRole("region", { name: "This month" });
        expect(month.textContent).toContain(
            "104,000 events in October 2026, of the 100,000 the Starter plan includes.",
        );
        expect(month.textContent).toContain("Collection pauses at 120,000.");
        expect(screen.getByRole("meter", { name: "Events this month" })).toHaveAttribute(
            "aria-valuenow",
            "104000",
        );
    });

    it("says when a paused account collects again", () => {
        renderRoute(
            <UsageView
                context={ACCOUNT}
                usage={{ ...STARTER, events: 121_000, state: "paused" }}
            />,
        );
        expect(screen.getByRole("region", { name: "This month" }).textContent).toContain(
            "Collection is paused until November 1.",
        );
    });

    it("lists each project's share and the months before, with the ones that went over", () => {
        renderRoute(<UsageView context={ACCOUNT} usage={TRIAL} />);
        expect(screen.getByRole("row", { name: /Acme Shop/ }).textContent).toContain("120,000");
        expect(screen.getByRole("row", { name: /September 2026/ }).textContent).toContain(
            "Over the plan",
        );
        expect(screen.getByRole("row", { name: /August 2026/ }).textContent).not.toContain(
            "Over the plan",
        );
    });

    // Once billing is open a trial has an end.
    it("gives the trial's end once billing is open", () => {
        renderRoute(
            <UsageView
                context={ACCOUNT}
                usage={{ ...TRIAL, trialEndsAt: "2027-02-01T00:00:00.000Z" }}
            />,
        );
        expect(screen.getByRole("region", { name: "Plan" }).textContent).toContain(
            "Free trial, until February 1, 2027.",
        );
    });

    it("is the same for a Read member", () => {
        renderRoute(<UsageView context={asRole(ACCOUNT, "read")} usage={TRIAL} />);
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Plan and usage");
    });

    // Billing is the admins', so the others are told who to ask.
    it("tells a member who is not an admin who manages billing", () => {
        const { unmount } = renderRoute(
            <UsageView context={asRole(ACCOUNT, "write")} usage={TRIAL} />,
        );
        expect(document.body.textContent).toContain("Your account's admins manage billing.");
        unmount();
        renderRoute(<UsageView context={ACCOUNT} usage={TRIAL} />);
        expect(document.body.textContent).not.toContain("Your account's admins manage billing.");
    });

    it("loads the account's usage", async () => {
        const api = mockApi(
            (method, path) =>
                accountRoutes(method, path) ??
                (path === "/api/accounts/a1/usage" ? json(TRIAL) : undefined),
        );
        try {
            const data = await loader({ request: new Request("http://localhost/account/usage") });
            expect(data.usage.events).toBe(150_000);
            expect(api.calls).toContain("GET /api/accounts/a1/usage");
        } finally {
            api.restore();
        }
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<UsageView context={ACCOUNT} usage={STARTER} />);
        await expectNoAxeViolations(container);
    });
});
