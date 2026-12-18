import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getBreakdownRows, getVisitorSeries } from "../analytics/breakdown.ts";
import { getDevices, getVisitorTotals } from "../analytics/live.ts";
import { PROJECT_REPORTS, type ReportProject } from "../analytics/routes.ts";
import { parseScope, type Scope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { writeRows } from "./store.ts";

// Imported visitors in the reports: added to the
// project's own over imported days, marked on the series, used by the
// previous period, and left out under a filter.

const ACCOUNT = "vitest-import-visitors";
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const NOW = d("2024-03-15");
let project: ReportProject;

function scope(from: string, to: string, filter?: string): Scope {
    const parsed = parseScope({ from, to, filter }, { createdAt: d("2023-01-01") }, NOW);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.scope;
}

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const created = await prisma.project.create({
        data: {
            name: "Site",
            kind: "web",
            writeKey: "wk_import_visitors",
            accountId: account.id,
            createdAt: d("2023-01-01"),
        },
    });
    project = { id: created.id, kind: "web", createdAt: created.createdAt, visitsFrom: null };
    const run = await prisma.historyImport.create({
        data: {
            projectId: created.id,
            source: "ga4",
            status: "done",
            firstDay: d("2024-01-01"),
            lastDay: d("2024-01-31"),
        },
    });
    await writeRows(
        run.id,
        created.id,
        [
            { day: d("2024-01-30"), dimension: "total", value: "", visitors: 10, newVisitors: 4 },
            { day: d("2024-01-31"), dimension: "total", value: "", visitors: 20, newVisitors: 6 },
            { day: d("2024-01-31"), dimension: "country", value: "CA", visitors: 7 },
            { day: d("2024-01-31"), dimension: "country", value: "DE", visitors: 9 },
            { day: d("2024-01-31"), dimension: "region", value: "Ontario", visitors: 4 },
            { day: d("2024-01-31"), dimension: "browser", value: "Firefox", visitors: 5 },
        ],
        [],
    );
    await prisma.userDay.createMany({
        data: [
            {
                projectId: created.id,
                anonymousId: "a1",
                day: d("2024-02-01"),
                firstSeen: true,
                country: "CA",
                region: "Ontario",
                browser: "Chrome",
                os: "Windows",
                device: "desktop",
            },
            {
                projectId: created.id,
                anonymousId: "a2",
                day: d("2024-02-01"),
                country: "FR",
                browser: "Firefox",
                os: "Linux",
                device: "desktop",
            },
            {
                projectId: created.id,
                anonymousId: "a1",
                day: d("2024-02-02"),
                country: "CA",
                region: "Ontario",
                browser: "Chrome",
                os: "Windows",
                device: "desktop",
            },
        ],
    });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("imported visitors", () => {
    it("overview totals add imported visitors and new visitors", async () => {
        expect(await getVisitorTotals(project.id, [], scope("2024-01-01", "2024-02-29"))).toEqual({
            visitors: 32,
            newVisitors: 11,
            dayOnlyVisitors: 0,
        });
    });

    it("the visitor series marks imported points with their source", async () => {
        const series = await getVisitorSeries(project.id, scope("2024-01-01", "2024-02-29"));
        const points = series.lines[0]!.points;
        expect(points.find((point) => point.label === "2024-01-31")).toEqual({
            label: "2024-01-31",
            value: 20,
            imported: "ga4",
        });
        expect(points.find((point) => point.label === "2024-01-05")).toEqual({
            label: "2024-01-05",
            value: 0,
            imported: "ga4",
        });
        expect(points.find((point) => point.label === "2024-02-01")).toEqual({
            label: "2024-02-01",
            value: 2,
        });
    });

    it("a split series adds imported visitors per value", async () => {
        const series = await getVisitorSeries(project.id, scope("2024-01-01", "2024-02-29"), {
            dimension: "country",
            values: ["DE", "CA"],
        });
        expect(
            series.lines.map(
                (line) => line.points.find((point) => point.label === "2024-01-31")?.value,
            ),
        ).toEqual([9, 7]);
    });

    it("a country breakdown adds imported visitors per country, in order", async () => {
        const rows = await getBreakdownRows(
            project.id,
            scope("2024-01-01", "2024-02-29"),
            "country",
        );
        expect(rows.rows.map((row) => [row.value, row.visitors])).toEqual([
            ["DE", 9],
            ["CA", 8],
            ["FR", 1],
        ]);
        expect(rows.recorded).toBe(18);
    });

    it("a breakdown's limit applies after adding", async () => {
        const rows = await getBreakdownRows(
            project.id,
            scope("2024-01-01", "2024-02-29"),
            "country",
            1,
        );
        expect(rows.rows.map((row) => row.value)).toEqual(["DE"]);
        expect(rows.rest).toEqual({ rows: 2, visitors: 9 });
    });

    it("regions add imported names", async () => {
        const rows = await getBreakdownRows(
            project.id,
            scope("2024-01-01", "2024-02-29"),
            "region",
        );
        expect(rows.rows).toEqual([expect.objectContaining({ value: "Ontario", visitors: 5 })]);
    });

    it("devices add imported browsers", async () => {
        const devices = await getDevices(project.id, [], scope("2024-01-01", "2024-02-29"));
        expect(devices.browsers).toEqual([
            { value: "Firefox", visitors: 6 },
            { value: "Chrome", visitors: 1 },
        ]);
    });

    it("a filter leaves imported days out and the overview says so", async () => {
        const filtered = scope("2024-01-01", "2024-02-29", "country:CA");
        const series = await getVisitorSeries(project.id, filtered);
        expect(series.lines[0]!.points.find((point) => point.label === "2024-01-31")).toEqual({
            label: "2024-01-31",
            value: 0,
        });
        expect(await getVisitorTotals(project.id, filtered.filters, filtered)).toEqual({
            visitors: 1,
            newVisitors: 1,
            dayOnlyVisitors: 0,
        });
        const overview = PROJECT_REPORTS.find((report) => report.path === "overview")!;
        const result = await overview.build(project, {
            from: "2024-01-01",
            to: "2024-02-29",
            filter: "country:CA",
        });
        expect(result).toMatchObject({ status: 200, body: { imported: [], importedHidden: true } });
    });

    it("the overview names the imported days", async () => {
        const overview = PROJECT_REPORTS.find((report) => report.path === "overview")!;
        const result = await overview.build(project, { from: "2024-01-01", to: "2024-02-29" });
        expect(result).toMatchObject({
            status: 200,
            body: {
                imported: [{ source: "ga4", from: "2024-01-01", to: "2024-01-31" }],
                importedHidden: false,
            },
        });
    });

    it("the previous period uses imported days too", async () => {
        const overview = PROJECT_REPORTS.find((report) => report.path === "overview")!;
        const result = await overview.build(project, { from: "2024-02-01", to: "2024-02-29" });
        expect(result).toMatchObject({
            status: 200,
            body: { previousTotals: { visitors: 30, newVisitors: 10 } },
        });
    });
});
