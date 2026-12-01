import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseScope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import {
    importedByBucket,
    importedByValue,
    importedEvents,
    importedEventsByBucket,
    importedMark,
    importedPart,
} from "./read.ts";
import type { ImportedSpan } from "./spans.ts";
import { writeRows } from "./store.ts";

// Reading an import's totals for a report: summed over the
// imported days, by value, by bucket and by event, and nothing under a filter.

const ACCOUNT = "vitest-import-read";
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
let projectId = "";
let ga: ImportedSpan;
let plausible: ImportedSpan;

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    projectId = (
        await prisma.project.create({
            data: { name: "Site", kind: "web", writeKey: "wk_import_read", accountId: account.id },
        })
    ).id;
    const first = await prisma.historyImport.create({
        data: {
            projectId,
            source: "ga4",
            status: "done",
            firstDay: d("2024-01-01"),
            lastDay: d("2024-01-31"),
        },
    });
    const second = await prisma.historyImport.create({
        data: {
            projectId,
            source: "plausible",
            status: "done",
            firstDay: d("2024-02-01"),
            lastDay: d("2024-02-29"),
        },
    });
    ga = { importId: first.id, source: "ga4", from: d("2024-01-01"), to: d("2024-01-31") };
    plausible = {
        importId: second.id,
        source: "plausible",
        from: d("2024-02-01"),
        to: d("2024-02-29"),
    };
    await writeRows(
        first.id,
        projectId,
        [
            {
                day: d("2024-01-30"),
                dimension: "total",
                value: "",
                visitors: 10,
                newVisitors: 4,
                views: 30,
                visits: 12,
                bounces: 5,
                seconds: 600,
            },
            {
                day: d("2024-01-31"),
                dimension: "total",
                value: "",
                visitors: 20,
                newVisitors: 6,
                views: 50,
                visits: 22,
                bounces: 7,
                seconds: 900,
            },
            { day: d("2024-01-30"), dimension: "country", value: "CA", visitors: 7 },
            { day: d("2024-01-30"), dimension: "country", value: "FR", visitors: 3 },
        ],
        [
            { day: d("2024-01-30"), name: "signup", count: 3, visitors: 2 },
            { day: d("2024-01-31"), name: "page_view", count: 50, visitors: 20 },
        ],
    );
    await writeRows(
        second.id,
        projectId,
        [
            {
                day: d("2024-02-01"),
                dimension: "total",
                value: "",
                visitors: 5,
                views: 9,
                visits: 6,
                bounces: 1,
                seconds: 100,
            },
            { day: d("2024-02-01"), dimension: "country", value: "CA", visitors: 5 },
        ],
        [{ day: d("2024-02-01"), name: "signup", count: 1, visitors: 1 }],
    );
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("importedByValue", () => {
    it("sums each value over two imports' spans", async () => {
        const totals = await importedByValue(projectId, [ga, plausible], "total");
        expect(totals.get("")).toEqual({
            visitors: 35,
            newVisitors: 10,
            views: 89,
            visits: 40,
            bounces: 13,
            seconds: 1600,
        });
        const countries = await importedByValue(projectId, [ga, plausible], "country");
        expect(countries.get("CA")?.visitors).toBe(12);
        expect(countries.get("FR")?.visitors).toBe(3);
    });

    it("keeps only the values asked for, and only the spans' days", async () => {
        const countries = await importedByValue(
            projectId,
            [{ ...ga, to: d("2024-01-30") }],
            "country",
            ["FR"],
        );
        expect([...countries.keys()]).toEqual(["FR"]);
        const none = await importedByValue(
            projectId,
            [{ ...ga, from: d("2024-01-31") }],
            "country",
        );
        expect(none.size).toBe(0);
    });

    it("is empty without spans", async () => {
        expect((await importedByValue(projectId, [], "total")).size).toBe(0);
    });
});

describe("importedByBucket", () => {
    it("labels days, weeks and months as the report's buckets are", async () => {
        const byDay = await importedByBucket(projectId, [ga, plausible], "day");
        expect(byDay.get("2024-01-31")?.get("")?.visitors).toBe(20);
        // 2024-01-30 and 2024-01-31 fall in the week of Monday 29 January;
        // 1 February too.
        const byWeek = await importedByBucket(projectId, [ga, plausible], "week");
        expect(byWeek.get("2024-01-29")?.get("")?.visitors).toBe(35);
        const byMonth = await importedByBucket(projectId, [ga, plausible], "month", "country");
        expect(byMonth.get("2024-01")?.get("CA")?.visitors).toBe(7);
        expect(byMonth.get("2024-02")?.get("CA")?.visitors).toBe(5);
    });
});

describe("importedEvents", () => {
    it("sums counts and visitors by name, and by bucket", async () => {
        const events = await importedEvents(projectId, [ga, plausible]);
        expect(events.get("signup")).toEqual({ count: 4, visitors: 3 });
        expect([...(await importedEvents(projectId, [ga], ["page_view"])).keys()]).toEqual([
            "page_view",
        ]);
        const byMonth = await importedEventsByBucket(projectId, [ga, plausible], "month");
        expect(byMonth.get("2024-02")?.get("signup")).toEqual({ count: 1, visitors: 1 });
    });
});

describe("importedPart", () => {
    const scope = (filter?: string) => {
        const parsed = parseScope(
            { from: "2024-01-01", to: "2024-03-31", filter },
            { createdAt: d("2023-01-01") },
            d("2024-04-15"),
        );
        if (!parsed.ok) throw new Error(parsed.error);
        return parsed.scope;
    };

    it("gives the spans when no filter is set", async () => {
        const part = await importedPart(projectId, scope());
        expect(part.hidden).toBe(false);
        expect(part.spans.map((span) => span.source)).toEqual(["ga4", "plausible"]);
    });

    it("gives nothing under a filter, and says it was hidden", async () => {
        expect(await importedPart(projectId, scope("country:CA"))).toEqual({
            spans: [],
            hidden: true,
        });
    });

    it("hides nothing when a filtered range has no imports", async () => {
        const parsed = parseScope(
            { from: "2024-06-01", to: "2024-06-30", filter: "country:CA" },
            { createdAt: d("2023-01-01") },
            d("2024-07-15"),
        );
        if (!parsed.ok) throw new Error(parsed.error);
        expect(await importedPart(projectId, parsed.scope)).toEqual({ spans: [], hidden: false });
    });
});

describe("importedMark", () => {
    const days = { from: d("2024-01-01"), to: d("2024-03-31") };

    it("is the source of the imported days in the bucket", () => {
        expect(importedMark([ga, plausible], d("2024-01-29"), "week", days)).toEqual({
            imported: "ga4",
        });
        expect(importedMark([ga, plausible], d("2024-02-01"), "month", days)).toEqual({
            imported: "plausible",
        });
        expect(importedMark([ga, plausible], d("2024-03-01"), "month", days)).toEqual({});
    });

    it("says what share of the bucket is imported, when only part of it is", () => {
        expect(importedMark([ga, plausible], d("2024-02-26"), "week", days)).toEqual({
            imported: "plausible",
            importedShare: 4 / 7,
        });
    });

    it("counts only the bucket's days inside the range", () => {
        expect(
            importedMark([ga], d("2024-01-01"), "week", {
                from: d("2024-01-03"),
                to: d("2024-03-31"),
            }),
        ).toEqual({ imported: "ga4" });
    });
});
