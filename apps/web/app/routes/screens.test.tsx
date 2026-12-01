import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { mockBreakdown, mockGoalSeries } from "../lib/mocks/report.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import {
    APP,
    accountRoutes,
    EXTENSION,
    json,
    mockApi,
    NOW,
    projectContext,
    SITE,
} from "../lib/test-fixtures.ts";
import type { PageCounts } from "./pages.tsx";
import { loader as csvLoader } from "./screens.csv.ts";
import { loader, ScreensView } from "./screens.tsx";

// Screens: an app's screens by views, and its first screens
// by the users who started their day on each, as Pages has Top pages and
// Entry pages for a website.

const LIVE_APP = { ...APP, lastEventAt: SITE.lastEventAt };
const SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const BOUNDS = { first: "2026-01-01", today: NOW.slice(0, 10) };
const SCREENS: PageCounts = {
    scope: {
        from: "2026-08-23",
        to: "2026-09-21",
        previous: { from: "2026-07-24", to: "2026-08-22" },
        filters: [],
    },
    rows: [
        { path: "Notes", views: 900, previousViews: 800, visitors: 400 },
        { path: "Note editor", views: 700, previousViews: 0, visitors: 380 },
    ],
    rest: { rows: 0, views: 0 },
    series: {
        bucket: "day",
        lines: [
            {
                value: "Notes",
                points: [
                    { label: "2026-09-20", value: 30 },
                    { label: "2026-09-21", value: 31 },
                ],
            },
        ],
    },
    viewsFrom: null,
    visitorsFrom: null,
};
const FIRST = mockBreakdown("entry", [
    ["Notes", 300, 250],
    ["Onboarding", 120, 100],
]);
const GOAL = {
    id: "g1",
    name: "Synced",
    kind: "event" as const,
    eventName: "sync_finished",
    propertyKey: null,
    propertyValue: null,
    path: null,
    filling: false,
};

const routes = (method: string, path: string) =>
    path === "/api/projects/summary"
        ? json({ projects: [SITE, EXTENSION, APP] })
        : path === "/api/projects/p-app/goals"
          ? json({ goals: [GOAL] })
          : path.startsWith("/api/projects/p-app/screens")
            ? json(SCREENS)
            : path.startsWith("/api/projects/p-app/breakdown")
              ? json(FIRST)
              : accountRoutes(method, path);

describe("Screens loader", () => {
    it("asks for screens by default, and first screens with the goal when chosen", async () => {
        const api = mockApi(routes);
        const top = await loader({
            request: new Request("http://localhost/projects/p-app/screens?range=7"),
            params: { projectId: "p-app" },
        });
        const first = await loader({
            request: new Request(
                "http://localhost/projects/p-app/screens?view=first&goal=g1&chart=conversions",
            ),
            params: { projectId: "p-app" },
        });
        api.restore();
        expect(top.view).toBe("top");
        expect(api.calls).toContain("GET /api/projects/p-app/screens?range=7");
        expect(first.view).toBe("entry");
        expect(api.calls).toContain(
            "GET /api/projects/p-app/breakdown?dimension=entry&range=30&goal=g1",
        );
        expect(first.view === "entry" && first.goalChart).toBe("conversions");
    });

    it("answers 404 for a website, which has pages instead", async () => {
        const api = mockApi(routes);
        const thrown = await loader({
            request: new Request("http://localhost/projects/p-site/screens"),
            params: { projectId: "p-site" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
    });
});

describe("ScreensView", () => {
    const top = () =>
        renderRoute(
            <ScreensView
                context={projectContext(LIVE_APP)}
                scope={SCOPE}
                bounds={BOUNDS}
                view="top"
                pages={SCREENS}
            />,
        );

    it("offers Screens and First screens as tabs", () => {
        top();
        const tabs = within(screen.getByRole("navigation", { name: "Screen reports" }));
        expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual([
            "Screens",
            "First screens",
        ]);
        expect(tabs.getByRole("link", { name: "Screens" })).toHaveAttribute("aria-current", "page");
        expect(tabs.getByRole("link", { name: "First screens" })).toHaveAttribute(
            "href",
            "/projects/p-app/screens?view=first",
        );
    });

    it("lists each screen with its views and users, and no filter link", () => {
        top();
        expect(screen.getByRole("heading", { name: "Most viewed screens" })).toBeTruthy();
        const table = within(screen.getByRole("grid", { name: "Screens" }));
        expect(table.getByRole("columnheader", { name: "Screen" })).toBeTruthy();
        expect(table.getByRole("columnheader", { name: "Screen views" })).toBeTruthy();
        expect(table.getByRole("columnheader", { name: "Users" })).toBeTruthy();
        expect(table.queryByRole("link", { name: /^Notes/ })).toBeNull();
    });

    it("says from when users are counted on a long range", () => {
        renderRoute(
            <ScreensView
                context={projectContext(LIVE_APP)}
                scope={SCOPE}
                bounds={BOUNDS}
                view="top"
                pages={{ ...SCREENS, visitorsFrom: "2026-06-23" }}
            />,
        );
        expect(
            screen.getByText(
                /Users are counted from Jun 23: who saw which screen is kept for 90 days\./,
            ),
        ).toBeTruthy();
    });

    it("links each first screen to its filter, with the goal chart", () => {
        renderRoute(
            <ScreensView
                context={projectContext(LIVE_APP)}
                scope={SCOPE}
                bounds={BOUNDS}
                view="entry"
                breakdown={{
                    ...FIRST,
                    goal: "g1",
                    goalFrom: null,
                    goalSeries: mockGoalSeries(FIRST.series.lines),
                }}
                goals={[GOAL]}
                goal="g1"
            />,
        );
        const table = within(screen.getByRole("grid", { name: "First screens" }));
        expect(table.getByRole("link", { name: /^Onboarding/ })).toHaveAttribute(
            "href",
            "/projects/p-app/screens?filter=entry%3AOnboarding&view=first&goal=g1",
        );
        expect(
            screen.getByRole("heading", { name: "Conversion rate to Synced by first screen" }),
        ).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = top();
        await expectNoAxeViolations(container);
    });
});

describe("Screens' CSV", () => {
    it("downloads screens, and names an app's entry filter as its first screen", async () => {
        const api = mockApi(routes);
        const response = await csvLoader({
            request: new Request(
                "http://localhost/projects/p-app/screens.csv?filter=entry:Onboarding",
            ),
            params: { projectId: "p-app" },
        });
        api.restore();
        const text = await response.text();
        expect(text).toContain("screen,views,previous_views,users");
        expect(text).toContain("First screen: Onboarding");
        expect(text).not.toContain("Entry page");
    });
});
