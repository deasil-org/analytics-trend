// analyticstrend.com's plans, as its docs state them, written here for the
// docs' own tests. They were the core's, which now has none: the plans live
// in analyticstrend.com's own build, whose tests check these pages against
// the real ones. Copied from apps/api/src/plans/plans.ts, the trial's member
// limit and the removal day as the core last had them, at b0c8e08.

export type Currency = "usd" | "cad" | "eur";
export type PaidPlanId = "starter" | "growth" | "pro" | "scale";

export const PAID_PLANS: readonly {
    id: PaidPlanId;
    name: string;
    events: number;
    prices: Record<Currency, number>;
}[] = [
    { id: "starter", name: "Starter", events: 100_000, prices: { usd: 9, cad: 12, eur: 9 } },
    { id: "growth", name: "Growth", events: 500_000, prices: { usd: 19, cad: 26, eur: 19 } },
    { id: "pro", name: "Pro", events: 2_000_000, prices: { usd: 39, cad: 54, eur: 39 } },
    { id: "scale", name: "Scale", events: 5_000_000, prices: { usd: 79, cad: 109, eur: 79 } },
];

export const CURRENCIES: readonly Currency[] = ["usd", "cad", "eur"];
export const PAUSE_PERCENT = 120;
// The first usage warning goes out at this share of a plan's events.
export const WARN_PERCENT = 80;
export const YEAR_IN_MONTHS = 10;
// People on an account during the free trial, open invitations included.
export const TRIAL_MEMBER_LIMIT = 100;
// The day after its trial or subscription ends that an account with no plan has its collected data removed.
export const REMOVAL_DAY = 60;

const plan = (id: PaidPlanId) => PAID_PLANS.find((each) => each.id === id)!;

/** Where collection pauses: 120% of the plan's events, and for a trial where Scale pauses. */
export function pauseAt(id: PaidPlanId | "trial"): number {
    return (plan(id === "trial" ? "scale" : id).events * PAUSE_PERCENT) / 100;
}

export function priceOf(id: PaidPlanId, interval: "month" | "year", currency: Currency): number {
    const monthly = plan(id).prices[currency];
    return interval === "year" ? monthly * YEAR_IN_MONTHS : monthly;
}

/** Money as the reader's language writes it, through Intl; a whole amount shows no cents. */
export function formatPrice(amount: number, currency: Currency, locale = "en"): string {
    return new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        trailingZeroDisplay: "stripIfInteger",
    }).format(amount);
}
