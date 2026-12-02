import { describe, expect, it } from "vitest";
import type { Breakdown } from "../components/report.tsx";
import { mockBreakdown } from "../lib/mocks/report.ts";
import { accountRoutes, json, mockApi, SITE } from "../lib/test-fixtures.ts";
import { loader as devicesCsv } from "./devices.csv.ts";
import { loader as eventsCsv } from "./events.csv.ts";
import { loader as funnelsCsv } from "./funnels.csv.ts";
import { loader as goalsCsv } from "./goals.csv.ts";
import { loader as journeysCsv } from "./journeys.csv.ts";
import { loader as retentionCsv } from "./retention.csv.ts";
import { loader as locationsCsv } from "./locations.csv.ts";
import { loader as pagesCsv } from "./pages.csv.ts";
import { loader as referralsCsv } from "./referrals.csv.ts";
import { loader as sourcesCsv } from "./sources.csv.ts";

// Each report table as a CSV: the page's own loader, so
// the file holds exactly the rows the page has, every one of them.

const GOAL = {
    id: "g1",
    name: "Clicked",
    kind: "event",
    eventName: "click",
    propertyKey: null,
    propertyValue: null,
    path: null,
    filling: false,
};

// A comment is one cell, so one with a comma in it comes quoted
// (csv.ts): read back as the text it holds.
const unquoted = (line: string) =>
    line.startsWith('"# ') && line.endsWith('"') ? line.slice(1, -1).replaceAll('""', '"') : line;

function lines(body: string) {
    expect(body.startsWith("﻿")).toBe(true);
    const all = body.slice(1).split("\r\n").filter(Boolean).map(unquoted);
    return {
        comments: all.filter((line) => line.startsWith("# ")),
        table: all.filter((line) => !line.startsWith("# ")),
    };
}

async function download(
    loader: (args: { request: Request; params: { projectId?: string } }) => Promise<Response>,
    path: string,
    routes: (method: string, path: string) => Response | undefined,
) {
    const api = mockApi(
        (method, apiPath) => routes(method, apiPath) ?? accountRoutes(method, apiPath),
    );
    const response = await loader({
        request: new Request(`http://localhost${path}`),
        params: { projectId: path.split("/")[2] },
    });
    api.restore();
    // Read as bytes: Response.text() would drop the byte-order mark being checked.
    const body = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await response.arrayBuffer());
    return { response, api, ...lines(body) };
}

// Sixty browsers, more than the page shows before "Show all", and a fold.
const MANY: Breakdown = {
    ...mockBreakdown(
        "browser",
        Array.from(
            { length: 60 },
            (_, index) => [`Browser ${index}`, 100 - index, 50] as [string, number, number],
        ),
    ),
    rest: { rows: 3, visitors: 7 },
};

