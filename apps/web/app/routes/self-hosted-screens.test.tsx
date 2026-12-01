import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminNav } from "../components/admin-nav.tsx";
import { Shell } from "../components/shell.tsx";
import { renderRoute } from "../lib/render.tsx";
import { SiteProvider, HOSTED_SITE } from "../lib/site.tsx";
import { loadSite } from "../lib/site.server.ts";
import { ACCOUNT, SELF_HOSTED_SITE } from "../lib/test-fixtures.ts";
import { loader as billingLoader } from "./account-billing.tsx";
import { UsageView } from "./account-usage.tsx";
import { loader as planLoader } from "./admin-account-plan.tsx";
import { AccountsView } from "./admin-accounts.tsx";
import { loader as inviteCodesLoader } from "./admin-invite-codes.tsx";
import { loader as newInviteCodesLoader } from "./admin-invite-codes-new.tsx";
import { loader as demoLoader } from "./demo.tsx";
import { loader as homeLoader } from "./home.tsx";
import { loader as rootLoader } from "../root.tsx";

// A self-hosted copy shows nothing of billing, plans or invite codes, and its
// home page is the dashboard. Its demo, like any copy's, is off unless DEMO=on.

const request = (path: string) => new Request(`https://analytics.example.org${path}`);
const fetchSpy = vi.fn(async (_input: unknown) => Response.json({}));

async function status(run: () => Promise<unknown>): Promise<number | string> {
    try {
        await run();
        return "answered";
    } catch (error) {
        return error instanceof Response ? error.status : String(error);
    }
}

beforeEach(() => {
    vi.mocked(loadSite).mockResolvedValue(SELF_HOSTED_SITE);
    vi.stubGlobal("fetch", fetchSpy);
});

afterEach(() => {
    vi.mocked(loadSite).mockResolvedValue(HOSTED_SITE);
    vi.unstubAllGlobals();
    fetchSpy.mockClear();
});

describe("the hosted-only pages on a self-hosted copy", () => {
    it.each([
        ["account billing", () => billingLoader({ request: request("/account/billing") })],
        [
            "an account's plan",
            () =>
                planLoader({
                    request: request("/admin/accounts/a/plan"),
                    params: { accountId: "a" },
                } as never),
        ],
        ["invite codes", () => inviteCodesLoader({ request: request("/admin/invite-codes") })],
        [
            "new invite codes",
            () => newInviteCodesLoader({ request: request("/admin/invite-codes/new") } as never),
        ],
    ])("%s is a 404, asked of nobody", async (_name, run) => {
        expect(await status(run)).toBe(404);
        expect(fetchSpy.mock.calls.map((call) => String(call[0]))).toEqual([]);
    });
});

describe("the demo", () => {
    it("is a 404 where it is off", async () => {
        expect(await status(() => demoLoader({ request: request("/demo") } as never))).toBe(404);
        expect(await status(() => demoLoader({ request: request("/fr/demo") } as never))).toBe(404);
    });
});

describe("the home page of a self-hosted copy", () => {
    it("is the dashboard for someone signed in", async () => {
        const signedIn = new Request("https://analytics.example.org/fr", {
            headers: { cookie: "analyticstrend_session=abc" },
        });
        const answer = (await homeLoader({ request: signedIn } as never)) as Response;
        expect(answer.status).toBe(302);
        expect(answer.headers.get("location")).toBe("/projects");
    });

    it("is signing in, in the page's language, for anyone else", async () => {
        for (const [path, to] of [
            ["/", "/login"],
            ["/fr", "/fr/login"],
            ["/de/", "/de/login"],
        ]) {
            const answer = (await homeLoader({ request: request(path) } as never)) as Response;
            expect(answer.headers.get("location"), path).toBe(to);
        }
    });

    // analyticstrend.com's home is the marketing site's (analytics-trend-web),
    // so the dashboard's answers the same in both editions.
    it("is the same on analyticstrend.com", async () => {
        vi.mocked(loadSite).mockResolvedValue(HOSTED_SITE);
        const answer = (await homeLoader({ request: request("/fr") } as never)) as Response;
        expect(answer.headers.get("location")).toBe("/fr/login");
    });
});

describe("the screens of a self-hosted copy", () => {
    const inSite = (element: React.ReactElement) =>
        renderRoute(<SiteProvider site={SELF_HOSTED_SITE}>{element}</SiteProvider>);

    it("have no Billing in the sidebar", () => {
        inSite(
            <Shell context={ACCOUNT} page="account-general">
                <h1>Page</h1>
            </Shell>,
        );
        expect(screen.queryByRole("link", { name: "Billing" })).toBeNull();
    });

    it("have no Invite codes for an operator", () => {
        inSite(<AdminNav pendingDomains={null} />);
        expect(screen.queryByRole("link", { name: "Invite codes" })).toBeNull();
    });

    it("show an operator no plan and no billing switch", () => {
        const account = {
            id: "a",
            name: "Acme",
            plan: "pro",
            planChanges: [],
            billingStatus: "none",
            members: [],
            memberCount: 1,
            usage: 10,
            projects: 1,
            createdAt: "2026-09-01T00:00:00.000Z",
        };
        const { container } = inSite(
            <AccountsView context={ACCOUNT} accounts={[account] as never} billing={null} />,
        );
        expect(container.textContent).not.toContain("Plan");
        expect(container.textContent).not.toContain("billing");
        expect(container.querySelector('a[href="/admin/accounts/a/plan"]')).toBeNull();
    });

    it("show the month's events with no plan, limit or price", () => {
        const usage = {
            month: "2026-09",
            events: 1234,
            projects: [{ id: "p", name: "My Site", events: 1234 }],
            months: [{ month: "2026-08", events: 99 }],
        };
        const { container } = inSite(<UsageView context={ACCOUNT} usage={usage as never} />);
        expect(container.textContent).toContain("1,234");
        expect(screen.getByRole("region", { name: "This month" }).textContent).toContain(
            "1,234 events in September 2026",
        );
        expect(screen.getByRole("row", { name: /My Site/ }).textContent).toContain("1,234");
        expect(screen.getByRole("region", { name: "Months before" }).textContent).toContain("99");
        for (const word of ["Starter", "Scale", "Free trial", "$", "plan", "Plan"])
            expect(container.textContent).not.toContain(word);
        expect(within(container).queryByRole("link", { name: /plans/i })).toBeNull();
    });
});

describe("analyticstrend.com while its API is starting", () => {
    // Every deploy starts the dashboard before the API answers: until it has,
    // pages say so (503) rather than guess an edition.
    beforeEach(() => {
        vi.mocked(loadSite).mockResolvedValue(null);
    });

    it.each([
        ["every page, through the root", () => rootLoader({ request: request("/login") } as never)],
        ["the demo", () => demoLoader({ request: request("/demo") } as never)],
        ["account billing", () => billingLoader({ request: request("/account/billing") })],
    ])("%s answers 503, never a self-hosted page", async (_name, run) => {
        expect(await status(run)).toBe(503);
    });
});

describe("a self-hosted copy's public pages", () => {
    it("are the dashboard's own", async () => {
        expect(await status(() => rootLoader({ request: request("/login") } as never))).toBe(
            "answered",
        );
        expect(await status(() => rootLoader({ request: request("/fr/signup") } as never))).toBe(
            "answered",
        );
    });
});
