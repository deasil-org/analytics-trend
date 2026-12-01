import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { getPageCounts } from "./page-counts.ts";
import { coverageStart, parseScope, type Scope, type ScopeQuery } from "./scope.ts";

// The Pages report: views from the path rollup, or from
// raw events under a filter; visitors per page always from raw events, so
// they cover the 90 days those are kept.
const NOW = new Date("2026-09-20T12:00:00.000Z");
const CREATED = { createdAt: new Date("2025-01-01T00:00:00.000Z") };
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const WEEK = { from: "2026-09-14", to: "2026-09-20" };
const ACCOUNT = "vitest-page-counts";
let projectId = "";

function scope(query: ScopeQuery): Scope {
    const parsed = parseScope(query, CREATED, NOW);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.scope;
}

async function rolledUp(path: string, on: string, events: number) {
    await prisma.dailyDimension.create({
        data: {
            projectId,
            day: day(on),
            name: "page_view",
            dimension: "path",
            value: path,
            events,
            visitors: null,
        },
    });
}

async function viewed(anonymousId: string, path: string, at: string, name = "page_view") {
    await prisma.event.create({
        data: {
            projectId,
            name,
            anonymousId,
            ts: new Date(at),
            client: "web",
            clientVersion: "0.5.0",
            props: { $path: path },
        },
    });
}

async function visitorDay(anonymousId: string, on: string, country: string) {
    await prisma.userDay.create({ data: { projectId, anonymousId, day: day(on), country } });
}

async function cleanRows() {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.dailyDimension.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
}

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const project = await prisma.project.create({
        data: { name: "Pages", kind: "web", writeKey: "wk_page_counts", accountId: account.id },
    });
    projectId = project.id;
});
beforeEach(cleanRows);
afterAll(async () => {
    await cleanRows();
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("getPageCounts", () => {
    it("reads views from the rollup and visitors from raw events, against the previous period", async () => {
        await rolledUp("/a", "2026-09-15", 5);
        await rolledUp("/b", "2026-09-16", 2);
        await rolledUp("/a", "2026-09-08", 3);
        await viewed("x", "/a", "2026-09-15T10:00:00Z");
        await viewed("x", "/a", "2026-09-15T11:00:00Z");
        await viewed("y", "/a", "2026-09-15T12:00:00Z");
        await viewed("x", "/b", "2026-09-16T10:00:00Z");
        await viewed("z", "/a", "2026-09-15T10:00:00Z", "signup");

        const counts = await getPageCounts(projectId, scope(WEEK), NOW);
        expect(counts.rows).toEqual([
            { path: "/a", views: 5, previousViews: 3, visitors: 2 },
            { path: "/b", views: 2, previousViews: 0, visitors: 1 },
        ]);
        expect(counts.rest).toEqual({ rows: 0, views: 0 });
        expect(counts.viewsFrom).toBeNull();
        expect(counts.visitorsFrom).toBeNull();
        expect(counts.series.lines.map((line) => line.value)).toEqual(["/a", "/b"]);
        expect(
            counts.series.lines[0]!.points.find((point) => point.label === "2026-09-15")?.value,
        ).toBe(5);
    });

    it("says from when visitors are counted when the range reaches past the raw window", async () => {
        await rolledUp("/a", "2026-01-15", 4);
        const counts = await getPageCounts(projectId, scope({ range: "365" }), NOW);
        expect(counts.rows).toEqual([{ path: "/a", views: 4, previousViews: 0, visitors: 0 }]);
        expect(counts.visitorsFrom).toBe(coverageStart(NOW).toISOString().slice(0, 10));
        expect(counts.viewsFrom).toBeNull();
    });

    it("counts views from raw events under a filter, matching each to its visitor-day", async () => {
        await visitorDay("ca", "2026-09-15", "CA");
        await visitorDay("us", "2026-09-15", "US");
        await viewed("ca", "/a", "2026-09-15T10:00:00Z");
        await viewed("ca", "/a", "2026-09-15T11:00:00Z");
        await viewed("us", "/a", "2026-09-15T10:00:00Z");
        await rolledUp("/a", "2026-09-15", 3);

        const counts = await getPageCounts(
            projectId,
            scope({ ...WEEK, filter: "country:CA" }),
            NOW,
        );
        expect(counts.rows).toEqual([{ path: "/a", views: 2, previousViews: 0, visitors: 1 }]);
        expect(counts.viewsFrom).toBeNull();

        const year = await getPageCounts(
            projectId,
            scope({ range: "365", filter: "country:CA" }),
            NOW,
        );
        expect(year.viewsFrom).toBe(coverageStart(NOW).toISOString().slice(0, 10));
    });

    it("keeps the rollup's (other) row, which has no visitors to count", async () => {
        await rolledUp("/a", "2026-09-15", 5);
        await rolledUp("(other)", "2026-09-15", 2);
        const counts = await getPageCounts(projectId, scope(WEEK), NOW);
        expect(counts.rows).toContainEqual({
            path: "(other)",
            views: 2,
            previousViews: 0,
            visitors: null,
        });
    });

    it("sums the rows beyond the limit", async () => {
        await rolledUp("/a", "2026-09-15", 5);
        await rolledUp("/b", "2026-09-15", 3);
        await rolledUp("/c", "2026-09-15", 1);
        const counts = await getPageCounts(projectId, scope(WEEK), NOW, 1);
        expect(counts.rows.map((row) => row.path)).toEqual(["/a"]);
        expect(counts.rest).toEqual({ rows: 2, views: 4 });
    });
});

// An app's screens are counted as pages are, from the
// screen rollup, or raw screen views under a filter, with users from raw events.
describe("getPageCounts for screens", () => {
    async function screenRolled(screen: string, on: string, events: number) {
        await prisma.dailyDimension.create({
            data: {
                projectId,
                day: day(on),
                name: "screen_view",
                dimension: "screen",
                value: screen,
                events,
                visitors: null,
            },
        });
    }
    async function screenViewed(anonymousId: string, screen: unknown, at: string) {
        await prisma.event.create({
            data: {
                projectId,
                name: "screen_view",
                anonymousId,
                ts: new Date(at),
                client: "app",
                clientVersion: "t",
                props: { $screen: screen } as never,
            },
        });
    }

    it("reads screens from their rollup, with users from raw screen views", async () => {
        await screenRolled("Notes", "2026-09-15", 5);
        await screenRolled("Settings", "2026-09-15", 2);
        await rolledUp("/home", "2026-09-15", 9);
        await screenViewed("a", "Notes", "2026-09-15T10:00:00Z");
        await screenViewed("b", "Notes", "2026-09-15T11:00:00Z");

        const counts = await getPageCounts(projectId, scope(WEEK), NOW, undefined, "screen");

        expect(counts.rows.map((row) => [row.path, row.views, row.visitors])).toEqual([
            ["Notes", 5, 2],
            ["Settings", 2, 0],
        ]);
    });

    it("counts raw screen views under a filter, a nameless one as (not set)", async () => {
        await visitorDay("a", "2026-09-15", "CA");
        await screenViewed("a", "Notes", "2026-09-15T10:00:00Z");
        await screenViewed("a", "", "2026-09-15T10:05:00Z");
        await screenViewed("a", "(other)", "2026-09-15T10:06:00Z");

        const counts = await getPageCounts(
            projectId,
            scope({ ...WEEK, filter: "country:CA" }),
            NOW,
            undefined,
            "screen",
        );

        expect(counts.rows.map((row) => [row.path, row.views]).sort()).toEqual([
            ["(not set)", 2],
            ["Notes", 1],
        ]);
    });
});
