import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import {
    monthKey,
    monthlyUsage,
    monthStart,
    projectUsage,
    usageByAccount,
} from "../usage/usage.ts";

export { monthKey, monthlyUsage, monthStart, projectUsage, usageByAccount };
import { eventsOf, isPlanId, pauseAt, planFitting, type PaidPlanId, type PlanId } from "./plans.ts";

// An account's usage: its events in a calendar month
// in UTC, as report days are, summed from DailyEventCount over its projects.
// That table already leaves out the web SDK's visible-time signal, and bots
// never reach it. Worked out on read; nothing new is stored per event.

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
