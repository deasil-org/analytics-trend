import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { eventsOf, isPlanId, pauseAt, planFitting, type PaidPlanId, type PlanId } from "./plans.ts";

// An account's usage: its events in a calendar month
// in UTC, as report days are, summed from DailyEventCount over its projects.
// That table already leaves out the web SDK's visible-time signal, and bots
// never reach it. Worked out on read; nothing new is stored per event.

export function monthStart(now: Date, offset = 0): Date {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
}

export function monthKey(month: Date): string {
    return month.toISOString().slice(0, 7);
}

// A stored plan the code no longer knows reads as the trial, the one plan that
// never limits anyone.
export function planOf(value: string): PlanId {
    return isPlanId(value) ? value : "trial";
}

export type LimitState = "ok" | "over" | "paused";

// The hourly check writes the month it found the account over or paused;
// any other month is a month that has ended, which means neither.
export function limitState(
    account: { overLimitFor: Date | null; pausedFor: Date | null },
    now: Date,
): LimitState {
    const month = monthStart(now).getTime();
    if (account.pausedFor?.getTime() === month) return "paused";
    if (account.overLimitFor?.getTime() === month) return "over";
    return "ok";
}

// Every account's events in the month starting `month`. Demo projects are left
// out: their traffic is the server's own.
export async function usageByAccount(month: Date): Promise<Map<string, number>> {
    const rows = await prisma.$queryRaw<{ accountId: string; events: bigint }[]>(Prisma.sql`
    SELECT p."accountId", SUM(d."count")::bigint AS events
    FROM "DailyEventCount" d
    JOIN "Project" p ON p."id" = d."projectId"
    WHERE d."day" >= ${month} AND d."day" < ${monthStart(month, 1)} AND NOT p."isDemo"
    GROUP BY 1
  `);
    return new Map(rows.map((row) => [row.accountId, Number(row.events)]));
}

export async function projectUsage(
    accountId: string,
    month: Date,
): Promise<{ id: string; name: string; events: number }[]> {
    const projects = await prisma.project.findMany({
        where: { accountId, isDemo: false },
        select: { id: true, name: true },
        orderBy: { createdAt: "asc" },
    });
    if (projects.length === 0) return [];
    const sums = await prisma.dailyEventCount.groupBy({
        by: ["projectId"],
        where: {
            projectId: { in: projects.map((project) => project.id) },
            day: { gte: month, lt: monthStart(month, 1) },
        },
        _sum: { count: true },
    });
    const byProject = new Map(sums.map((row) => [row.projectId, row._sum.count ?? 0]));
    return projects.map((project) => ({ ...project, events: byProject.get(project.id) ?? 0 }));
}

// The `count` whole months before `month`, oldest first, a month with no events
// included as zero.
export async function monthlyUsage(
    accountId: string,
    month: Date,
    count: number,
): Promise<{ month: Date; events: number }[]> {
    const rows = await prisma.$queryRaw<{ month: Date; events: bigint }[]>(Prisma.sql`
    SELECT date_trunc('month', d."day") AS month, SUM(d."count")::bigint AS events
    FROM "DailyEventCount" d
    JOIN "Project" p ON p."id" = d."projectId"
    WHERE p."accountId" = ${accountId} AND NOT p."isDemo"
      AND d."day" >= ${monthStart(month, -count)} AND d."day" < ${month}
    GROUP BY 1
  `);
    const byMonth = new Map(rows.map((row) => [monthKey(row.month), Number(row.events)]));
    return Array.from({ length: count }, (_, index) => {
        const each = monthStart(month, index - count);
        return { month: each, events: byMonth.get(monthKey(each)) ?? 0 };
    });
}

// What GET /api/accounts/:id/usage answers.
export type AccountUsage = {
    plan: PlanId;
    trialEndsAt: string | null;
    month: string;
    events: number;
    limit: number | null;
    pauseAt: number;
    fits: PaidPlanId | null;
    state: LimitState;
    projects: { id: string; name: string; events: number }[];
    // Over: a 100% or pause email went out that month, which is the record of
    // the plan it had then.
    months: { month: string; events: number; over: boolean }[];
};

export async function accountUsage(accountId: string, now: Date): Promise<AccountUsage> {
    const account = await prisma.account.findUniqueOrThrow({
        where: { id: accountId },
        select: { plan: true, trialEndsAt: true, overLimitFor: true, pausedFor: true },
    });
    const plan = planOf(account.plan);
    const month = monthStart(now);
    const [projects, months, notices] = await Promise.all([
        projectUsage(accountId, month),
        monthlyUsage(accountId, month, 6),
        prisma.usageNotice.findMany({
            where: {
                accountId,
                level: { in: ["100", "paused"] },
                month: { gte: monthStart(now, -6), lt: month },
            },
            select: { month: true },
        }),
    ]);
    const overMonths = new Set(notices.map((notice) => monthKey(notice.month)));
    const events = projects.reduce((sum, project) => sum + project.events, 0);
    return {
        plan,
        trialEndsAt: account.trialEndsAt?.toISOString() ?? null,
        month: monthKey(month),
        events,
        limit: eventsOf(plan),
        pauseAt: pauseAt(plan),
        fits: planFitting(events),
        state: limitState(account, now),
        projects,
        months: months.map((each) => ({
            month: monthKey(each.month),
            events: each.events,
            over: overMonths.has(monthKey(each.month)),
        })),
    };
}

// A self-hosted copy's usage: the events, with no plan, limit or pause.
export type SelfHostedUsage = Pick<AccountUsage, "month" | "events" | "projects"> & {
    months: { month: string; events: number }[];
};

export async function selfHostedUsage(accountId: string, now: Date): Promise<SelfHostedUsage> {
    const month = monthStart(now);
    const [projects, months] = await Promise.all([
        projectUsage(accountId, month),
        monthlyUsage(accountId, month, 6),
    ]);
    return {
        month: monthKey(month),
        events: projects.reduce((sum, project) => sum + project.events, 0),
        projects,
        months: months.map((each) => ({ month: monthKey(each.month), events: each.events })),
    };
}

// For /api/me: enough for the dashboard's banner.
export async function accountLimit(
    accountId: string,
    now: Date,
): Promise<{ plan: PlanId; state: LimitState } | null> {
    const account = await prisma.account.findUnique({
        where: { id: accountId },
        select: { plan: true, overLimitFor: true, pausedFor: true },
    });
    return account ? { plan: planOf(account.plan), state: limitState(account, now) } : null;
}
