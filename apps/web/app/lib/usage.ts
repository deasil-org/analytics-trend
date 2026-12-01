import type { Locale } from "../i18n/locales.ts";
import type { Translator } from "../i18n/react.tsx";
import { planName, type PaidPlanId, type PlanId } from "../../../api/src/plans/plans.ts";

// What GET /api/accounts/:id/usage answers (apps/api plans/usage.ts).
export type LimitState = "ok" | "over" | "paused";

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
    months: { month: string; events: number; over: boolean }[];
};

export const count = (value: number, locale: Locale) => value.toLocaleString(locale);

// "2026-10" as "October 2026".
export function monthLabel(key: string, locale: Locale): string {
    return new Date(`${key}-01T00:00:00Z`).toLocaleDateString(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    });
}

// The day a paused account collects again: the first of the next UTC month.
export function resumesOn(now: Date, locale: Locale): string {
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toLocaleDateString(
        locale,
        {
            month: "long",
            day: "numeric",
            timeZone: "UTC",
        },
    );
}

/** A plan's name as the dashboard says it: the free trial in the page's language, a paid plan by its own name. */
export function planLabel(id: PlanId, td: Translator<"dashboard">): string {
    return id === "trial" ? td("planTrial") : planName(id);
}
