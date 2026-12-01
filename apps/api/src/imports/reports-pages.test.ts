import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getEventCounts } from "../analytics/event-counts.ts";
import { getPageCounts } from "../analytics/page-counts.ts";
import { getSourcesReport } from "../analytics/queries.ts";
import { PROJECT_REPORTS, type ReportProject } from "../analytics/routes.ts";
import { parseScope, type Scope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { visitColumns, visitSummary } from "../visits/figures.ts";
import { writeRows } from "./store.ts";

// Imported pages, events, visits and sources: added to the
// project's own over imported days, and left out under a filter.

const ACCOUNT = "vitest-import-pages";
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
            writeKey: "wk_import_pages",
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
            {
                day: d("2024-01-31"),
                dimension: "total",
                value: "",
                visitors: 10,
                views: 30,
                visits: 12,
                bounces: 5,
                seconds: 600,
            },
            { day: d("2024-01-31"), dimension: "path", value: "/", visitors: 8, views: 20 },
            { day: d("2024-01-31"), dimension: "path", value: "/pricing", visitors: 3, views: 9 },
            {
                day: d("2024-01-31"),
                dimension: "channel",
                value: "Organic Search",
                visitors: 6,
                visits: 7,
                bounces: 2,
                seconds: 300,
            },
            {
                day: d("2024-01-31"),
                dimension: "channel",
                value: "Referral",
                visitors: 2,
                visits: 2,
                bounces: 1,
                seconds: 20,
            },
        ],
        [
            { day: d("2024-01-31"), name: "page_view", count: 30, visitors: 10 },
            { day: d("2024-01-31"), name: "signup", count: 3, visitors: 2 },
        ],
    );
    // The project's own February, as the rollups leave it.
    await prisma.dailyDimension.create({
        data: {
            projectId: created.id,
            day: d("2024-02-01"),
            name: "page_view",
            dimension: "path",
            value: "/",
            events: 5,
            visitors: 2,
        },
    });
    await prisma.dailyEventCount.createMany({
        data: [
            { projectId: created.id, day: d("2024-02-01"), name: "page_view", count: 5 },
            { projectId: created.id, day: d("2024-02-01"), name: "signup", count: 1 },
        ],
    });
    await prisma.dailyVisit.create({
        data: {
            projectId: created.id,
            day: d("2024-02-01"),
            dimension: "all",
            value: "",
            visits: 3,
            bounces: 1,
            seconds: 90n,
        },
    });
    await prisma.dailyVisit.create({
        data: {
            projectId: created.id,
            day: d("2024-02-01"),
            dimension: "channel",
            value: "Organic Search",
            visits: 2,
            bounces: 0,
            seconds: 60n,
        },
    });
    await prisma.userDay.createMany({
        data: [
            {
                projectId: created.id,
                anonymousId: "a1",
                day: d("2024-02-01"),
                firstSeen: true,
                channel: "Organic Search",
                source: "Google",
            },
            {
                projectId: created.id,
                anonymousId: "a2",
                day: d("2024-02-01"),
                channel: "Direct",
                source: "(direct)",
            },
        ],
    });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("imported pages", () => {
    it("adds views and visitors per path, and marks the series", async () => {
        const pages = await getPageCounts(project.id, scope("2024-01-01", "2024-02-29"), NOW);
        expect(pages.rows.map((row) => [row.path, row.views, row.visitors])).toEqual([
            ["/", 25, 8],
            ["/pricing", 9, 3],
        ]);
        const home = pages.series.lines.find((line) => line.value === "/")!;
        expect(home.points.find((point) => point.label === "2024-01-31")).toEqual({
            label: "2024-01-31",
            value: 20,
            imported: "ga4",
        });
        expect(home.points.find((point) => point.label === "2024-02-01")).toEqual({
            label: "2024-02-01",
            value: 5,
        });
    });

    it("adds imported views to the previous period", async () => {
        const pages = await getPageCounts(project.id, scope("2024-02-01", "2024-02-29"), NOW);
        expect(pages.rows.find((row) => row.path === "/")?.previousViews).toBe(20);
    });

    it("adds nothing under a filter", async () => {
        const pages = await getPageCounts(
            project.id,
            scope("2024-01-01", "2024-02-29", "country:CA"),
            NOW,
        );
        expect(pages.rows).toEqual([]);
    });

    it("the pages body names the imported days", async () => {
        const report = PROJECT_REPORTS.find((each) => each.path === "pages")!;
        expect(await report.build(project, { from: "2024-01-01", to: "2024-02-29" })).toMatchObject(
            {
                status: 200,
                body: {
                    imported: [{ source: "ga4", from: "2024-01-01", to: "2024-01-31" }],
                    importedHidden: false,
                },
            },
        );
    });
});

describe("imported events", () => {
    it("adds counts per name, to the total and to the series", async () => {
        const events = await getEventCounts(project.id, scope("2024-01-01", "2024-02-29"), NOW);
        expect(events.rows.map((row) => [row.name, row.count])).toEqual([
            ["page_view", 35],
            ["signup", 4],
        ]);
        expect(events.total).toBe(39);
        const views = events.series.lines.find((line) => line.value === "page_view")!;
        expect(views.points.find((point) => point.label === "2024-01-31")).toEqual({
            label: "2024-01-31",
            value: 30,
            imported: "ga4",
        });
    });

    it("the events body names the imported days, and hides them under a filter", async () => {
        const report = PROJECT_REPORTS.find((each) => each.path === "events")!;
        expect(
            await report.build(project, {
                from: "2024-01-01",
                to: "2024-02-29",
                filter: "country:CA",
            }),
        ).toMatchObject({
            status: 200,
            body: { imported: [], importedHidden: true },
        });
    });
});

describe("imported visits", () => {
    it("adds visits, bounces and seconds to the overview's figures", async () => {
        const summary = await visitSummary(project, scope("2024-01-01", "2024-02-29"), NOW);
        expect(summary.current).toEqual({
            visits: 15,
            bounces: 6,
            bounceRate: 0.4,
            averageSeconds: 46,
        });
    });

    it("keeps the floor: under 5 visits, the count only", async () => {
        const { byValue } = await visitColumns(
            project,
            scope("2024-01-01", "2024-02-29"),
            NOW,
            "channel",
            ["Organic Search", "Referral"],
        );
        expect(byValue.get("Organic Search")).toEqual({
            visits: 9,
            bounces: 2,
            bounceRate: 2 / 9,
            averageSeconds: 40,
        });
        expect(byValue.get("Referral")).toEqual({
            visits: 2,
            bounces: null,
            bounceRate: null,
            averageSeconds: null,
        });
    });
});

describe("imported sources", () => {
    it("adds visitors and visitor-days per channel, and to the total", async () => {
        const report = await getSourcesReport(project.id, {
            from: d("2024-01-01"),
            to: d("2024-02-29"),
            dimension: "channel",
        });
        expect(report.rows.map((row) => [row.value, row.visitors, row.visitorDays])).toEqual([
            ["Organic Search", 7, 7],
            ["Referral", 2, 2],
            ["Direct", 1, 1],
        ]);
        expect(report.total).toBe(12);
    });

    it("adds nothing under a filter", async () => {
        const report = await getSourcesReport(project.id, {
            from: d("2024-01-01"),
            to: d("2024-02-29"),
            dimension: "channel",
            filters: [{ dimension: "country", value: "CA" }],
        });
        expect(report.rows).toEqual([]);
    });
});
