// The plans and their prices, in the one place the
// API, the dashboard, the pricing page and the docs all read, so a price or a
// limit is written once. Pure data and pure functions with no imports: the web
// app and the docs import this file by path, as they do collect/regions.ts.

export type PaidPlanId = "starter" | "growth" | "pro" | "scale";
export type PlanId = "trial" | PaidPlanId;
export type Currency = "usd" | "cad" | "eur";

export type PaidPlan = {
    id: PaidPlanId;
    name: string;
    events: number;
    prices: Record<Currency, number>;
};

// Monthly, in whole units, plus applicable tax. Set, never converted from an
// exchange rate.
export const PAID_PLANS: readonly PaidPlan[] = [
    { id: "starter", name: "Starter", events: 100_000, prices: { usd: 9, cad: 12, eur: 9 } },
    { id: "growth", name: "Growth", events: 500_000, prices: { usd: 19, cad: 26, eur: 19 } },
    { id: "pro", name: "Pro", events: 2_000_000, prices: { usd: 39, cad: 54, eur: 39 } },
    { id: "scale", name: "Scale", events: 5_000_000, prices: { usd: 79, cad: 109, eur: 79 } },
];

export const CURRENCIES: readonly Currency[] = ["usd", "cad", "eur"];

// Collection pauses past this share of a plan's events, and the
// first warning goes out at the other.
export const PAUSE_PERCENT = 120;
export const WARN_PERCENT = 80;

export const TRIAL_NAME = "Free trial";

export function isPlanId(value: unknown): value is PlanId {
    return value === "trial" || PAID_PLANS.some((plan) => plan.id === value);
}

export function paidPlan(id: PaidPlanId): PaidPlan {
    return PAID_PLANS.find((plan) => plan.id === id)!;
}

export function planName(id: PlanId): string {
    return id === "trial" ? TRIAL_NAME : paidPlan(id).name;
}

// A plan's events a month, or null for a trial, which has no limit.
export function eventsOf(id: PlanId): number | null {
    return id === "trial" ? null : paidPlan(id).events;
}

// Where collection pauses: 120% of the plan's events, and for a trial where
// Scale pauses, so one runaway trial cannot flood the server.
export function pauseAt(id: PlanId): number {
    return (paidPlan(id === "trial" ? "scale" : id).events * PAUSE_PERCENT) / 100;
}

// The smallest plan whose events cover a month's usage, or null past Scale.
export function planFitting(events: number): PaidPlanId | null {
    return PAID_PLANS.find((plan) => events <= plan.events)?.id ?? null;
}

// Money as the reader's language writes it, through Intl: $9, CA$12 and €9 in
// English, 9 $US in French. A whole amount shows no cents. English by default,
// for the docs, which are written in it.
export function formatPrice(amount: number, currency: Currency, locale = "en"): string {
    return new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        trailingZeroDisplay: "stripIfInteger",
    }).format(amount);
}

/** The currency's sign as the language writes it beside a price, for the switch that chooses one: $, CA$, €. */
export function currencySymbol(currency: Currency, locale = "en"): string {
    const parts = new Intl.NumberFormat(locale, { style: "currency", currency }).formatToParts(0);
    return parts.find((part) => part.type === "currency")?.value ?? currency.toUpperCase();
}

// Every plan is sold monthly or yearly, and a year costs ten months. Derived here, so a yearly price can never drift from its monthly one.
export type Interval = "month" | "year";
export const INTERVALS: readonly Interval[] = ["month", "year"];
export const YEAR_IN_MONTHS = 10;

export function priceOf(plan: PaidPlanId, interval: Interval, currency: Currency): number {
    const monthly = paidPlan(plan).prices[currency];
    return interval === "year" ? monthly * YEAR_IN_MONTHS : monthly;
}
