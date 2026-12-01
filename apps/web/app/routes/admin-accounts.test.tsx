import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNotFoundToNonOperators, OPERATOR, post } from "../lib/admin-test-fixtures.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { openMenu } from "../lib/menus.ts";
import { renderRecording, renderRoute } from "../lib/render.tsx";
import { accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";
import {
    AccountsView,
    action,
    loader,
    type AdminAccount,
    type AdminBilling,
} from "./admin-accounts.tsx";
import {
    action as planAction,
    ChangePlanView,
    loader as planLoader,
} from "./admin-account-plan.tsx";

const TRIAL = {
    plan: "trial",
    usage: 0,
    planChanges: [],
    billingStatus: "none",
    trialEndsAt: null,
};
const OFF = { openedAt: null, provider: null };

const ACCOUNTS: AdminAccount[] = [
    {
        id: "a1",
        name: "Acme",
        members: [{ email: "founder@acme.test", role: "admin" }],
        projects: [
            { id: "p1", name: "Their App", kind: "extension", eventCount: 1200, distinctNames: 14 },
            { id: "p2", name: "Their Site", kind: "web", eventCount: 90, distinctNames: 200 },
        ],
        ...TRIAL,
    },
    { id: "a2", name: "Empty Co", members: [], projects: [], ...TRIAL },
];

const STARTER: AdminAccount = {
    id: "a9",
    name: "Paying Co",
    members: [{ email: "owner@paying.test", role: "admin" }],
    projects: [],
    plan: "starter",
    usage: 104_000,
    planChanges: [
        {
            from: "trial",
            to: "starter",
            by: "op@analyticstrend.test",
            createdAt: "2026-10-03T10:00:00Z",
        },
    ],
    billingStatus: "none",
    trialEndsAt: null,
};

const element = (accounts = ACCOUNTS, billing: AdminBilling = OFF) => (
    <AccountsView context={OPERATOR} accounts={accounts} billing={billing} />
);
const renderView = (accounts = ACCOUNTS, billing: AdminBilling = OFF) =>
    renderRoute(element(accounts, billing));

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
                ...TRIAL,
            },
            ACCOUNTS[0]!,
        ]);
        expect(screen.getByRole("rowheader", { name: "AnalyticsTrend demo Demo" })).toBeTruthy();
        expect(screen.getByRole("rowheader", { name: "Acme" })).toBeTruthy();
    });
});

// The operator sees each account's plan and
// this month's events, and sets the plan by hand, on a page of its own.
describe("plans on the operator's accounts screen", () => {
    it("shows each account's plan, its usage this month and its last change", () => {
        renderView([STARTER]);
        const row = screen.getByRole("row", { name: /Paying Co/ });
        expect(row.textContent).toContain("Starter");
        expect(row.textContent).toContain("104,000");
        expect(row.textContent).toContain("from Free trial by op@analyticstrend.test");
    });

    it("keeps no plan to change in the row, and sends the operator to the account's own page from its menu", async () => {
        const user = userEvent.setup();
        renderView([STARTER]);
        expect(screen.queryByRole("combobox")).toBeNull();
        const { menu, items } = await openMenu(user, "Paying Co");
        expect(items).toEqual(["Change plan"]);
        expect(menu.getByRole("menuitem", { name: "Change plan" })).toHaveAttribute(
            "href",
            "/admin/accounts/a9/plan",
        );
    });
});

