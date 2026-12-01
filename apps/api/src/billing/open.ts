import { isEntrypoint } from "../cli.ts";
import { prisma } from "../db.ts";
import { addMonths, billingOpenedAt, TRIAL_MONTHS } from "./lifecycle.ts";
import { providerFrom, type BillingProvider } from "./provider.ts";

// The one switch that turns billing on. It records the moment and gives
// every account still on the trial three months from it. Not undone here:
// turning billing off again is a support matter, not a button.
export async function openBilling(input: {
    now: Date;
    provider: BillingProvider | null;
}): Promise<{ ok: true; openedAt: Date; trials: number } | { ok: false; error: string }> {
    if (!input.provider)
        return { ok: false, error: "Configure BILLING_PROVIDER before opening billing" };
    const already = await billingOpenedAt();
    if (already) return { ok: true, openedAt: already, trials: 0 };

    const trialEndsAt = addMonths(input.now, TRIAL_MONTHS);
    return prisma.$transaction(
        async (tx) => {
            await tx.billingSettings.upsert({
                where: { id: 1 },
                create: { id: 1, openedAt: input.now },
                update: { openedAt: input.now },
            });
            const trials = await tx.account.updateMany({
                where: {
                    plan: "trial",
                    billingStatus: "none",
                    trialEndsAt: null,
                    projects: { none: { isDemo: true } },
                },
                data: { trialEndsAt },
            });
            return { ok: true as const, openedAt: input.now, trials: trials.count };
        },
        { timeout: 60_000 },
    );
}

// A new account's trial end: three months on once billing is open, none before.
export async function trialEndFor(now: Date): Promise<Date | null> {
    return (await billingOpenedAt()) ? addMonths(now, TRIAL_MONTHS) : null;
}

// node dist/billing/open.js — on the droplet, as docker compose exec api …
if (isEntrypoint(import.meta.filename)) {
    const result = await openBilling({ now: new Date(), provider: providerFrom(process.env) });
    if (!result.ok) {
        console.error(result.error);
        process.exit(1);
    }
    const day = (date: Date) => date.toISOString().slice(0, 10);
    console.log(
        `Billing opened on ${day(result.openedAt)}: ${result.trials} trials end on ${day(addMonths(result.openedAt, TRIAL_MONTHS))}.`,
    );
    await prisma.$disconnect();
}
