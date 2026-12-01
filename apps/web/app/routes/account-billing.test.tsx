import { screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { AccountBilling } from "../lib/billing.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";
import { action, BillingView } from "./account-billing.tsx";

// Billing, for admins: the plans while billing is off, the
// trial's end and Choose on a trial, Manage billing on a paid plan, and the
// stage of an account with no plan.

const BASE: AccountBilling = {
    open: true,
    provider: "fake",
    stage: "trial",
    until: "2027-02-01T00:00:00.000Z",
    plan: "trial",
    interval: null,
    currency: null,
    renewsAt: null,
    trialEndsAt: "2027-02-01T00:00:00.000Z",
    pastDue: false,
};

const view = (billing: Partial<AccountBilling>) =>
    renderRoute(
        <BillingView
            context={ACCOUNT}
            billing={{ ...BASE, ...billing }}
            fits="growth"
            currency="usd"
            error={null}
        />,
    );

describe("Billing", () => {
    it("shows the plans, and that paid plans open soon, while billing is off", () => {
        view({ open: false, stage: "off", until: null, trialEndsAt: null });
        expect(document.body.textContent).toContain("Paid plans open soon");
        expect(screen.queryByRole("button", { name: /^Choose/ })).toBeNull();
        expect(screen.getByRole("row", { name: /^Starter/ }).textContent).toContain("$9");
    });

    it("gives a trial its end date, the plan that fits, and a Choose button per plan", () => {
        view({});
        expect(document.body.textContent).toContain("Your free trial ends on February 1, 2027.");
        expect(document.body.textContent).toContain("At this rate, the Growth plan fits.");
        expect(screen.getAllByRole("button", { name: /^Choose/ })).toHaveLength(4);
        expect(document.body.textContent).toContain(
            "Your email and account name go to our payment provider",
        );
    });

    it("switches the prices to yearly and to another currency", async () => {
        view({});
        // Segmented options, which are radios.
        await userEvent.click(screen.getByRole("radio", { name: "Yearly" }));
        await userEvent.click(screen.getByRole("radio", { name: "CA$" }));
        expect(screen.getByRole("row", { name: /^Scale/ }).textContent).toContain("CA$1,090");
    });

    it("shows a paid plan, its renewal and Manage billing", () => {
        view({
            stage: "paid",
            until: null,
            plan: "growth",
            interval: "year",
            currency: "cad",
            renewsAt: "2027-10-23T00:00:00.000Z",
        });
        expect(document.body.textContent).toContain("Growth, yearly: CA$260 a year.");
        expect(document.body.textContent).toContain("Renews on October 23, 2027.");
        expect(screen.getByRole("button", { name: "Manage billing" })).toBeTruthy();
    });

    it("says where an account with no plan stands", () => {
        const { unmount } = view({ stage: "grace", until: "2027-03-03T00:00:00.000Z" });
        expect(document.body.textContent).toContain(
            "Collection stops on March 3, 2027 unless you choose a plan.",
        );
        unmount();
        const stopped = view({ stage: "stopped", until: "2027-04-02T00:00:00.000Z" });
        expect(document.body.textContent).toContain(
            "Collection has stopped. The data is removed on April 2, 2027 unless you choose a plan.",
        );
        stopped.unmount();
        view({ stage: "removed", until: null });
        expect(document.body.textContent).toContain(
            "The data was removed. Choose a plan to start collecting again in the same projects.",
        );
    });

    it("warns when a payment did not go through", () => {
        view({ stage: "paid", plan: "pro", interval: "month", currency: "usd", pastDue: true });
        expect(screen.getByRole("alert").textContent).toContain("A payment did not go through.");
    });

    it("has no accessibility violations", async () => {
        const { container } = view({});
        await expectNoAxeViolations(container);
    });
});

describe("Billing's action", () => {
    it("opens the provider's checkout for the plan chosen", async () => {
        const api = mockApi(
            (method, path) =>
                accountRoutes(method, path) ??
                (method === "POST" && path === "/api/accounts/a1/billing/checkout"
                    ? json({ url: "https://pay.test/checkout/1" })
                    : undefined),
        );
        try {
            const form = new FormData();
            form.set("intent", "checkout");
            form.set("plan", "growth");
            form.set("interval", "year");
            form.set("currency", "cad");
            const result = (await action({
                request: new Request("http://localhost/account/billing", {
                    method: "POST",
                    body: form,
                }),
            })) as Response;
            expect(api.calls).toContain("POST /api/accounts/a1/billing/checkout");
            expect(result.headers.get("location")).toBe("https://pay.test/checkout/1");
        } finally {
            api.restore();
        }
    });
});
