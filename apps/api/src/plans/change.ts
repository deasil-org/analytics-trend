import type { Prisma } from "@prisma/client";
import type { PlanId } from "./plans.ts";
import { monthStart } from "./usage.ts";

// A change of plan, by the operator or by a payment. It clears this month's over and paused marks, so a paused
// account collects again within the collector's minute; the next hourly check
// sets either again if it still applies. This month's warnings were about the
// old plan, so they go too, and the new plan's own 80%, 100% and pause are
// sent; earlier months keep theirs for the usage history.
export async function changePlan(
    tx: Prisma.TransactionClient,
    input: {
        accountId: string;
        from: string;
        to: PlanId;
        source: "operator" | "billing";
        by: string | null;
        now: Date;
    },
): Promise<void> {
    await tx.account.update({
        where: { id: input.accountId },
        data: { plan: input.to, overLimitFor: null, pausedFor: null },
    });
    await tx.usageNotice.deleteMany({
        where: { accountId: input.accountId, month: { gte: monthStart(input.now) } },
    });
    await tx.planChange.create({
        data: {
            accountId: input.accountId,
            from: input.from,
            to: input.to,
            source: input.source,
            by: input.by,
        },
    });
}
