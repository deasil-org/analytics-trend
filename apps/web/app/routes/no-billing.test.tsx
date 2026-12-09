import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Shell } from "../components/shell.tsx";
import { OPERATOR } from "../lib/admin-test-fixtures.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT } from "../lib/test-fixtures.ts";
import routes from "../routes.ts";
import { AccountsView, type AdminAccount } from "./admin-accounts.tsx";
import { ProjectsView } from "./projects.tsx";

// The dashboard bills nobody, on any copy: no Billing page, no plan for the
// operator to set, no banner or strip about a plan. analyticstrend.com's own
// build adds what it keeps through the plug-in slots. The suite renders as
// analyticstrend.com, which is the point.

const paths = (routes as { path?: string }[]).map((route) => route.path);

describe("the dashboard", () => {
    it("has no Billing page and no page to set a plan, so old links get the 404", () => {
        expect(paths).not.toContain("account/billing");
        expect(paths).not.toContain("admin/accounts/:accountId/plan");
        expect(paths.at(-1)).toBe("*");
    });

    it("offers an admin no Billing link", () => {
        renderRoute(
            <Shell context={ACCOUNT} page="projects">
                <h1>Page</h1>
            </Shell>,
        );
        const account = screen.queryByRole("navigation", { name: "Account" });
        expect(
            account ? within(account).queryByRole("link", { name: "Billing" }) : null,
        ).toBeNull();
        expect(screen.queryByRole("link", { name: "Billing" })).toBeNull();
    });

    it("shows no strip about a plan under the projects", () => {
        const usage = {
            plan: "starter",
            events: 104_000,
            limit: 100_000,
            pauseAt: 120_000,
            state: "over",
        };
        const { container } = renderRoute(
            <ProjectsView context={ACCOUNT} {...({ usage } as Record<string, unknown>)} />,
        );
        expect(container.querySelector(".usage-strip")).toBeNull();
    });

    it("gives the operator no plan column", () => {
        const accounts = [
            { id: "a1", name: "Acme", members: [], projects: [], usage: 0, plugins: {} },
        ] as unknown as AdminAccount[];
        renderRoute(<AccountsView context={OPERATOR} accounts={accounts} />);
        expect(screen.queryByRole("columnheader", { name: "Plan" })).toBeNull();
    });
});
