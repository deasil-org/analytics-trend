import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { getEventCounts } from "./event-counts.ts";
import { parseScope, type Scope, type ScopeQuery } from "./scope.ts";

// Events reference a project, so this one is real, under an account the
// suite removes again. UserDay and the rollup carry a bare projectId.
const NOW = new Date("2026-09-20T12:00:00.000Z");
const CREATED = { createdAt: new Date("2025-01-01T00:00:00.000Z") };
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
let projectId = "";

function scope(query: ScopeQuery): Scope {
    const parsed = parseScope(query, CREATED, NOW);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.scope;
}

async function rolledUp(name: string, on: string, count: number) {
    await prisma.dailyEventCount.create({ data: { projectId, day: day(on), name, count } });
}

async function visitorDay(
    anonymousId: string,
    on: string,
    fields: { country?: string; browser?: string } = {},
) {
    await prisma.userDay.create({ data: { projectId, anonymousId, day: day(on), ...fields } });
}

async function event(name: string, anonymousId: string, at: string, times = 1) {
    await prisma.event.createMany({
        data: Array.from({ length: times }, () => ({
            projectId,
            name,
            anonymousId,
            ts: new Date(at),
            client: "web",
            clientVersion: "0.3.0",
        })),
    });
}

async function cleanRows() {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.dailyEventCount.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
}

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: "vitest-event-counts" } });
    const account = await prisma.account.create({ data: { name: "vitest-event-counts" } });
    const project = await prisma.project.create({
        data: { name: "Counts", kind: "web", writeKey: "wk_event_counts", accountId: account.id },
    });
    projectId = project.id;
});
beforeEach(cleanRows);
afterAll(async () => {
    await cleanRows();
    await prisma.account.deleteMany({ where: { name: "vitest-event-counts" } });
    await prisma.$disconnect();
});

describe("getEventCounts without a filter", () => {
    it("reads the rollup over any range, with each name's previous period", async () => {
        await rolledUp("page_view", "2026-06-01", 5);
        await rolledUp("page_view", "2026-09-15", 3);
        await rolledUp("signup", "2026-09-15", 2);
        await rolledUp("page_view", "2026-05-01", 4);

        const counts = await getEventCounts(
            projectId,
            scope({ from: "2026-05-24", to: "2026-09-20" }),
            NOW,
        );
        expect(counts.rows).toEqual([
            { name: "page_view", count: 8, previous: 4 },
            { name: "signup", count: 2, previous: 0 },
        ]);
        expect(counts.total).toBe(10);
        expect(counts.eventsFrom).toBeNull();
        expect(counts.series.bucket).toBe("week");
    });

    it("sums each name per bucket, every bucket present", async () => {
        await rolledUp("page_view", "2026-09-15", 3);
        await rolledUp("page_view", "2026-09-16", 1);

        const counts = await getEventCounts(
            projectId,
            scope({ from: "2026-09-14", to: "2026-09-20" }),
            NOW,
        );
        expect(counts.series.lines).toHaveLength(1);
        expect(counts.series.lines[0]!.points.map((point) => point.value)).toEqual([
            0, 3, 1, 0, 0, 0, 0,
        ]);
    });

    it("counts the names and events beyond the limit", async () => {
        await rolledUp("a", "2026-09-15", 5);
        await rolledUp("b", "2026-09-15", 4);
        await rolledUp("c", "2026-09-15", 3);
        await rolledUp("d", "2026-09-15", 1);

        const counts = await getEventCounts(
            projectId,
            scope({ from: "2026-09-14", to: "2026-09-20" }),
            NOW,
            2,
        );
        expect(counts.rows.map((row) => row.name)).toEqual(["a", "b"]);
        expect(counts.rest).toEqual({ rows: 2, count: 4 });
        expect(counts.total).toBe(13);
    });
});

