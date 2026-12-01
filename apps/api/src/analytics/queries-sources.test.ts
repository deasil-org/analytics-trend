import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { getSourcesReport } from "./queries.ts";

const ACCOUNT = "vitest-queries-sources";
let projectId: string;
let emptyId: string;

// May 2026 on purpose: far from rollup.test.ts's September window, so no
// concurrent rollup ever recomputes these hand-seeded DailyDimension rows.
const D10 = new Date("2026-05-10T00:00:00.000Z");
const D11 = new Date("2026-05-11T00:00:00.000Z");
const D12 = new Date("2026-05-12T00:00:00.000Z");

//   alice — Reddit on the 10th (first visit) and again on the 11th
//   bob   — Google on the 10th
//   carol — (not set) on the 11th
//   dave  — (direct) on the 12th
//   erin  — Reddit, campaign spring, on the 12th
beforeAll(async () => {
    await cleanup();
    ({ projectId } = await provisionProject(ACCOUNT, "sources-project", "web"));
    ({ projectId: emptyId } = await provisionProject(ACCOUNT, "sources-empty", "web"));

    const reddit = { source: "Reddit", channel: "Social" };
    await prisma.userDay.createMany({
        data: [
            { projectId, anonymousId: "alice", day: D10, firstSeen: true, ...reddit },
            { projectId, anonymousId: "alice", day: D11, ...reddit },
            {
                projectId,
                anonymousId: "bob",
                day: D10,
                firstSeen: true,
                source: "Google",
                channel: "Organic Search",
            },
            { projectId, anonymousId: "carol", day: D11, firstSeen: true },
            {
                projectId,
                anonymousId: "dave",
                day: D12,
                firstSeen: true,
                source: "(direct)",
                channel: "Direct",
            },
            {
                projectId,
                anonymousId: "erin",
                day: D12,
                firstSeen: true,
                ...reddit,
                campaign: "spring",
                medium: "social",
                content: "banner",
                term: "soup",
            },
        ],
    });

    // affiliate_click by source: alice clicked on the 10th, bob on the 10th,
    // erin on the 12th; alice's second visit, on the 11th, did not convert.
    await prisma.dailyDimension.createMany({
        data: [
            {
                projectId,
                day: D10,
                name: "affiliate_click",
                dimension: "source",
                value: "Reddit",
                events: 3,
                visitors: 1,
            },
            {
                projectId,
                day: D10,
                name: "affiliate_click",
                dimension: "source",
                value: "Google",
                events: 1,
                visitors: 1,
            },
            {
                projectId,
                day: D12,
                name: "affiliate_click",
                dimension: "source",
                value: "Reddit",
                events: 2,
                visitors: 1,
            },
        ],
    });
});

afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
});

async function cleanup() {
    const projects = await prisma.project.findMany({
        where: { account: { name: ACCOUNT } },
        select: { id: true },
    });
    const ids = projects.map((project) => project.id);
    await prisma.dailyDimension.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.userDay.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
}

const range = { from: D10, to: D12 };

function byValue<T extends { value: string }>(rows: T[]): Record<string, T> {
    return Object.fromEntries(rows.map((row) => [row.value, row]));
}

describe("getSourcesReport", () => {
    it("counts each visitor once across the range, however many days they came", async () => {
        const rows = byValue(
            (await getSourcesReport(projectId, { ...range, dimension: "source" })).rows,
        );

        expect(rows.Reddit).toMatchObject({ visitors: 2, visitorDays: 3, newVisitors: 2 });
        expect(rows.Google).toMatchObject({ visitors: 1, visitorDays: 1, newVisitors: 1 });
    });

    it("reports an unknown source as (not set) and a direct one as (direct)", async () => {
        const rows = byValue(
            (await getSourcesReport(projectId, { ...range, dimension: "source" })).rows,
        );

        expect(rows["(not set)"]?.visitors).toBe(1);
        expect(rows["(direct)"]?.visitors).toBe(1);
    });

    it("orders by visitors, most first", async () => {
        const { rows } = await getSourcesReport(projectId, { ...range, dimension: "source" });
        expect(rows[0]?.value).toBe("Reddit");
    });

    it("groups by channel or campaign when asked", async () => {
        const channels = byValue(
            (await getSourcesReport(projectId, { ...range, dimension: "channel" })).rows,
        );
        const campaigns = byValue(
            (await getSourcesReport(projectId, { ...range, dimension: "campaign" })).rows,
        );

        expect(channels.Social?.visitors).toBe(2);
        expect(campaigns.spring?.visitors).toBe(1);
        expect(campaigns["(not set)"]?.visitors).toBe(4);
    });

    // The link's other tags group the same way.
    it("groups by medium, content or term when asked", async () => {
        for (const [dimension, value] of [
            ["medium", "social"],
            ["content", "banner"],
            ["term", "soup"],
        ] as const) {
            const rows = byValue((await getSourcesReport(projectId, { ...range, dimension })).rows);
            expect(rows[value]?.visitors, dimension).toBe(1);
            expect(rows["(not set)"]?.visitors, dimension).toBe(4);
        }
    });

    it("is empty for a project with no visitors", async () => {
        expect(await getSourcesReport(emptyId, { ...range, dimension: "source" })).toEqual({
            rows: [],
            total: 0,
        });
    });
});

describe("getSourcesReport's comparison", () => {
    it("counts each value's visitors in the previous period, and zero where it had none", async () => {
        const { rows } = await getSourcesReport(projectId, {
            from: D12,
            to: D12,
            dimension: "source",
            previous: { from: D10, to: D11 },
        });
        const by = byValue(rows);
        expect(by["Reddit"]?.previous).toBe(1);
        expect(by["(direct)"]?.previous).toBe(0);
    });

    it("has no previous figure without a previous period", async () => {
        const { rows } = await getSourcesReport(projectId, { ...range, dimension: "source" });
        expect(rows.every((row) => row.previous === null)).toBe(true);
    });

    it("totals the distinct visitors in the range, which the rows can exceed", async () => {
        const { total } = await getSourcesReport(projectId, { ...range, dimension: "channel" });
        expect(total).toBe(5);
    });
});
