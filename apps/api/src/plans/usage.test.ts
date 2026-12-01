import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import {
    accountLimit,
    accountUsage,
    limitState,
    monthKey,
    monthStart,
    monthlyUsage,
    projectUsage,
    usageByAccount,
} from "./usage.ts";

// Usage is the account's events this UTC month, summed from the daily totals.

const ACCOUNT = "vitest-usage";
const NOW = new Date("2026-10-15T12:00:00Z");
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
let accountId = "";
let siteId = "";
let appId = "";

async function count(projectId: string, iso: string, name: string, value: number) {
    await prisma.dailyEventCount.create({ data: { projectId, day: day(iso), name, count: value } });
}

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ accountId, projectId: siteId } = await provisionProject(ACCOUNT, "usage-site", "web"));
    ({ projectId: appId } = await provisionProject(ACCOUNT, "usage-app", "app"));
});

beforeEach(async () => {
    await prisma.dailyEventCount.deleteMany({ where: { projectId: { in: [siteId, appId] } } });
    await prisma.usageNotice.deleteMany({ where: { accountId } });
    await prisma.account.update({
        where: { id: accountId },
        data: { plan: "trial", overLimitFor: null, pausedFor: null },
    });
});

afterAll(async () => {
    await prisma.dailyEventCount.deleteMany({ where: { projectId: { in: [siteId, appId] } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("monthStart", () => {
    it("is the first day of the UTC month, or of one before or after it", () => {
        expect(monthStart(NOW)).toEqual(day("2026-10-01"));
        expect(monthStart(NOW, -1)).toEqual(day("2026-09-01"));
        expect(monthStart(new Date("2026-12-31T23:59:59Z"), 1)).toEqual(day("2027-01-01"));
        expect(monthKey(monthStart(NOW))).toBe("2026-10");
    });
});

describe("limitState", () => {
    it("reads only this month's flags", () => {
        const october = day("2026-10-01");
        const september = day("2026-09-01");
        expect(limitState({ overLimitFor: null, pausedFor: null }, NOW)).toBe("ok");
        expect(limitState({ overLimitFor: october, pausedFor: null }, NOW)).toBe("over");
        expect(limitState({ overLimitFor: october, pausedFor: october }, NOW)).toBe("paused");
        expect(limitState({ overLimitFor: september, pausedFor: september }, NOW)).toBe("ok");
    });
});

describe("usage", () => {
    it("sums every project's events in the month, and nothing outside it", async () => {
        await count(siteId, "2026-10-01", "page_view", 1_000);
        await count(siteId, "2026-10-31", "signup", 5);
        await count(appId, "2026-10-10", "screen_view", 300);
        await count(siteId, "2026-09-30", "page_view", 7_000);
        await count(siteId, "2026-11-01", "page_view", 9_000);

        expect((await usageByAccount(monthStart(NOW))).get(accountId)).toBe(1_305);
        expect(await projectUsage(accountId, monthStart(NOW))).toEqual([
            { id: siteId, name: "usage-site", events: 1_005 },
            { id: appId, name: "usage-app", events: 300 },
        ]);
    });

    it("gives each of the months before, oldest first, with zeros", async () => {
        await count(siteId, "2026-09-12", "page_view", 40);
        await count(siteId, "2026-07-01", "page_view", 2);
        const months = await monthlyUsage(accountId, monthStart(NOW), 3);
        expect(months.map((month) => [monthKey(month.month), month.events])).toEqual([
            ["2026-07", 2],
            ["2026-08", 0],
            ["2026-09", 40],
        ]);
    });

    it("leaves out demo projects", async () => {
        const demo = await prisma.project.create({
            data: {
                name: "usage-demo",
                kind: "web",
                writeKey: `wk_usage_demo_${Date.now()}`,
                accountId,
                isDemo: true,
            },
        });
        await count(demo.id, "2026-10-02", "page_view", 50_000);
        await count(siteId, "2026-10-02", "page_view", 1);
        expect((await usageByAccount(monthStart(NOW))).get(accountId)).toBe(1);
        await prisma.dailyEventCount.deleteMany({ where: { projectId: demo.id } });
        await prisma.project.delete({ where: { id: demo.id } });
    });
});

describe("accountUsage", () => {
    it("answers a trial with its events and the plan they fit", async () => {
        await count(siteId, "2026-10-03", "page_view", 150_000);
        const usage = await accountUsage(accountId, NOW);
        expect(usage).toMatchObject({
            plan: "trial",
            month: "2026-10",
            events: 150_000,
            limit: null,
            pauseAt: 6_000_000,
            fits: "growth",
            state: "ok",
        });
        expect(usage.months).toHaveLength(6);
    });

    it("answers a paid plan with its limit and state, and marks the months it went over", async () => {
        await prisma.account.update({
            where: { id: accountId },
            data: { plan: "starter", overLimitFor: day("2026-10-01") },
        });
        await prisma.usageNotice.create({
            data: { accountId, month: day("2026-09-01"), level: "100" },
        });
        const usage = await accountUsage(accountId, NOW);
        expect(usage).toMatchObject({
            plan: "starter",
            limit: 100_000,
            pauseAt: 120_000,
            state: "over",
        });
        expect(usage.months.at(-1)).toMatchObject({ month: "2026-09", over: true });
        expect(usage.months.at(-2)).toMatchObject({ month: "2026-08", over: false });
    });

    it("gives /api/me the plan and the state", async () => {
        await prisma.account.update({
            where: { id: accountId },
            data: { plan: "pro", pausedFor: day("2026-10-01") },
        });
        expect(await accountLimit(accountId, NOW)).toEqual({ plan: "pro", state: "paused" });
        expect(await accountLimit("no-such-account", NOW)).toBeNull();
    });
});
