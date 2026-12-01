import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { getBreakdown, getBreakdownRows, getVisitorSeries } from "./breakdown.ts";
import { parseScope, type Scope, type ScopeQuery } from "./scope.ts";

// Called directly with a made-up project id: UserDay carries a bare projectId,
// so no project row is needed, and none is left behind.
const PROJECT = "vitest-breakdown";
const NOW = new Date("2026-09-20T12:00:00.000Z");
const CREATED = { createdAt: new Date("2025-01-01T00:00:00.000Z") };
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

type Fields = Partial<
    Record<
        | "country"
        | "region"
        | "browser"
        | "os"
        | "device"
        | "channel"
        | "source"
        | "campaign"
        | "entryPath"
        | "referrer",
        string | null
    >
> & { firstSeen?: boolean };

async function visit(anonymousId: string, on: string, fields: Fields = {}) {
    await prisma.userDay.create({
        data: { projectId: PROJECT, anonymousId, day: day(on), ...fields },
    });
}

function scope(query: ScopeQuery): Scope {
    const parsed = parseScope(query, CREATED, NOW);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.scope;
}

const WEEK = { from: "2026-09-14", to: "2026-09-20" };

async function clean() {
    await prisma.userDay.deleteMany({ where: { projectId: PROJECT } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

describe("getBreakdownRows", () => {
    it("counts distinct visitors per value, most first and ties by value, and counts those with none apart", async () => {
        await visit("a", "2026-09-15", { country: "US" });
        await visit("a", "2026-09-16", { country: "US" });
        await visit("b", "2026-09-15", { country: "CA" });
        await visit("c", "2026-09-15", { country: "BR" });
        await visit("d", "2026-09-15", { country: "US" });
        await visit("e", "2026-09-15");
        await visit("f", "2026-09-01", { country: "FR" });

        expect(await getBreakdownRows(PROJECT, scope(WEEK), "country")).toEqual({
            rows: [
                { value: "US", visitors: 2, newVisitors: 0, previous: 0 },
                { value: "BR", visitors: 1, newVisitors: 0, previous: 0 },
                { value: "CA", visitors: 1, newVisitors: 0, previous: 0 },
            ],
            rest: { rows: 0, visitors: 0 },
            recorded: 4,
            unrecorded: 1,
        });
    });

    it("combines filters on the same visitor-day", async () => {
        await visit("both", "2026-09-15", { country: "CA", browser: "Chrome", os: "macOS" });
        await visit("split", "2026-09-15", { country: "CA", browser: "Safari", os: "iOS" });
        await visit("split", "2026-09-16", { country: "US", browser: "Chrome", os: "Windows" });

        const rows = await getBreakdownRows(
            PROJECT,
            scope({ ...WEEK, filter: ["country:CA", "browser:Chrome"] }),
            "os",
        );
        expect(rows.rows).toEqual([{ value: "macOS", visitors: 1, newVisitors: 0, previous: 0 }]);
        expect(rows.recorded).toBe(1);
    });

    it("counts the rows and visitors beyond the limit", async () => {
        for (const [index, country] of ["US", "US", "US", "CA", "CA", "BR", "FR"].entries()) {
            await visit(`v${index}`, "2026-09-15", { country });
        }

        const rows = await getBreakdownRows(PROJECT, scope(WEEK), "country", 2);
        expect(rows.rows.map((row) => row.value)).toEqual(["US", "CA"]);
        expect(rows.rest).toEqual({ rows: 2, visitors: 2 });
    });

    it("gives each row its visitors in the previous period, and none for all time", async () => {
        await visit("a", "2026-09-15", { country: "US" });
        await visit("b", "2026-09-08", { country: "US" });
        await visit("c", "2026-09-09", { country: "US" });
        await visit("d", "2026-09-15", { country: "CA" });

        expect((await getBreakdownRows(PROJECT, scope(WEEK), "country")).rows).toEqual([
            { value: "CA", visitors: 1, newVisitors: 0, previous: 0 },
            { value: "US", visitors: 1, newVisitors: 0, previous: 2 },
        ]);
        expect((await getBreakdownRows(PROJECT, scope({ range: "all" }), "country")).rows).toEqual([
            { value: "US", visitors: 3, newVisitors: 0, previous: null },
            { value: "CA", visitors: 1, newVisitors: 0, previous: null },
        ]);
    });

    it("reads an empty channel and the rollup's (other) as (not set), and filters on it", async () => {
        await visit("a", "2026-09-15", { channel: null, country: "CA" });
        await visit("b", "2026-09-15", { channel: "(other)", country: "US" });
        await visit("c", "2026-09-15", { channel: "Search", country: "US" });

        const rows = await getBreakdownRows(PROJECT, scope(WEEK), "channel");
        expect(rows.rows).toEqual([
            { value: "(not set)", visitors: 2, newVisitors: 0, previous: 0 },
            { value: "Search", visitors: 1, newVisitors: 0, previous: 0 },
        ]);
        expect(rows.unrecorded).toBe(0);

        const countries = await getBreakdownRows(
            PROJECT,
            scope({ ...WEEK, filter: "channel:(not set)" }),
            "country",
        );
        expect(countries.rows.map((row) => row.value)).toEqual(["CA", "US"]);
    });

    it("filters on a value with quotes and percent signs exactly", async () => {
        await visit("a", "2026-09-15", { source: "o'brien%", country: "CA" });
        await visit("b", "2026-09-15", { source: "o'brienX", country: "US" });

        const rows = await getBreakdownRows(
            PROJECT,
            scope({ ...WEEK, filter: "source:o'brien%" }),
            "country",
        );
        expect(rows.rows.map((row) => row.value)).toEqual(["CA"]);
    });
});

describe("getBreakdownRows, new visitors, entry pages and referring sites", () => {
    it("counts the visitors whose first day falls in the range", async () => {
        await visit("new", "2026-09-15", { country: "US", firstSeen: true });
        await visit("back", "2026-09-15", { country: "US" });
        await visit("back", "2026-09-01", { country: "US", firstSeen: true });

        const rows = await getBreakdownRows(PROJECT, scope(WEEK), "country");
        expect(rows.rows).toEqual([{ value: "US", visitors: 2, newVisitors: 1, previous: 0 }]);
    });

    it("breaks visitors down by entry page, under a country filter", async () => {
        await visit("a", "2026-09-15", { entryPath: "/pricing", country: "CA" });
        await visit("b", "2026-09-15", { entryPath: "/pricing", country: "US" });
        await visit("c", "2026-09-15", { entryPath: "/", country: "CA" });
        await visit("d", "2026-09-15", { country: "CA" });

        const rows = await getBreakdownRows(
            PROJECT,
            scope({ ...WEEK, filter: "country:CA" }),
            "entry",
        );
        expect(rows.rows.map((row) => [row.value, row.visitors])).toEqual([
            ["/", 1],
            ["/pricing", 1],
        ]);
        expect(rows.unrecorded).toBe(1);
    });

    it("names each referring site from its source, and leaves an unknown one bare", async () => {
        await visit("a", "2026-09-15", {
            referrer: "www.reddit.com",
            source: "Reddit",
            channel: "Social",
        });
        await visit("b", "2026-09-16", {
            referrer: "www.reddit.com",
            source: "Reddit",
            channel: "Social",
        });
        await visit("c", "2026-09-15", {
            referrer: "blog.example",
            source: "blog.example",
            channel: "Referral",
        });
        // A tagged visit keeps its referrer under the tag's source; the name is
        // the one most often stored with the address.
        await visit("d", "2026-09-15", {
            referrer: "www.reddit.com",
            source: "Newsletter",
            channel: "Email",
        });
        await visit("e", "2026-09-15", { source: "(direct)", channel: "Direct" });

        const rows = await getBreakdownRows(PROJECT, scope(WEEK), "referrer");
        expect(rows.rows).toEqual([
            { value: "www.reddit.com", visitors: 3, newVisitors: 0, previous: 0, name: "Reddit" },
            { value: "blog.example", visitors: 1, newVisitors: 0, previous: 0 },
        ]);
    });

    it("leaves the name off when it is the address without its www", async () => {
        await visit("a", "2026-09-15", { referrer: "www.blog.example", source: "blog.example" });
        const rows = await getBreakdownRows(PROJECT, scope(WEEK), "referrer");
        expect(rows.rows[0]).not.toHaveProperty("name");
    });
});

describe("getVisitorSeries", () => {
    it("counts a visitor once per week, gives every week of the range and marks the weeks it cuts", async () => {
        await visit("w1", "2026-09-14");
        await visit("w1", "2026-09-15");
        await visit("w1", "2026-09-16");
        await visit("w2", "2026-09-15");

        const series = await getVisitorSeries(
            PROJECT,
            scope({ from: "2026-06-03", to: "2026-09-20" }),
        );
        expect(series.bucket).toBe("week");
        expect(series.lines).toHaveLength(1);
        const points = series.lines[0]!.points;
        expect(points).toHaveLength(16);
        expect(points[0]).toEqual({ label: "2026-06-01", value: 0, partial: true });
        // The last week holds today, which is still arriving.
        expect(points[15]).toEqual({ label: "2026-09-14", value: 2, partial: true });
        expect(points.slice(1, 15).every((point) => point.value === 0 && !point.partial)).toBe(
            true,
        );
    });

    it("counts a visitor once per month over more than a year", async () => {
        await visit("m1", "2026-01-05");
        await visit("m1", "2026-01-20");
        await visit("m2", "2026-01-07");
        await visit("m1", "2026-02-03");

        const series = await getVisitorSeries(
            PROJECT,
            scope({ from: "2025-08-01", to: "2026-09-20" }),
        );
        expect(series.bucket).toBe("month");
        const points = series.lines[0]!.points;
        expect(points.find((point) => point.label === "2026-01")?.value).toBe(2);
        expect(points.find((point) => point.label === "2026-02")?.value).toBe(1);
        expect(points[0]).toEqual({ label: "2025-08", value: 0 });
        expect(points[points.length - 1]).toEqual({ label: "2026-09", value: 0, partial: true });
    });

    it("splits by the given values, in the order given", async () => {
        await visit("a", "2026-09-15", { browser: "Chrome" });
        await visit("b", "2026-09-15", { browser: "Safari" });
        await visit("c", "2026-09-16", { browser: "Safari" });

        const series = await getVisitorSeries(PROJECT, scope(WEEK), {
            dimension: "browser",
            values: ["Safari", "Chrome"],
        });
        expect(series.bucket).toBe("day");
        expect(series.lines.map((line) => line.value)).toEqual(["Safari", "Chrome"]);
        expect(series.lines[0]!.points.slice(1, 3).map((point) => point.value)).toEqual([1, 1]);
        expect(series.lines[1]!.points.slice(1, 3).map((point) => point.value)).toEqual([1, 0]);
    });

    it("gives a one-day range one day", async () => {
        await visit("a", "2026-09-20");
        const series = await getVisitorSeries(
            PROJECT,
            scope({ from: "2026-09-20", to: "2026-09-20" }),
        );
        expect(series).toEqual({
            bucket: "day",
            lines: [{ value: "", points: [{ label: "2026-09-20", value: 1, partial: true }] }],
        });
    });
});

describe("getBreakdown", () => {
    it("adds the first five rows' series", async () => {
        for (const [index, country] of ["US", "US", "CA", "BR", "FR", "DE", "MX"].entries()) {
            await visit(`v${index}`, "2026-09-15", { country });
        }

        const breakdown = await getBreakdown(PROJECT, scope(WEEK), "country");
        expect(breakdown.series.lines.map((line) => line.value)).toEqual([
            "US",
            "BR",
            "CA",
            "DE",
            "FR",
        ]);
        expect(breakdown.regionsListed).toBeUndefined();
    });

    it("says whether the filtered country is one whose regions are recorded", async () => {
        await visit("a", "2026-09-15", { country: "CA", region: "Ontario" });

        const listed = await getBreakdown(
            PROJECT,
            scope({ ...WEEK, filter: "country:CA" }),
            "region",
        );
        expect(listed.regionsListed).toBe(true);
        expect(listed.rows).toEqual([
            { value: "Ontario", visitors: 1, newVisitors: 0, previous: 0 },
        ]);

        expect(
            (await getBreakdown(PROJECT, scope({ ...WEEK, filter: "country:SI" }), "region"))
                .regionsListed,
        ).toBe(false);
    });
});
