import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Breakdown } from "../components/report.tsx";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { mockBreakdown } from "../lib/mocks/report.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import { accountRoutes, json, mockApi, NOW, projectContext, SITE } from "../lib/test-fixtures.ts";
import { loader as pagesLoader } from "./pages.tsx";
import { loader, ReferralsView } from "./referrals.tsx";

const SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const ON_REDDIT: Scope = {
    ...SCOPE,
    filters: [{ dimension: "referrer", value: "www.reddit.com" }],
};
const BOUNDS = { first: "2026-01-01", today: NOW.slice(0, 10) };

function withNames(breakdown: Breakdown, names: Record<string, string>): Breakdown {
    return {
        ...breakdown,
        rows: breakdown.rows.map((row) =>
            names[row.value] ? { ...row, name: names[row.value] } : row,
        ),
    };
}

const SITES = withNames(
    mockBreakdown("referrer", [
        ["www.reddit.com", 300, 250],
        ["weeknightcooks.example", 40, 20],
    ]),
    { "www.reddit.com": "Reddit" },
);
const REDDIT = withNames(
    mockBreakdown("referrer", [["www.reddit.com", 300, 250]], { filters: ON_REDDIT.filters }),
    {
        "www.reddit.com": "Reddit",
    },
);
const LANDING = mockBreakdown("entry", [
    ["/recipes/lemon-pasta", 200, 150],
    ["/", 100, 100],
]);

describe("Referrals loader", () => {
    it("asks for referring sites, and a site's landing pages once one is chosen", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/breakdown?dimension=referrer")
                ? json(SITES)
                : path.startsWith("/api/projects/p-site/breakdown?dimension=entry")
                  ? json(LANDING)
                  : accountRoutes(method, path),
        );
        const all = await loader({
            request: new Request("http://localhost/projects/p-site/referrals"),
            params: { projectId: "p-site" },
        });
        const one = await loader({
            request: new Request(
                "http://localhost/projects/p-site/referrals?filter=referrer:www.reddit.com",
            ),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(all.landing).toBeNull();
        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=referrer&range=30",
        );
        expect(one.landing).not.toBeNull();
        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=entry&range=30&filter=referrer%3Awww.reddit.com",
        );
    });

    it("reads the demo's routes for a demo project, Pages included", async () => {
        const DEMO = { ...SITE, id: "p-demo" };
        const api = mockApi((method, path) => {
            if (path === "/api/demo/projects") return json({ projects: [DEMO] });
            if (path.startsWith("/api/demo/projects/p-demo/breakdown")) return json(SITES);
            if (path.startsWith("/api/demo/projects/p-demo/pages"))
                return json({ rows: [], rest: { rows: 0, views: 0 } });
            if (path === "/api/me" || path === "/api/projects/summary")
                return json({ error: "Not signed in" }, 401);
            return undefined;
        });
        const referrals = await loader({
            request: new Request("http://localhost/projects/p-demo/referrals"),
            params: { projectId: "p-demo" },
        });
        await pagesLoader({
            request: new Request("http://localhost/projects/p-demo/pages"),
            params: { projectId: "p-demo" },
        });
        api.restore();
        expect(referrals.context.demo).toBe(true);
        expect(api.calls).toContain(
            "GET /api/demo/projects/p-demo/breakdown?dimension=referrer&range=30",
        );
        expect(api.calls).toContain("GET /api/demo/projects/p-demo/pages?range=30");
    });

    it("answers 404 for an extension, which has no referrers", async () => {
        const api = mockApi(accountRoutes);
        const thrown = await loader({
            request: new Request("http://localhost/projects/p-ext/referrals"),
            params: { projectId: "p-ext" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
    });
});

describe("ReferralsView", () => {
    function view(breakdown = SITES, scope = SCOPE, landing: Breakdown | null = null) {
        return renderRoute(
            <ReferralsView
                context={projectContext()}
                scope={scope}
                bounds={BOUNDS}
                breakdown={breakdown}
                landing={landing}
            />,
        );
    }

    it("names each site with its address, and an unknown one by its address alone", () => {
        view();
        const table = within(screen.getByRole("grid", { name: "Referring sites" }));
        expect(table.getByRole("link", { name: /^Reddit · reddit\.com/ })).toHaveAttribute(
            "href",
            "/projects/p-site/referrals?filter=referrer%3Awww.reddit.com",
        );
        expect(table.getByRole("link", { name: /^weeknightcooks\.example/ })).toBeTruthy();
        expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(
            expect.arrayContaining(["New visitors"]),
        );
    });

    it("says where visits with no referring site are", () => {
        view();
        const note = screen
            .getByText(/typed in, bookmarked, or from a tagged link alone/)
            .closest("p")!;
        expect(within(note).getByRole("link", { name: "Sources" })).toHaveAttribute(
            "href",
            "/projects/p-site/sources",
        );
    });

    it("shows a chosen site's landing pages, each a filter", () => {
        view(REDDIT, ON_REDDIT, LANDING);
        const landing = within(screen.getByRole("grid", { name: "Landing pages" }));
        expect(landing.getByRole("link", { name: /^\/recipes\/lemon-pasta/ })).toHaveAttribute(
            "href",
            // Filters are written in dimension order, entry before referrer.
            "/projects/p-site/referrals?filter=entry%3A%2Frecipes%2Flemon-pasta&filter=referrer%3Awww.reddit.com",
        );
    });

    it("shows the empty state for a site with no visitors in the range", () => {
        const none: Breakdown = {
            ...mockBreakdown("referrer", [], { filters: ON_REDDIT.filters }),
            recorded: 0,
            unrecorded: 0,
        };
        view(none, ON_REDDIT, mockBreakdown("entry", []));
        expect(screen.getByText("Nothing matches these filters")).toBeTruthy();
        expect(
            screen
                .getAllByRole("link", { name: "Clear filters" })
                .map((link) => link.getAttribute("href")),
        ).toContain("/projects/p-site/referrals");
        expect(screen.queryByRole("grid", { name: "Landing pages" })).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = view(REDDIT, ON_REDDIT, LANDING);
        await expectNoAxeViolations(container);
    });
});

describe("Referrals with a goal", () => {
    it("asks for the goal's figures beside each referring site", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/p-site/goals"
                ? json({
                      goals: [
                          {
                              id: "g1",
                              name: "Clicked",
                              kind: "event",
                              eventName: "click",
                              propertyKey: null,
                              propertyValue: null,
                              path: null,
                              filling: false,
                          },
                      ],
                  })
                : path.startsWith("/api/projects/p-site/breakdown")
                  ? json(SITES)
                  : accountRoutes(method, path),
        );
        await loader({
            request: new Request("http://localhost/projects/p-site/referrals?goal=g1"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=referrer&range=30&goal=g1",
        );
    });
});

describe("Referrals' downloads", () => {
    it("downloads the referring sites, and a chosen site's landing pages", () => {
        renderRoute(
            <ReferralsView
                context={projectContext()}
                scope={ON_REDDIT}
                bounds={BOUNDS}
                breakdown={REDDIT}
                landing={LANDING}
            />,
        );
        const links = screen
            .getAllByRole("link", { name: "Download CSV" })
            .map((link) => link.getAttribute("href"));
        expect(links).toEqual([
            "/projects/p-site/referrals.csv?filter=referrer%3Awww.reddit.com",
            "/projects/p-site/referrals.csv?filter=referrer%3Awww.reddit.com&landing=1",
        ]);
    });
});
