import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { prisma } from "../db.ts";
import { translator } from "../i18n/locale.ts";
import type { Mail } from "../mail/send.ts";
import { checkUsage, levelsReached } from "./usage-check.ts";

// The hourly check: each level once a month, the
// flags the collector and the banner read, and email to confirmed admins only.

const NOW = new Date("2026-10-15T12:00:00Z");
const OCTOBER = new Date("2026-10-01T00:00:00Z");
const DOMAIN = "@usage-check.test";
let accountId = "";
let projectId = "";
let outbox: Mail[] = [];
const log = { error: () => {} };
const run = () =>
    checkUsage({
        now: NOW,
        appUrl: "https://app.test",
        log,
        sendMail: async (mail) => {
            if (mail.to.endsWith(DOMAIN)) outbox.push(mail);
            return "sent";
        },
    });

async function events(iso: string, count: number) {
    await prisma.dailyEventCount.create({
        data: { projectId, day: new Date(`${iso}T00:00:00Z`), name: "page_view", count },
    });
}

beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: "vitest-usage-check" } });
    const account = await prisma.account.create({ data: { name: "vitest-usage-check" } });
    accountId = account.id;
    projectId = (
        await prisma.project.create({
            data: { name: "check", kind: "web", writeKey: `wk_check_${Date.now()}`, accountId },
        })
    ).id;
    const passwordHash = await hashPassword("a-long-enough-password");
    await prisma.user.create({
        data: {
            email: `admin${DOMAIN}`,
            passwordHash,
            emailConfirmedAt: new Date(),
            memberships: { create: { accountId, role: "admin" } },
        },
    });
    await prisma.user.create({
        data: {
            email: `unconfirmed${DOMAIN}`,
            passwordHash,
            memberships: { create: { accountId, role: "admin" } },
        },
    });
    await prisma.user.create({
        data: {
            email: `reader${DOMAIN}`,
            passwordHash,
            emailConfirmedAt: new Date(),
            memberships: { create: { accountId, role: "read" } },
        },
    });
});

beforeEach(async () => {
    outbox = [];
    await prisma.dailyEventCount.deleteMany({ where: { projectId } });
    await prisma.usageNotice.deleteMany({ where: { accountId } });
    await prisma.account.update({
        where: { id: accountId },
        data: { plan: "starter", overLimitFor: null, pausedFor: null },
    });
});

afterAll(async () => {
    await prisma.dailyEventCount.deleteMany({ where: { projectId } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: "vitest-usage-check" } });
    await prisma.$disconnect();
});

describe("levelsReached", () => {
    it("reaches each level at its edge", () => {
        expect(levelsReached("starter", 79_999)).toEqual([]);
        expect(levelsReached("starter", 80_000)).toEqual(["80"]);
        expect(levelsReached("starter", 100_000)).toEqual(["80", "100"]);
        expect(levelsReached("starter", 120_000)).toEqual(["80", "100", "paused"]);
    });

    it("gives a trial only its pause", () => {
        expect(levelsReached("trial", 5_999_999)).toEqual([]);
        expect(levelsReached("trial", 6_000_000)).toEqual(["paused"]);
    });
});

describe("checkUsage", () => {
    it("emails the confirmed admins once at 80%, and never again that month", async () => {
        await events("2026-10-03", 85_000);
        await run();
        await run();
        expect(outbox.map((mail) => mail.to)).toEqual([`admin${DOMAIN}`]);
        expect(outbox[0]!.subject).toBe("vitest-usage-check has used 80% of its events this month");
        expect(await prisma.usageNotice.count({ where: { accountId, month: OCTOBER } })).toBe(1);
    });

    it("sends one email for the highest level when several are reached at once, and records them all", async () => {
        await events("2026-10-03", 125_000);
        await run();
        expect(outbox).toHaveLength(1);
        expect(outbox[0]!.subject).toBe("vitest-usage-check has paused collecting events");
        const levels = await prisma.usageNotice.findMany({
            where: { accountId },
            select: { level: true },
        });
        expect(levels.map((row) => row.level).sort()).toEqual(["100", "80", "paused"]);
        const account = await prisma.account.findUniqueOrThrow({ where: { id: accountId } });
        expect(account.overLimitFor).toEqual(OCTOBER);
        expect(account.pausedFor).toEqual(OCTOBER);
    });

    it("names the plan that fits when last month was over too", async () => {
        await events("2026-09-20", 110_000);
        await events("2026-10-03", 104_000);
        await run();
        expect(outbox[0]!.text).toContain("At this rate the Growth plan fits");
    });

    it("leaves a trial alone until its pause point", async () => {
        await prisma.account.update({ where: { id: accountId }, data: { plan: "trial" } });
        await events("2026-10-03", 5_000_000);
        await run();
        expect(outbox).toEqual([]);
        await events("2026-10-04", 1_000_000);
        await run();
        expect(outbox.map((mail) => mail.subject)).toEqual([
            "vitest-usage-check has paused collecting events",
        ]);
    });

    it("sets the flags and records the notices even with no confirmed admin to tell", async () => {
        await prisma.user.update({
            where: { email: `admin${DOMAIN}` },
            data: { emailConfirmedAt: null },
        });
        await events("2026-10-03", 121_000);
        await run();
        expect(outbox).toEqual([]);
        expect(
            (await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).pausedFor,
        ).toEqual(OCTOBER);
        expect(await prisma.usageNotice.count({ where: { accountId } })).toBe(3);
        await prisma.user.update({
            where: { email: `admin${DOMAIN}` },
            data: { emailConfirmedAt: new Date() },
        });
    });

    // Each admin reads it in their own language, and one
    // AnalyticsTrend does not write in gets English.
    it.each([
        ["de", "de"],
        ["xx", "en"],
    ] as const)("writes to an admin whose language is %s in %s", async (stored, written) => {
        await prisma.user.update({ where: { email: `admin${DOMAIN}` }, data: { locale: stored } });
        try {
            await events("2026-10-03", 85_000);
            await run();
            expect(outbox).toHaveLength(1);
            expect(outbox[0]!.locale).toBe(written);
            expect(outbox[0]!.subject).toBe(
                translator(written, "mail")("usage.near.title", { account: "vitest-usage-check" }),
            );
        } finally {
            await prisma.user.update({
                where: { email: `admin${DOMAIN}` },
                data: { locale: "en" },
            });
        }
    });
});