describe("getEventCounts under a filter", () => {
    it("counts only events whose visitor-day matches", async () => {
        await visitorDay("a", "2026-09-15", { country: "CA", browser: "Chrome" });
        await visitorDay("b", "2026-09-15", { country: "CA", browser: "Safari" });
        await event("page_view", "a", "2026-09-15T10:00:00Z", 2);
        await event("signup", "a", "2026-09-15T23:59:59Z");
        await event("page_view", "b", "2026-09-15T11:00:00Z");
        // No visitor-day at all, so no filter can match it.
        await event("page_view", "ghost", "2026-09-15T12:00:00Z");
        // Chrome on the 15th, but sent on the 16th, when it has no visitor-day.
        await event("page_view", "a", "2026-09-16T00:00:01Z");

        const counts = await getEventCounts(
            projectId,
            scope({ from: "2026-09-14", to: "2026-09-20", filter: "browser:Chrome" }),
            NOW,
        );
        expect(counts.rows).toEqual([
            { name: "page_view", count: 2, previous: 0 },
            { name: "signup", count: 1, previous: 0 },
        ]);
        expect(counts.total).toBe(3);
        expect(counts.eventsFrom).toBeNull();
    });

    it("counts only the last 90 days of a longer range, and says from when", async () => {
        await visitorDay("a", "2026-06-22", { country: "CA" });
        await visitorDay("a", "2026-06-23", { country: "CA" });
        await event("page_view", "a", "2026-06-22T12:00:00Z");
        await event("page_view", "a", "2026-06-23T12:00:00Z");

        const counts = await getEventCounts(
            projectId,
            scope({ from: "2026-05-24", to: "2026-09-20", filter: "country:CA" }),
            NOW,
        );
        expect(counts.eventsFrom).toBe("2026-06-23");
        expect(counts.total).toBe(1);
        expect(counts.rows).toEqual([{ name: "page_view", count: 1, previous: null }]);
    });

    it("covers a 90-day preset whole, but not the period before it", async () => {
        await visitorDay("a", "2026-06-23", { country: "CA" });
        await event("page_view", "a", "2026-06-23T12:00:00Z");

        const counts = await getEventCounts(
            projectId,
            scope({ range: "90", filter: "country:CA" }),
            NOW,
        );
        expect(counts.eventsFrom).toBeNull();
        expect(counts.rows).toEqual([{ name: "page_view", count: 1, previous: null }]);
    });

    it("compares a 30-day preset with the 30 days before it", async () => {
        await visitorDay("a", "2026-08-01", { country: "CA" });
        await visitorDay("a", "2026-09-15", { country: "CA" });
        await event("page_view", "a", "2026-08-01T12:00:00Z", 3);
        await event("page_view", "a", "2026-09-15T12:00:00Z");

        const counts = await getEventCounts(
            projectId,
            scope({ range: "30", filter: "country:CA" }),
            NOW,
        );
        expect(counts.rows).toEqual([{ name: "page_view", count: 1, previous: 3 }]);
    });

    it("answers a range wholly before the window with nothing, and the window's first day", async () => {
        await visitorDay("a", "2026-03-10", { country: "CA" });
        await event("page_view", "a", "2026-03-10T12:00:00Z");

        const counts = await getEventCounts(
            projectId,
            scope({ from: "2026-03-01", to: "2026-03-31", filter: "country:CA" }),
            NOW,
        );
        expect(counts).toMatchObject({ rows: [], total: 0, eventsFrom: "2026-06-23" });
        expect(counts.series.lines).toEqual([]);
    });
});

describe("getEventCounts and page_engagement", () => {
    it("counts no page_engagement under a filter", async () => {
        await visitorDay("v", "2026-09-18", { country: "CA" });
        await event("page_view", "v", "2026-09-18T10:00:00.000Z");
        await event("page_engagement", "v", "2026-09-18T10:00:05.000Z");
        const counts = await getEventCounts(
            projectId,
            scope({ from: "2026-09-14", to: "2026-09-20", filter: "country:CA" }),
            NOW,
        );
        expect(counts.rows.map((row) => row.name)).toEqual(["page_view"]);
        expect(counts.total).toBe(1);
    });
});
