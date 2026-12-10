import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNotFoundToNonOperators, OPERATOR } from "../lib/admin-test-fixtures.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { AccountsView, loader, type AdminAccount } from "./admin-accounts.tsx";

const ACCOUNTS: AdminAccount[] = [
    {
        id: "a1",
        name: "Acme",
        members: [{ email: "founder@acme.test", role: "admin" }],
        projects: [
            { id: "p1", name: "Their App", kind: "extension", eventCount: 1200, distinctNames: 14 },
            { id: "p2", name: "Their Site", kind: "web", eventCount: 90, distinctNames: 200 },
        ],
        usage: 0,
    },
    { id: "a2", name: "Empty Co", members: [], projects: [], usage: 0 },
];

const element = (accounts = ACCOUNTS) => <AccountsView context={OPERATOR} accounts={accounts} />;
const renderView = (accounts = ACCOUNTS) => renderRoute(element(accounts));

describe("AccountsView", () => {
    it("shows each project's ingestion volume, a project to a line in its account's row", () => {
        renderView();
        // The whole reason this screen exists: runaway volume should be visible
        // before it becomes a problem.
        const acme = within(screen.getByRole("row", { name: /^Acme/ }));
        expect(acme.getByText("Their App: 1,200 events, 14 distinct names")).toBeTruthy();
        expect(acme.getByText(/Their Site: 90 events, 200 distinct names/)).toBeTruthy();
    });

    it("says in words when a project has hit the distinct-name cap", () => {
        renderView();
        expect(screen.getByText(/at the cap/i)).toBeTruthy();
    });

    it("does not flag a project that is nowhere near the cap", () => {
        renderView([{ ...ACCOUNTS[0]!, projects: [ACCOUNTS[0]!.projects[0]!] }]);
        expect(screen.queryByText(/at the cap/i)).toBeNull();
    });

    it("still lists an account that has no projects yet", () => {
        renderView();
        expect(screen.getByRole("rowheader", { name: "Empty Co" })).toBeTruthy();
        expect(screen.getByText(/no projects yet/i)).toBeTruthy();
    });

    it("shows members and their roles beside each account", () => {
        renderView();
        expect(screen.getByText("founder@acme.test (admin)")).toBeTruthy();
    });

    it("is marked in the operator menu", () => {
        renderView();
        expect(screen.getByRole("link", { name: "Accounts" })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderView();
        await expectNoAxeViolations(container);
    });
});

describe("the accounts loader", () => {
    it("is a 404 to anyone but an operator", async () => {
        await expectNotFoundToNonOperators(loader, "http://localhost/admin/accounts");
    });
});

describe("the demo account", () => {
    it("is labelled, so its made-up volume is never read as a customer's", () => {
        renderView([
            {
                id: "a-demo",
                name: "AnalyticsTrend demo",
                members: [],
                projects: [
                    {
                        id: "p-demo",
                        name: "Recipe Box",
                        kind: "web",
                        eventCount: 140000,
                        distinctNames: 4,
                        isDemo: true,
                    },
                ],
                usage: 0,
            },
            ACCOUNTS[0]!,
        ]);
        expect(screen.getByRole("rowheader", { name: "AnalyticsTrend demo Demo" })).toBeTruthy();
        expect(screen.getByRole("rowheader", { name: "Acme" })).toBeTruthy();
    });
});

// The operator sees each account's plan and
// this month's events, and sets the plan by hand, on a page of its own.
