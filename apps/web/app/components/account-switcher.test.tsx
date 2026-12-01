import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT } from "../lib/test-fixtures.ts";
import { AccountSwitcher } from "./account-switcher.tsx";

const ME = {
    ...ACCOUNT.me,
    accounts: [
        ACCOUNT.me.account,
        {
            id: "a2",
            name: "Client Co",
            role: "read" as const,
            isOrganization: false,
            timeZone: "UTC",
            tokensAllowed: false,
        },
    ],
};

describe("AccountSwitcher", () => {
    it("tags an organization in words", () => {
        const org = { ...ME.account, isOrganization: true };
        renderRoute(
            <AccountSwitcher me={{ ...ME, account: org, accounts: [org, ME.accounts[1]!] }} />,
        );
        expect(screen.getByText("Organization", { selector: "summary *" })).toBeTruthy();
    });

    it("keeps the account's tags apart from its name, so they can sit under it", () => {
        const org = { ...ME.account, isOrganization: true };
        renderRoute(
            <AccountSwitcher me={{ ...ME, account: org, accounts: [org, ME.accounts[1]!] }} />,
        );
        const tags = screen
            .getByText("Organization", { selector: "summary *" })
            .closest(".account-switcher-tags")!;
        expect(tags).toBeTruthy();
        expect(within(tags as HTMLElement).getByText("Admin")).toBeTruthy();
        expect(tags.textContent).not.toContain("Acme");
    });

    it("names the current account and the caller's role in it", () => {
        renderRoute(<AccountSwitcher me={ME} />);
        expect(screen.getByText("Acme", { selector: "summary *" })).toBeTruthy();
        expect(screen.getByText("Admin", { selector: "summary *" })).toBeTruthy();
    });

    it("offers each other account as a switch that posts its id", () => {
        renderRoute(<AccountSwitcher me={ME} />);
        const button = screen.getByRole("button", { name: /Client Co/ });
        const form = button.closest("form")!;
        expect(form.getAttribute("action")).toBe("/switch-account");
        expect(within(form).getByDisplayValue("a2")).toHaveAttribute("name", "accountId");
    });

    it("marks the current account rather than offering to switch to it", () => {
        renderRoute(<AccountSwitcher me={ME} />);
        expect(screen.queryByRole("button", { name: /^Acme/ })).toBeNull();
        expect(screen.getByText(/Acme/, { selector: "[aria-current]" })).toBeTruthy();
    });

    it("links to creating an account", () => {
        renderRoute(<AccountSwitcher me={ME} />);
        expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute(
            "href",
            "/accounts/new",
        );
    });

    it("leads to the account's settings from its panel", () => {
        renderRoute(<AccountSwitcher me={ME} />);
        expect(screen.getByRole("link", { name: "Account settings" })).toHaveAttribute(
            "href",
            "/account",
        );
    });

    it("names the account in the interface font, not monospace", () => {
        renderRoute(<AccountSwitcher me={ME} />);
        expect(screen.getByText("Acme", { selector: "summary *" }).className).not.toMatch(
            /identifier/,
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<AccountSwitcher me={ME} />);
        await expectNoAxeViolations(container);
    });
});
