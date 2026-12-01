import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { mockBreakdown } from "../lib/mocks/report.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import { accountRoutes, json, mockApi, NOW, projectContext } from "../lib/test-fixtures.ts";
import { loader, PagesView, type PageCounts } from "./pages.tsx";

const SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const BOUNDS = { first: "2026-01-01", today: NOW.slice(0, 10) };

function pageCounts(overrides: Partial<PageCounts> = {}): PageCounts {
    return {
        scope: {
            from: "2026-08-23",
            to: "2026-09-21",
            previous: { from: "2026-07-24", to: "2026-08-22" },
            filters: [],
        },
        rows: [
            { path: "/pricing", views: 900, previousViews: 800, visitors: 400 },
            { path: "/", views: 700, previousViews: 0, visitors: 500 },
            { path: "(other)", views: 12, previousViews: 3, visitors: null },
        ],
        rest: { rows: 0, views: 0 },
        series: {
            bucket: "day",
            lines: [
                {
                    value: "/pricing",
                    points: [
                        { label: "2026-09-20", value: 30 },
                        { label: "2026-09-21", value: 31 },
                    ],
                },
            ],
        },
        viewsFrom: null,
        visitorsFrom: null,
        ...overrides,
    };
}

const ENTRIES = mockBreakdown("entry", [
    ["/pricing", 300, 250],
    ["/blog/launch", 120, 100],
]);
const WITH_VISITS = {
    ...ENTRIES,
    visitsFrom: null,
    rows: [
        {
            ...ENTRIES.rows[0]!,
            visits: { visits: 12, bounces: 3, bounceRate: 0.25, averageSeconds: 75 },
        },
        {
            ...ENTRIES.rows[1]!,
            visits: { visits: 3, bounces: null, bounceRate: null, averageSeconds: null },
        },
    ],
};

describe("Pages loader", () => {
    it("asks for top pages by default, and entry pages when chosen", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/pages")
                ? json(pageCounts())
                : path.startsWith("/api/projects/p-site/breakdown")
                  ? json(ENTRIES)
                  : accountRoutes(method, path),
        );
        const top = await loader({
            request: new Request("http://localhost/projects/p-site/pages"),
            params: { projectId: "p-site" },
        });
        const entry = await loader({
            request: new Request("http://localhost/projects/p-site/pages?view=entry&range=7"),
            params: { projectId: "p-site" },
        });
        api.restore();

        expect(top.view).toBe("top");
        expect(api.calls).toContain("GET /api/projects/p-site/pages?range=30");
        expect(entry.view).toBe("entry");
        expect(api.calls).toContain("GET /api/projects/p-site/breakdown?dimension=entry&range=7");
    });

    it("answers 404 for an extension, which has no pages", async () => {
        const api = mockApi(accountRoutes);
        const thrown = await loader({
            request: new Request("http://localhost/projects/p-ext/pages"),
            params: { projectId: "p-ext" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
    });
});

describe("PagesView, top pages", () => {
    function view(pages = pageCounts(), scope = SCOPE) {
        return renderRoute(
            <PagesView
                context={projectContext()}
                scope={scope}
                bounds={BOUNDS}
                view="top"
                pages={pages}
            />,
        );
    }

    it("offers both reports as tabs and marks the one open", () => {
        view();
        const tabs = within(screen.getByRole("navigation", { name: "Page reports" }));
        expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual([
            "Top pages",
            "Entry pages",
        ]);
        expect(tabs.getByRole("link", { name: "Top pages" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(tabs.getByRole("link", { name: "Entry pages" })).toHaveAttribute(
            "href",
            "/projects/p-site/pages?view=entry",
        );
    });

    it("lists each page with its views and visitors, and no link: who saw a page is not kept", () => {
        view();
        const table = screen.getByRole("grid", { name: "Top pages" });
        expect(
            within(table)
                .getAllByRole("columnheader")
                .map((cell) => cell.textContent),
        ).toEqual(expect.arrayContaining(["Page", "Page views", "Visitors"]));
        const pricing = within(table).getByText("/pricing").closest("tr")!;
        expect(pricing.textContent).toContain("900");
        expect(pricing.textContent).toContain("400");
        expect(within(table).queryByRole("link", { name: /pricing/ })).toBeNull();
        // The rollup's fold row has no visitors to count.
        expect(within(table).getByText("(other)").closest("tr")!.textContent).toContain("—");
    });

    it("says from when visitors are counted on a range longer than 90 days", () => {
        view(pageCounts({ visitorsFrom: "2026-06-24" }));
        expect(
            screen.getByText(
                /Visitors are counted from Jun 24: who saw which page is kept for 90 days\./,
            ),
        ).toBeTruthy();
    });

    it("says from when views are counted under a filter", () => {
        view(pageCounts({ viewsFrom: "2026-06-24" }), {
            ...SCOPE,
            filters: [{ dimension: "country", value: "CA" }],
        });
        expect(
            screen.getByText(
                /Counted from Jun 24: under a filter, page views are kept for 90 days\./,
            ),
        ).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = view();
        await expectNoAxeViolations(container);
    });
});

describe("PagesView, entry pages", () => {
    function view() {
        return renderRoute(
            <PagesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="entry"
                breakdown={ENTRIES}
            />,
        );
    }

    it("links each entry page to its filter, and shows new visitors", () => {
        view();
        expect(screen.getByRole("link", { name: /^\/pricing/ })).toHaveAttribute(
            "href",
            "/projects/p-site/pages?filter=entry%3A%2Fpricing&view=entry",
        );
        expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(
            expect.arrayContaining(["New visitors"]),
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = view();
        await expectNoAxeViolations(container);
    });
});

describe("Entry pages with a goal", () => {
    it("asks for the goal's figures on the entry view", async () => {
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
                  ? json(ENTRIES)
                  : accountRoutes(method, path),
        );
        await loader({
            request: new Request("http://localhost/projects/p-site/pages?view=entry&goal=g1"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls).toContain(
            "GET /api/projects/p-site/breakdown?dimension=entry&range=30&goal=g1",
        );
    });
});

describe("Pages' downloads", () => {
    it("downloads top pages and entry pages each with the scope", () => {
        const { unmount } = renderRoute(
            <PagesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="top"
                pages={pageCounts()}
            />,
        );
        expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
            "href",
            "/projects/p-site/pages.csv",
        );
        unmount();
        renderRoute(
            <PagesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="entry"
                breakdown={ENTRIES}
            />,
        );
        expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
            "href",
            "/projects/p-site/pages.csv?view=entry",
        );
    });
});

describe("PagesView, entry pages with visits", () => {
    function view() {
        return renderRoute(
            <PagesView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                view="entry"
                breakdown={WITH_VISITS}
            />,
        );
    }

    it("shows each entry page's visits, bounce rate and visit duration", () => {
        view();
        expect(screen.getByRole("columnheader", { name: /Bounce rate/ })).toBeTruthy();
        expect(screen.getByText("25.0%")).toBeTruthy();
        expect(screen.getByText("1m 15s")).toBeTruthy();
    });

    it("names the dash under 5 visits", () => {
        view();
        expect(screen.getAllByText("fewer than 5 visits").length).toBeGreaterThan(0);
    });

    it("explains that visit columns count each visit by its own landing page", () => {
        view();
        expect(screen.getByText(/each visit by the page it began on/)).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = view();
        await expectNoAxeViolations(container);
    });
});
