import { prisma } from "../db.ts";
import { changePlan } from "../plans/change.ts";
import { isPlanId, type PlanId } from "../plans/plans.ts";

// The operator's plan change: an account comped by
// hand, or a plan tried before billing exists. What a change clears is
// changePlan's, shared with the payment events.
export async function setPlan(input: {
    accountId: string;
    plan: unknown;
    operatorId: string;
}): Promise<{ ok: true; plan: PlanId } | { ok: false; status: number; error: string }> {
    if (!isPlanId(input.plan))
        return { ok: false, status: 400, error: "Choose trial, starter, growth, pro or scale" };
    const [account, operator] = await Promise.all([
        prisma.account.findUnique({ where: { id: input.accountId }, select: { plan: true } }),
        prisma.user.findUnique({ where: { id: input.operatorId }, select: { email: true } }),
    ]);
    if (!account) return { ok: false, status: 404, error: "No such account" };
    if (account.plan === input.plan) return { ok: true, plan: input.plan };
    const to = input.plan;
    await prisma.$transaction((tx) =>
        changePlan(tx, {
            accountId: input.accountId,
            from: account.plan,
            to,
            source: "operator",
            by: operator?.email ?? null,
            now: new Date(),
        }),
    );
    return { ok: true, plan: to };
}
