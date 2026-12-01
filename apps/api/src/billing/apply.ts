import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { changePlan } from "../plans/change.ts";
import type { BillingEvent } from "./provider.ts";

// A verified provider event, applied. The event's id is
// recorded first, in the same transaction, so a delivery repeated or replayed
// changes nothing the second time.
export async function applyEvent(
    event: BillingEvent,
    now = new Date(),
): Promise<"applied" | "duplicate" | "unknown-account"> {
    const account = await prisma.account.findUnique({
        where: { id: event.accountId },
        select: { plan: true },
    });
    if (!account) return "unknown-account";
    try {
        await prisma.$transaction(async (tx) => {
            await tx.billingEvent.create({ data: { id: event.id } });
            if (event.type === "subscription.active") {
                if (account.plan !== event.plan) {
                    await changePlan(tx, {
                        accountId: event.accountId,
                        from: account.plan,
                        to: event.plan,
                        source: "billing",
                        by: null,
                        now,
                    });
                }
                // Paying ends any lifecycle the account was in, wherever it was.
                await tx.account.update({
                    where: { id: event.accountId },
                    data: {
                        billingStatus: "active",
                        billingInterval: event.interval,
                        billingCurrency: event.currency,
                        billingCustomerId: event.customerId,
                        billingSubscriptionId: event.subscriptionId,
                        renewsAt: event.renewsAt,
                        lapsedAt: null,
                        dataRemovedAt: null,
                    },
                });
            } else if (event.type === "payment.failed") {
                await tx.account.update({
                    where: { id: event.accountId },
                    data: { billingStatus: "past_due" },
                });
            } else {
                await tx.account.update({
                    where: { id: event.accountId },
                    data: { billingStatus: "ended", lapsedAt: event.endedAt },
                });
            }
        });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
            return "duplicate";
        throw error;
    }
    return "applied";
}
