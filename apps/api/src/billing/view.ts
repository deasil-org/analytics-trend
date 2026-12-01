import { prisma } from "../db.ts";
import type { Currency, Interval, PlanId } from "../plans/plans.ts";
import { planOf } from "../plans/usage.ts";
import { stageOf, type Stage } from "./lifecycle.ts";

// What GET /api/accounts/:id/billing answers.
export type AccountBilling = {
    open: boolean;
    provider: string | null;
    stage: Stage;
    until: string | null;
    plan: PlanId;
    interval: Interval | null;
    currency: Currency | null;
    renewsAt: string | null;
    trialEndsAt: string | null;
    pastDue: boolean;
};

const SELECT = {
    plan: true,
    billingStatus: true,
    billingInterval: true,
    billingCurrency: true,
    renewsAt: true,
    trialEndsAt: true,
    lapsedAt: true,
    dataRemovedAt: true,
} as const;

export async function accountBilling(
    accountId: string,
    openedAt: Date | null,
    provider: string | null,
    now: Date,
): Promise<AccountBilling> {
    const account = await prisma.account.findUniqueOrThrow({
        where: { id: accountId },
        select: SELECT,
    });
    const { stage, until } = stageOf(account, openedAt, now);
    return {
        open: openedAt !== null,
        provider,
        stage,
        until: until?.toISOString() ?? null,
        plan: planOf(account.plan),
        interval: (account.billingInterval as Interval | null) ?? null,
        currency: (account.billingCurrency as Currency | null) ?? null,
        renewsAt: account.renewsAt?.toISOString() ?? null,
        trialEndsAt: account.trialEndsAt?.toISOString() ?? null,
        pastDue: account.billingStatus === "past_due",
    };
}

// For /api/me: enough for the dashboard's banner.
export async function meBilling(
    accountId: string,
    openedAt: Date | null,
    now: Date,
): Promise<{ stage: Stage; until: string | null; pastDue: boolean } | null> {
    const account = await prisma.account.findUnique({ where: { id: accountId }, select: SELECT });
    if (!account) return null;
    const { stage, until } = stageOf(account, openedAt, now);
    return {
        stage,
        until: until?.toISOString() ?? null,
        pastDue: account.billingStatus === "past_due",
    };
}
