import { prisma } from "../db.ts";

// Where an account stands with billing, worked out from
// its columns, the moment billing opened and the clock. Pure, so every edge
// of the 60 days can be tested without a database.

export const GRACE_DAYS = 30;
export const FINAL_WARNING_DAY = 53;
export const REMOVAL_DAY = 60;
export const REMINDER_DAYS = [14, 3] as const;
export const TRIAL_MONTHS = 3;
export const WELCOME_EVERY_DAYS = 30;

const DAY_MS = 86_400_000;

// In UTC, the day clamped to the month's last: three months from January 31
// is April 30, not May 1.
export function addMonths(date: Date, months: number): Date {
    const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
    const lastDay = new Date(
        Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
    ).getUTCDate();
    target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
    target.setUTCHours(
        date.getUTCHours(),
        date.getUTCMinutes(),
        date.getUTCSeconds(),
        date.getUTCMilliseconds(),
    );
    return target;
}

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

export type Stage = "off" | "trial" | "paid" | "comped" | "grace" | "stopped" | "removed";

export type BillingAccount = {
    plan: string;
    billingStatus: string;
    trialEndsAt: Date | null;
    lapsedAt: Date | null;
    dataRemovedAt: Date | null;
};

// Day 0 of the lifecycle, or null for an account that has not lapsed: the end
// of its subscription, or of its trial.
export function lapseStart(account: BillingAccount, now: Date): Date | null {
    if (account.billingStatus === "active" || account.billingStatus === "past_due") return null;
    if (account.billingStatus === "ended") return account.lapsedAt;
    if (account.plan !== "trial") return null;
    if (account.lapsedAt) return account.lapsedAt;
    if (account.trialEndsAt && account.trialEndsAt <= now) return account.trialEndsAt;
    return null;
}

export function stageOf(
    account: BillingAccount,
    openedAt: Date | null,
    now: Date,
): { stage: Stage; until: Date | null } {
    if (!openedAt) return { stage: "off", until: null };
    if (account.billingStatus === "active" || account.billingStatus === "past_due")
        return { stage: "paid", until: null };
    if (account.billingStatus === "none" && account.plan !== "trial")
        return { stage: "comped", until: null };
    const start = lapseStart(account, now);
    if (!start) return { stage: "trial", until: account.trialEndsAt };
    const days = (now.getTime() - start.getTime()) / DAY_MS;
    if (days < GRACE_DAYS) return { stage: "grace", until: addDays(start, GRACE_DAYS) };
    if (days < REMOVAL_DAY) return { stage: "stopped", until: addDays(start, REMOVAL_DAY) };
    // Past day 60: removed once the hourly job has done it, stopped until then.
    return account.dataRemovedAt
        ? { stage: "removed", until: null }
        : { stage: "stopped", until: null };
}

export function collectionStopped(stage: Stage): boolean {
    return stage === "stopped" || stage === "removed";
}

export async function billingOpenedAt(): Promise<Date | null> {
    const settings = await prisma.billingSettings.findUnique({
        where: { id: 1 },
        select: { openedAt: true },
    });
    return settings?.openedAt ?? null;
}
