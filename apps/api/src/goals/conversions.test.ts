import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { coverageStart, parseScope, type Scope, type ScopeQuery } from "../analytics/scope.ts";
import { goalColumns, goalSeries } from "./conversions.ts";

// A goal's conversions beside a breakdown's rows: from the daily totals, or from raw events under a filter, over
// visitor-days from UserDay either way.

// September 2026, after rollup.test.ts's clock (2026-09-09): its unscoped
// rollup prunes raw events from before mid-June for every project, and
// recomputes only the days up to its own, so neither these raw events nor
// these hand-seeded totals are touched.
const NOW = new Date("2026-09-20T12:00:00.000Z");
const CREATED = { createdAt: new Date("2025-01-01T00:00:00.000Z") };
const ACCOUNT = "vitest-goal-conversions";
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
let projectId = "";
let goalId = "";

function scope(query: ScopeQuery): Scope {
    const parsed = parseScope(query, CREATED, NOW);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.scope;
}

const WEEK = { from: "2026-09-14", to: "2026-09-20" };
const GOAL = () => ({ id: goalId, rule: { kind: "event" as const, eventName: "signup" } });

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    projectId = (
        await prisma.project.create({
            data: {
                name: "Site",
                kind: "web",
                writeKey: "wk_goal_conversions",
                accountId: account.id,
            },
        })
    ).id;
    goalId = (
        await prisma.goal.create({
            data: {
                projectId,
                name: "Signed up",
                kind: "event",
                eventName: "signup",
                filledAt: NOW,
            },
        })
    ).id;
});