describe("the page that changes an account's plan", () => {
    it("names the account, the way back, and every plan, the current one chosen", () => {
        renderRoute(<ChangePlanView context={OPERATOR} account={STARTER} />);
        expect(
            screen.getByRole("heading", { level: 1, name: "Change Paying Co's plan" }),
        ).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to accounts" })).toHaveAttribute(
            "href",
            "/admin/accounts",
        );
        const plans = within(screen.getByRole("radiogroup", { name: "Plan" }));
        expect(
            plans.getAllByRole("radio").map((radio) => radio.closest("label")?.textContent),
        ).toEqual(["Free trial", "Starter", "Growth", "Pro", "Scale"]);
        expect(plans.getByRole("radio", { name: "Starter" })).toBeChecked();
        expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/admin/accounts",
        );
    });

    it("sends the plan chosen", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(<ChangePlanView context={OPERATOR} account={STARTER} />, {
            path: "/admin/accounts/a9/plan",
        });
        await user.click(screen.getByRole("radio", { name: "Growth" }));
        await user.click(screen.getByRole("button", { name: "Set plan" }));
        await waitFor(() => expect(sent).toEqual([{ plan: "growth" }]));
    });

    it("shows a refusal", () => {
        renderRoute(<ChangePlanView context={OPERATOR} account={STARTER} error="No such plan" />);
        expect(screen.getByRole("alert")).toHaveTextContent("No such plan");
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <ChangePlanView context={OPERATOR} account={STARTER} error="No such plan" />,
        );
        await expectNoAxeViolations(container);
    });

    it("posts the plan for the account in the address, then goes back to the accounts", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/accounts/a9/plan"
                ? json({ ok: true, plan: "growth" })
                : undefined,
        );
        try {
            const result = (await planAction({
                request: post("/admin/accounts/a9/plan", { plan: "growth" }),
                params: { accountId: "a9" },
            })) as Response;
            expect(api.calls).toContain("POST /api/admin/accounts/a9/plan");
            expect(result.headers.get("location")).toBe("/admin/accounts");
        } finally {
            api.restore();
        }
    });

    it("is a 404 for an account that does not exist, and to anyone but an operator", async () => {
        const api = mockApi((method, path) =>
            path === "/api/admin/accounts"
                ? json({ accounts: [STARTER] })
                : accountRoutes(method, path),
        );
        const thrown = await planLoader({
            request: new Request("http://localhost/admin/accounts/gone/plan"),
            params: { accountId: "gone" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
        await expectNotFoundToNonOperators(planLoader, "http://localhost/admin/accounts/a9/plan", {
            accountId: "a9",
        });
    });
});

// The one switch that turns billing on, on the operator's screen.
describe("opening billing", () => {
    it("asks for a provider while there is none", () => {
        renderView();
        expect(screen.getByRole("region", { name: "Billing" }).textContent).toContain(
            "Set BILLING_PROVIDER on the server to open billing.",
        );
        expect(screen.queryByRole("button", { name: "Open billing" })).toBeNull();
    });

    it("offers to open billing once a provider is set, saying what it does", () => {
        renderView(ACCOUNTS, { openedAt: null, provider: "fake" });
        const panel = screen.getByRole("region", { name: "Billing" });
        expect(screen.getByRole("button", { name: "Open billing" })).toBeTruthy();
        expect(panel.textContent).toContain(
            "Every account on the free trial gets three months from today",
        );
        expect(panel.textContent).toContain("cannot be undone here");
    });

    it("asks before opening it, since it cannot be undone here", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(element(ACCOUNTS, { openedAt: null, provider: "fake" }), {
            path: "/admin/accounts",
        });
        await user.click(screen.getByRole("button", { name: "Open billing" }));
        const question = within(
            await screen.findByRole("alertdialog", { name: "Open billing with fake?" }),
        );
        expect(sent).toEqual([]);
        await user.click(question.getByRole("button", { name: "Open billing" }));
        await waitFor(() => expect(sent).toEqual([{ intent: "open-billing" }]));
    });

    it("says when billing opened, and with which provider", () => {
        renderView(ACCOUNTS, { openedAt: "2026-11-01T12:00:00.000Z", provider: "fake" });
        expect(screen.getByRole("region", { name: "Billing" }).textContent).toContain(
            "Billing opened on November 1, 2026 with fake.",
        );
    });

    it("posts the switch to the API", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/billing/open"
                ? json({ ok: true, openedAt: "2026-11-01T12:00:00.000Z", trials: 3 })
                : undefined,
        );
        try {
            const result = await action({
                request: post("/admin/accounts", { intent: "open-billing" }),
            });
            expect(api.calls).toContain("POST /api/admin/billing/open");
            expect(result).toBeInstanceOf(Response);
        } finally {
            api.restore();
        }
    });

    it("shows each account's billing status or trial end beside its plan", () => {
        renderView([
            { ...ACCOUNTS[0]!, plan: "growth", billingStatus: "active" },
            { ...ACCOUNTS[1]!, trialEndsAt: "2027-02-01T12:00:00.000Z" },
        ]);
        expect(screen.getByRole("row", { name: /Acme/ }).textContent).toContain("Paid · active");
        expect(screen.getByRole("row", { name: /Empty Co/ }).textContent).toContain(
            "Trial ends February 1, 2027",
        );
    });
});
