import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Usage } from "../../../api/src/usage/usage.ts";
import { Shell } from "../components/shell.tsx";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, accountRoutes, accountRoutesAs, json, mockApi } from "../lib/test-fixtures.ts";
import { loader, UsageView } from "./account-usage.tsx";

// Usage: this month's events, each project's share and the months before. The
// same on every copy, analyticstrend.com included: a plan and its limits are
// not the core's.

const USAGE: Usage = {
    month: "2026-10",
    events: 150_000,
    projects: [
        { id: "p1", name: "Acme Shop", events: 120_000 },
        { id: "p2", name: "Tab Tidy", events: 30_000 },
    ],
    months: [
        { month: "2026-08", events: 90_000 },
        { month: "2026-09", events: 130_000 },
    ],
};

describe("Usage", () => {
    it("shows this month's events, each project's and the months before, with nothing of a plan", () => {
        const { container } = renderRoute(<UsageView context={ACCOUNT} usage={USAGE} />);
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Usage");
        expect(screen.getByRole("region", { name: "This month" }).textContent).toContain(
            "150,000 events in October 2026",
        );
        expect(screen.getByRole("row", { name: /Acme Shop/ }).textContent).toContain("120,000");
        expect(screen.getByRole("region", { name: "Months before" }).textContent).toContain(
            "130,000",
        );
        for (const word of ["Starter", "Scale", "Free trial", "$", "plan", "Plan", "pause"])
            expect(container.textContent).not.toContain(word);
    });

    it("sends a member who is not an Admin to their projects, without asking for usage", async () => {
        for (const role of ["read", "write"] as const) {
            const api = mockApi(accountRoutesAs(role));
            try {
                const thrown = await loader({
                    request: new Request("http://localhost/account/usage"),
                }).catch((error: unknown) => error);
                expect(thrown).toBeInstanceOf(Response);
                expect((thrown as Response).headers.get("Location")).toBe("/projects");
                expect(api.calls).not.toContain("GET /api/accounts/a1/usage");
            } finally {
                api.restore();
            }
        }
    });

    it("is called Usage in the menu", () => {
        renderRoute(
            <Shell context={ACCOUNT} page="account-usage">
                <h1>Page</h1>
            </Shell>,
        );
        expect(
            within(screen.getByRole("navigation", { name: "Account" })).getByRole("link", {
                name: "Usage",
            }),
        ).toHaveAttribute("aria-current", "page");
    });

    it("loads the account's usage", async () => {
        const api = mockApi(
            (method, path) =>
                accountRoutes(method, path) ??
                (path === "/api/accounts/a1/usage" ? json(USAGE) : undefined),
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
        const { container } = renderRoute(<UsageView context={ACCOUNT} usage={USAGE} />);
        await expectNoAxeViolations(container);
    });
});