describe("devices.csv", () => {
    it("writes every row under the table's columns, then the fold, as a download", async () => {
        const { response, comments, table } = await download(
            devicesCsv,
            "/projects/p-site/devices.csv?range=7&filter=country:CA",
            (_, path) =>
                path.startsWith("/api/projects/p-site/breakdown")
                    ? json(MANY)
                    : path === "/api/projects/p-site/goals"
                      ? json({ goals: [] })
                      : undefined,
        );
        expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(response.headers.get("content-disposition")).toMatch(
            /^attachment; filename="my-site-devices-browser-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv"$/,
        );
        expect(comments).toEqual(
            expect.arrayContaining([
                "# Project: My Site",
                "# Report: Devices, browsers",
                "# Filters: Country: Canada",
            ]),
        );
        expect(table[0]).toBe("browser,visitors,share,previous");
        expect(table).toHaveLength(1 + 60 + 1);
        expect(table[1]).toMatch(/^Browser 0,100,0\.\d+,50$/);
        expect(table.at(-1)).toBe("And 3 more,7,,");
    });

    it("adds the goal's columns, and names the goal, when one is chosen", async () => {
        const withGoal = {
            ...mockBreakdown("os", [["macOS", 40, 30]]),
            goal: "g1",
            goalFrom: null,
            rows: [
                {
                    value: "macOS",
                    visitors: 40,
                    newVisitors: 10,
                    previous: 30,
                    completions: 9,
                    conversions: 4,
                    conversionRate: 0.1,
                },
            ],
        };
        const { comments, table } = await download(
            devicesCsv,
            "/projects/p-site/devices.csv?view=os&goal=g1",
            (_, path) =>
                path.startsWith("/api/projects/p-site/breakdown")
                    ? json(withGoal)
                    : path === "/api/projects/p-site/goals"
                      ? json({ goals: [GOAL] })
                      : undefined,
        );
        expect(comments).toContain("# Goal: Clicked");
        expect(table[0]).toBe(
            "operating_system,visitors,share,previous,conversions,conversion_rate",
        );
        expect(table[1]).toBe("macOS,40,1,30,4,0.1");
    });

    it("answers as the page does for a project that is not there", async () => {
        const api = mockApi((method, path) =>
            path === "/api/demo/projects" ? json({ projects: [] }) : accountRoutes(method, path),
        );
        const thrown = await devicesCsv({
            request: new Request("http://localhost/projects/nope/devices.csv"),
            params: { projectId: "nope" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
    });
});

describe("locations.csv", () => {
    it("gives each country's code beside its name", async () => {
        const { table } = await download(
            locationsCsv,
            "/projects/p-site/locations.csv",
            (_, path) =>
                path.startsWith("/api/projects/p-site/breakdown")
                    ? json(
                          mockBreakdown("country", [
                              ["CA", 30, 20],
                              ["US", 10, 0],
                          ]),
                      )
                    : undefined,
        );
        expect(table[0]).toBe("code,country,visitors,share,previous");
        expect(table[1]).toBe("CA,Canada,30,0.75,20");
    });

    it("gives each language's code beside its name on the Languages tab", async () => {
        const { response, comments, table } = await download(
            locationsCsv,
            "/projects/p-site/locations.csv?view=language&filter=country:CA",
            (_, path) =>
                path.startsWith("/api/projects/p-site/breakdown?dimension=language")
                    ? json(
                          mockBreakdown("language", [
                              ["en", 30, 20],
                              ["fr", 10, 0],
                          ]),
                      )
                    : undefined,
        );
        expect(response.headers.get("content-disposition")).toMatch(/locations-languages-/);
        expect(comments).toContain("# Report: Locations, languages of Canada");
        expect(table[0]).toBe("code,language,visitors,share,previous");
        expect(table[1]).toBe("en,English,30,0.75,20");
    });
});

describe("referrals.csv", () => {
    it("gives each site's address and name, and a chosen site's landing pages when asked", async () => {
        const sites = {
            ...mockBreakdown("referrer", [
                ["www.reddit.com", 30, 20],
                ["blog.example", 5, 5],
            ]),
        };
        sites.rows = sites.rows.map((row) =>
            row.value === "www.reddit.com" ? { ...row, name: "Reddit" } : row,
        );
        const routes = (_: string, path: string) =>
            path.startsWith("/api/projects/p-site/breakdown?dimension=referrer")
                ? json(sites)
                : path.startsWith("/api/projects/p-site/breakdown?dimension=entry")
                  ? json(mockBreakdown("entry", [["/a", 20, 10]]))
                  : undefined;
        const list = await download(referralsCsv, "/projects/p-site/referrals.csv", routes);
        expect(list.table[0]).toBe("address,name,visitors,new_visitors,previous");
        expect(list.table[1]).toBe("www.reddit.com,Reddit,30,10,20");
        expect(list.table[2]).toBe("blog.example,,5,2,5");

        const landing = await download(
            referralsCsv,
            "/projects/p-site/referrals.csv?filter=referrer:www.reddit.com&landing=1",
            routes,
        );
        expect(landing.table[0]).toBe("entry_page,visitors,new_visitors,previous");
        expect(landing.table[1]).toBe("/a,20,7,10");
        expect(landing.response.headers.get("content-disposition")).toContain(
            "referrals-landing-pages",
        );
    });

    it("answers 404 for an extension, which has no referrers", async () => {
        const api = mockApi(accountRoutes);
        const thrown = await referralsCsv({
            request: new Request("http://localhost/projects/p-ext/referrals.csv"),
            params: { projectId: "p-ext" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
    });
});

describe("pages.csv", () => {
    it("writes top pages with their views and visitors, and says from when visitors count", async () => {
        const pages = {
            scope: { from: "2026-01-01", to: "2026-09-21", previous: null, filters: [] },
            rows: [
                { path: "/pricing", views: 90, previousViews: null, visitors: 40 },
                { path: "(other)", views: 2, previousViews: null, visitors: null },
            ],
            rest: { rows: 1, views: 3 },
            series: { bucket: "month", lines: [] },
            viewsFrom: null,
            visitorsFrom: "2026-06-24",
        };
        const { comments, table } = await download(
            pagesCsv,
            "/projects/p-site/pages.csv?range=365",
            (_, path) => (path.startsWith("/api/projects/p-site/pages") ? json(pages) : undefined),
        );
        expect(comments).toContain(
            "# Visitors are counted from 2026-06-24: who saw which page is kept for 90 days.",
        );
        expect(table).toEqual([
            "page,views,previous_views,visitors",
            "/pricing,90,,40",
            "(other),2,,",
            "And 1 more,3,,",
        ]);
    });

    it("writes entry pages from the entry view", async () => {
        const { table } = await download(
            pagesCsv,
            "/projects/p-site/pages.csv?view=entry",
            (_, path) =>
                path.startsWith("/api/projects/p-site/breakdown")
                    ? json(mockBreakdown("entry", [["/a", 9, 3]]))
                    : undefined,
        );
        expect(table[0]).toBe("entry_page,visitors,new_visitors,previous");
    });
});

describe("sources.csv", () => {
    it("writes each source with visitors, new visitors and visitor-days, and the goal's columns", async () => {
        const report = {
            scope: { from: "2026-08-23", to: "2026-09-21", previous: null, filters: [] },
            dimension: "source",
            goal: "g1",
            goalFrom: null,
            rows: [
                {
                    value: "=cmd",
                    visitors: 10,
                    newVisitors: 5,
                    visitorDays: 12,
                    completions: 3,
                    conversions: 2,
                    conversionRate: 0.1666,
                },
            ],
            series: { bucket: "day", lines: [] },
        };
        const { table } = await download(
            sourcesCsv,
            "/projects/p-site/sources.csv?dimension=source&goal=g1",
            (_, path) =>
                path.startsWith("/api/projects/p-site/sources")
                    ? json(report)
                    : path === "/api/projects/p-site/goals"
                      ? json({ goals: [GOAL] })
                      : undefined,
        );
        expect(table[0]).toBe(
            "source,visitors,new_visitors,visitor_days,conversions,conversion_rate",
        );
        // A hostile value never reaches a spreadsheet as a formula.
        expect(table[1]).toBe("'=cmd,10,5,12,2,0.1666");
    });
});

describe("events.csv", () => {
    it("writes every event name with its count and the previous period's, then the fold", async () => {
        const events = {
            scope: {
                from: "2026-08-23",
                to: "2026-09-21",
                previous: { from: "2026-07-24", to: "2026-08-22" },
                filters: [],
            },
            rows: [
                { name: "page_view", count: 900, previous: 800 },
                { name: "signup", count: 12, previous: 0 },
            ],
            rest: { rows: 2, count: 5 },
            total: 917,
            series: { bucket: "day", lines: [] },
            eventsFrom: "2026-06-24",
        };
        const { comments, table } = await download(
            eventsCsv,
            "/projects/p-site/events.csv?filter=country:CA",
            (_, path) =>
                path.startsWith("/api/projects/p-site/events")
                    ? json(events)
                    : path.startsWith("/api/projects/p-site/activity")
                      ? json({ events: [] })
                      : undefined,
        );
        expect(comments).toContain(
            "# Counted from 2026-06-24: under a filter, events are kept for 90 days.",
        );
        expect(table).toEqual([
            "event,count,previous",
            "page_view,900,800",
            "signup,12,0",
            "And 2 more,5,",
        ]);
    });
});

describe("goals.csv", () => {
    it("writes each goal's conversions, completions and rate, and says when one is still being counted", async () => {
        const report = {
            scope: { from: "2026-08-23", to: "2026-09-21", previous: null, filters: [] },
            goals: [
                {
                    id: "g1",
                    name: "Clicked",
                    completions: 40,
                    conversions: 30,
                    conversionRate: 0.05,
                    previousConversions: null,
                    filling: false,
                },
                {
                    id: "g2",
                    name: "Thanks",
                    completions: 0,
                    conversions: 0,
                    conversionRate: 0,
                    previousConversions: null,
                    filling: true,
                },
            ],
            series: { bucket: "day", lines: [] },
            goalFrom: null,
        };
        const { comments, table } = await download(
            goalsCsv,
            "/projects/p-site/goals.csv",
            (_, path) =>
                path.startsWith("/api/projects/p-site/goals/report")
                    ? json(report)
                    : path === "/api/projects/p-site/goals"
                      ? json({ goals: [] })
                      : undefined,
        );
        expect(table).toEqual([
            "goal,conversions,completions,conversion_rate,previous_conversions",
            "Clicked,30,40,0.05,",
            "Thanks,0,0,,",
        ]);
        expect(comments).toContain("# Still being counted from the last 90 days: Thanks.");
    });
});

describe("retention.csv", () => {
    it("writes one row per cohort and week", async () => {
        const cohorts = [
            { cohortWeek: "2026-09-07", weekOffset: 0, users: 10 },
            { cohortWeek: "2026-09-07", weekOffset: 1, users: 4 },
            { cohortWeek: "2026-09-14", weekOffset: 0, users: 8 },
        ];
        const { response, table } = await download(
            retentionCsv,
            "/projects/p-site/retention.csv",
            (_, path) =>
                path.startsWith("/api/projects/p-site/retention") ? json({ cohorts }) : undefined,
        );
        expect(table).toEqual([
            "cohort_week,week_offset,users",
            "2026-09-07,0,10",
            "2026-09-07,1,4",
            "2026-09-14,0,8",
        ]);
        expect(response.headers.get("content-disposition")).toContain(
            "my-site-retention-2026-09-07-to-",
        );
    });
});

describe("funnels.csv", () => {
    it("writes the chosen funnel's steps, and never a withheld step's count", async () => {
        const funnel = {
            id: "f1",
            name: "Recipe to save",
            goalIds: ["g1", "g2", "g3"],
            window: "1d",
        };
        const report = {
            scope: { from: "2026-08-23", to: "2026-09-21", previous: null, filters: [] },
            steps: [
                { goalId: "g1", name: "Opened", visitors: 200, withheld: false },
                { goalId: "g2", name: "Saved", visitors: 50, withheld: false },
                { goalId: "g3", name: "Signed up", visitors: null, withheld: true },
            ],
            window: "1d",
            from: "2026-08-23",
        };
        const { response, comments, table } = await download(
            funnelsCsv,
            "/projects/p-site/funnels.csv?funnel=f1",
            (_, path) =>
                path === "/api/projects/p-site/funnels"
                    ? json({ funnels: [funnel] })
                    : path === "/api/projects/p-site/goals"
                      ? json({ goals: [] })
                      : path.startsWith("/api/projects/p-site/funnels/report")
                        ? json(report)
                        : undefined,
        );
        expect(response.headers.get("content-disposition")).toContain(
            "my-site-funnel-recipe-to-save-2026-08-23-to-2026-09-21.csv",
        );
        expect(comments).toEqual(
            expect.arrayContaining([
                "# Report: Funnel, Recipe to save",
                "# Window: within 1 day of the first step",
            ]),
        );
        expect(table).toEqual([
            "step,goal,visitors,of_first,from_before",
            "1,Opened,200,,",
            "2,Saved,50,0.25,0.25",
            "3,Signed up,fewer than 5,,",
        ]);
    });

    it("answers 404 when the project has no funnel to export", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/p-site/funnels"
                ? json({ funnels: [] })
                : path === "/api/projects/p-site/goals"
                  ? json({ goals: [] })
                  : accountRoutes(method, path),
        );
        const thrown = await funnelsCsv({
            request: new Request("http://localhost/projects/p-site/funnels.csv"),
            params: { projectId: "p-site" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
    });
});

describe("journeys.csv", () => {
    it("writes every step of every column, then every move, Other named and small counts left empty", async () => {
        const journey = {
            scope: { from: "2026-08-23", to: "2026-09-21", previous: null, filters: [] },
            mode: "entry",
            from: "2026-08-23",
            visits: 90,
            columns: [
                {
                    index: 1,
                    total: 90,
                    steps: [{ step: "/", visits: 60, withheld: false, chosen: false }],
                    other: { visits: 30, withheld: false },
                    ended: { visits: null, withheld: true },
                },
                {
                    index: 2,
                    total: 50,
                    steps: [{ step: "/pricing", visits: 50, withheld: false, chosen: false }],
                    other: { visits: null, withheld: true },
                    ended: { visits: 50, withheld: false },
                },
                ...[3, 4, 5].map((index) => ({
                    index,
                    total: 0,
                    steps: [],
                    other: { visits: 0, withheld: false },
                    ended: { visits: 0, withheld: false },
                })),
            ],
            moves: [
                { from: { column: 1, step: "/" }, to: { column: 2, step: "/pricing" }, visits: 40 },
            ],
        };
        const { response, comments, table } = await download(
            journeysCsv,
            "/projects/p-site/journeys.csv?mode=after&step=%2F",
            (_, path) =>
                path.startsWith("/api/projects/p-site/journeys")
                    ? json(journey)
                    : path === "/api/projects/p-site/goals"
                      ? json({ goals: [] })
                      : undefined,
        );
        expect(response.headers.get("content-disposition")).toMatch(/my-site-journeys-after-/);
        expect(comments).toContain("# Report: Journeys, after /");
        expect(table).toEqual([
            "kind,step_number,step,to_step_number,to_step,visits",
            "step,1,/,,,60",
            "step,1,(other),,,30",
            "ended,1,,,,",
            "step,2,/pricing,,,50",
            "step,2,(other),,,",
            "ended,2,,,,50",
            "move,1,/,2,/pricing,40",
        ]);
    });
});

describe("breakdownTable with visits", () => {
    it("adds visits, bounce rate and visit duration when the rows carry them", async () => {
        const { breakdownTable } = await import("../lib/report-csv.server.ts");
        const base = mockBreakdown("referrer", [["google.com", 10, 8]]);
        const table = breakdownTable(
            {
                ...base,
                rows: [
                    {
                        ...base.rows[0]!,
                        visits: { visits: 6, bounces: 3, bounceRate: 0.5, averageSeconds: 40 },
                    },
                ],
            },
            { names: ["address"], nameCells: (value) => [value] },
        );
        expect(table.header).toEqual(
            expect.arrayContaining(["visits", "bounce_rate", "average_visit_seconds"]),
        );
        expect(table.rows[0]).toEqual(expect.arrayContaining([6, 0.5, 40]));
    });
});

// Revenue is written as the page shows it, and a
// figure from fewer than 5 conversions as "fewer than 5", never a number.
describe("revenue in the CSVs", () => {
    it("adds a breakdown's revenue when its rows carry it", async () => {
        const { breakdownTable } = await import("../lib/report-csv.server.ts");
        const base = mockBreakdown("browser", [
            ["Chrome", 10, 8],
            ["Firefox", 3, 2],
        ]);
        const rows = [
            { ...base.rows[0]!, conversions: 6, conversionRate: 0.6, revenue: 120.5 },
            { ...base.rows[1]!, conversions: 1, conversionRate: 0.3, revenue: null },
        ];
        const table = breakdownTable(
            { ...base, goal: "g4", rows },
            { names: ["browser"], nameCells: (value) => [value] },
        );
        expect(table.header).toContain("revenue");
        expect(table.rows[0]).toContain(120.5);
        expect(table.rows[1]).toContain("fewer than 5");
    });

    it("adds each goal's revenue and currency to the goals table, once a goal has revenue", async () => {
        const report = {
            scope: { from: "2026-08-23", to: "2026-09-21", previous: null, filters: [] },
            goals: [
                {
                    id: "g4",
                    name: "Purchase",
                    completions: 9,
                    conversions: 9,
                    conversionRate: 0.03,
                    previousConversions: null,
                    filling: false,
                    revenue: 1234.5,
                    previousRevenue: null,
                    currency: "USD",
                },
                {
                    id: "g1",
                    name: "Clicked",
                    completions: 40,
                    conversions: 30,
                    conversionRate: 0.05,
                    previousConversions: null,
                    filling: false,
                },
            ],
            series: { bucket: "day", lines: [] },
            goalFrom: null,
        };
        const { table } = await download(goalsCsv, "/projects/p-site/goals.csv", (_, path) =>
            path.startsWith("/api/projects/p-site/goals/report")
                ? json(report)
                : path === "/api/projects/p-site/goals"
                  ? json({ goals: [] })
                  : undefined,
        );
        expect(table).toEqual([
            "goal,conversions,completions,conversion_rate,previous_conversions,revenue,currency",
            "Purchase,9,9,0.03,,1234.5,USD",
            "Clicked,30,40,0.05,,,",
        ]);
    });
});

// The demo offers no downloads. In production its CSV addresses are answered
// 404 at the door, before a loader runs (demo-door.server.ts); this is the
// same answer from the route itself, wherever the app runs without the door.
describe("the demo", () => {
    it("has no CSV", async () => {
        const DEMO = { ...SITE, id: "p-demo", name: "Recipe Box" };
        const api = mockApi((method, path) => {
            if (path === "/api/demo/projects") return json({ projects: [DEMO] });
            if (path === "/api/me" || path === "/api/projects/summary")
                return json({ error: "Not signed in" }, 401);
            if (path.startsWith("/api/demo/projects/p-demo/breakdown")) return json(MANY);
            if (path === "/api/demo/projects/p-demo/goals") return json({ goals: [] });
            return accountRoutes(method, path);
        });
        const answer = await devicesCsv({
            request: new Request("http://localhost/projects/p-demo/devices.csv?range=7"),
            params: { projectId: "p-demo" },
        }).catch((thrown: unknown) => thrown);
        api.restore();

        expect(answer).toBeInstanceOf(Response);
        expect((answer as Response).status).toBe(404);
    });
});