beforeEach(async () => {
    await prisma.dailyGoal.deleteMany({ where: { projectId } });
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

async function visitorDay(
    anonymousId: string,
    on: string,
    fields: { source?: string; country?: string } = {},
) {
    await prisma.userDay.create({ data: { projectId, anonymousId, day: day(on), ...fields } });
}

async function rolledUp(
    on: string,
    dimension: string,
    value: string,
    completions: number,
    conversions: number,
) {
    await prisma.dailyGoal.create({
        data: { goalId, projectId, day: day(on), dimension, value, completions, conversions },
    });
}

describe("goalColumns", () => {
    it("reads the daily totals, and rates them per visitor-day of the same value", async () => {
        await visitorDay("a", "2026-09-15", { source: "Reddit" });
        await visitorDay("a", "2026-09-16", { source: "Reddit" });
        await visitorDay("b", "2026-09-15", { source: "Reddit" });
        await visitorDay("c", "2026-09-15", { source: "Google" });
        await rolledUp("2026-09-15", "source", "Reddit", 4, 2);
        await rolledUp("2026-09-16", "source", "Reddit", 1, 1);
        await rolledUp("2026-09-01", "source", "Reddit", 9, 9);

        const { byValue, goalFrom } = await goalColumns(
            projectId,
            GOAL(),
            scope(WEEK),
            NOW,
            "source",
            ["Reddit", "Google"],
        );

        expect(byValue.get("Reddit")).toEqual({
            completions: 5,
            conversions: 3,
            conversionRate: 1,
        });
        expect(byValue.get("Google")).toEqual({
            completions: 0,
            conversions: 0,
            conversionRate: 0,
        });
        expect(goalFrom).toBeNull();
    });

    it("has no rate for a value with no visitor-days", async () => {
        const { byValue } = await goalColumns(projectId, GOAL(), scope(WEEK), NOW, "source", [
            "Nowhere",
        ]);
        expect(byValue.get("Nowhere")).toEqual({
            completions: 0,
            conversions: 0,
            conversionRate: null,
        });
    });

    it("counts the total, over every visitor-day in the range", async () => {
        await visitorDay("a", "2026-09-15");
        await visitorDay("b", "2026-09-15");
        await rolledUp("2026-09-15", "total", "", 3, 1);
        const { byValue } = await goalColumns(projectId, GOAL(), scope(WEEK), NOW, "total");
        expect(byValue.get("")).toEqual({ completions: 3, conversions: 1, conversionRate: 0.5 });
    });

    it("counts from raw events under a filter, matched to their visitor-days", async () => {
        await visitorDay("ca", "2026-09-15", { source: "Reddit", country: "CA" });
        await visitorDay("us", "2026-09-15", { source: "Reddit", country: "US" });
        for (const anonymousId of ["ca", "ca", "us"]) {
            await prisma.event.create({
                data: {
                    projectId,
                    name: "signup",
                    anonymousId,
                    ts: new Date("2026-09-15T10:00:00Z"),
                    client: "web",
                    clientVersion: "0.5.0",
                },
            });
        }
        // The daily totals say something else, to show they are not read.
        await rolledUp("2026-09-15", "source", "Reddit", 50, 50);

        const filtered = scope({ ...WEEK, filter: "country:CA" });
        const { byValue, goalFrom } = await goalColumns(
            projectId,
            GOAL(),
            filtered,
            NOW,
            "source",
            ["Reddit"],
        );
        expect(byValue.get("Reddit")).toEqual({
            completions: 2,
            conversions: 1,
            conversionRate: 1,
        });
        expect(goalFrom).toBeNull();

        const year = await goalColumns(
            projectId,
            GOAL(),
            scope({ range: "365", filter: "country:CA" }),
            NOW,
            "source",
            ["Reddit"],
        );
        expect(year.goalFrom).toBe(coverageStart(NOW).toISOString().slice(0, 10));
    });

    it("matches a goal's property and page rules under a filter too", async () => {
        await visitorDay("a", "2026-09-15", { country: "CA" });
        await prisma.event.create({
            data: {
                projectId,
                name: "page_view",
                anonymousId: "a",
                ts: new Date("2026-09-15T10:00:00Z"),
                client: "web",
                clientVersion: "0.5.0",
                props: { $path: "/thanks" },
            },
        });
        const page = { id: goalId, rule: { kind: "page" as const, path: "/thanks" } };
        const { byValue } = await goalColumns(
            projectId,
            page,
            scope({ ...WEEK, filter: "country:CA" }),
            NOW,
            "total",
        );
        expect(byValue.get("")).toMatchObject({ completions: 1, conversions: 1 });
    });
});

// With a goal chosen, the charts show each value's conversions and conversion
// rate per bucket, from the same totals and visitor-days as the table, so
// summed over the range they agree with it.
describe("goalSeries", () => {
    const point = (series: Awaited<ReturnType<typeof goalSeries>>, value: string, label: string) =>
        series.lines
            .find((line) => line.value === value)
            ?.points.find((each) => each.label === label);

    it("gives each value its conversions and rate per day, from the daily totals", async () => {
        await visitorDay("a", "2026-09-15", { source: "Reddit" });
        await visitorDay("b", "2026-09-15", { source: "Reddit" });
        await visitorDay("a", "2026-09-16", { source: "Reddit" });
        await visitorDay("c", "2026-09-16", { source: "Google" });
        await rolledUp("2026-09-15", "source", "Reddit", 3, 1);
        await rolledUp("2026-09-16", "source", "Reddit", 1, 1);

        const series = await goalSeries(projectId, GOAL(), scope(WEEK), NOW, "source", [
            "Reddit",
            "Google",
        ]);

        expect(series.bucket).toBe("day");
        expect(point(series, "Reddit", "2026-09-15")).toMatchObject({ conversions: 1, rate: 50 });
        expect(point(series, "Reddit", "2026-09-16")).toMatchObject({ conversions: 1, rate: 100 });
        expect(point(series, "Google", "2026-09-16")).toMatchObject({ conversions: 0, rate: 0 });
        // A day with no users of that value has no rate to draw.
        expect(point(series, "Google", "2026-09-15")).toMatchObject({ conversions: 0, rate: null });
        expect(series.other).toBeNull();
    });

    it("agrees with the table once summed over the range", async () => {
        await visitorDay("a", "2026-09-15", { source: "Reddit" });
        await visitorDay("b", "2026-09-16", { source: "Reddit" });
        await rolledUp("2026-09-15", "source", "Reddit", 2, 1);
        await rolledUp("2026-09-16", "source", "Reddit", 1, 1);

        const series = await goalSeries(projectId, GOAL(), scope(WEEK), NOW, "source", ["Reddit"]);
        const { byValue } = await goalColumns(projectId, GOAL(), scope(WEEK), NOW, "source", [
            "Reddit",
        ]);

        const summed = series.lines[0]!.points.reduce(
            (sum, each) => sum + (each.conversions ?? 0),
            0,
        );
        expect(summed).toBe(byValue.get("Reddit")!.conversions);
    });

    it("counts from raw events under a filter, and draws nothing before they are held", async () => {
        await visitorDay("ca", "2026-09-15", { source: "Reddit", country: "CA" });
        await prisma.event.create({
            data: {
                projectId,
                name: "signup",
                anonymousId: "ca",
                ts: new Date("2026-09-15T10:00:00Z"),
                client: "web",
                clientVersion: "0.5.0",
            },
        });
        await rolledUp("2026-09-15", "source", "Reddit", 50, 50);

        const week = await goalSeries(
            projectId,
            GOAL(),
            scope({ ...WEEK, filter: "country:CA" }),
            NOW,
            "source",
            ["Reddit"],
        );
        expect(point(week, "Reddit", "2026-09-15")).toMatchObject({ conversions: 1, rate: 100 });

        // A year under a filter starts before the raw events: those buckets are no data, not zero.
        const year = await goalSeries(
            projectId,
            GOAL(),
            scope({ range: "365", filter: "country:CA" }),
            NOW,
            "source",
            ["Reddit"],
        );
        expect(year.bucket).toBe("week");
        expect(year.lines[0]!.points[0]).toMatchObject({ conversions: null, rate: null });
    });

    it("adds every other value as one Other line when asked, leaving out the unrecorded", async () => {
        await visitorDay("a", "2026-09-15", { source: "Reddit" });
        await visitorDay("b", "2026-09-15", { source: "Google" });
        await visitorDay("c", "2026-09-15", { source: "Bing" });
        await visitorDay("d", "2026-09-15");
        await rolledUp("2026-09-15", "source", "Google", 1, 1);
        await rolledUp("2026-09-15", "source", "(not set)", 1, 1);

        const series = await goalSeries(projectId, GOAL(), scope(WEEK), NOW, "source", ["Reddit"], {
            other: true,
        });

        expect(series.other?.find((each) => each.label === "2026-09-15")).toMatchObject({
            conversions: 1,
            rate: 50,
        });
    });
});

// A goal with revenue adds its sum to each row's
// figures, withheld under 5 conversions, from the daily totals or, under a
// filter, from the raw events.
describe("goalColumns, for a goal with revenue", () => {
    const PURCHASE = () => ({
        id: goalId,
        rule: {
            kind: "event" as const,
            eventName: "signup",
            revenue: { key: "amount", currency: "USD" as const },
        },
    });

    it("sums the revenue of each value from the daily totals", async () => {
        await visitorDay("a", "2026-09-15", { source: "Reddit" });
        await prisma.dailyGoal.createMany({
            data: [
                {
                    goalId,
                    projectId,
                    day: day("2026-09-15"),
                    dimension: "source",
                    value: "Reddit",
                    completions: 4,
                    conversions: 4,
                    revenue: 80.5,
                },
                {
                    goalId,
                    projectId,
                    day: day("2026-09-16"),
                    dimension: "source",
                    value: "Reddit",
                    completions: 2,
                    conversions: 2,
                    revenue: 19.5,
                },
                {
                    goalId,
                    projectId,
                    day: day("2026-09-15"),
                    dimension: "source",
                    value: "Google",
                    completions: 1,
                    conversions: 1,
                    revenue: 250,
                },
            ],
        });
        const { byValue } = await goalColumns(projectId, PURCHASE(), scope(WEEK), NOW, "source", [
            "Reddit",
            "Google",
        ]);
        expect(byValue.get("Reddit")?.revenue).toBe(100);
        // One buyer: their revenue would be what that person paid.
        expect(byValue.get("Google")?.revenue).toBeNull();
    });

    it("sums the amounts of the raw events under a filter", async () => {
        for (const anonymousId of ["a", "b", "c", "d", "e"]) {
            await visitorDay(anonymousId, "2026-09-15", { source: "Reddit", country: "CA" });
            await prisma.event.create({
                data: {
                    projectId,
                    name: "signup",
                    anonymousId,
                    ts: new Date("2026-09-15T10:00:00Z"),
                    client: "web",
                    clientVersion: "0.7.0",
                    props: { amount: 10 },
                },
            });
        }
        const { byValue } = await goalColumns(
            projectId,
            PURCHASE(),
            scope({ ...WEEK, filter: "country:CA" }),
            NOW,
            "source",
            ["Reddit"],
        );
        expect(byValue.get("Reddit")).toMatchObject({ conversions: 5, revenue: 50 });
    });

    it("adds no revenue to a goal without it", async () => {
        const { byValue } = await goalColumns(projectId, GOAL(), scope(WEEK), NOW, "total");
        expect(byValue.get("")).not.toHaveProperty("revenue");
    });
});
