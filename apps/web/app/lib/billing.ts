import type { Locale } from "../i18n/locales.ts";
import type { Currency, Interval, PlanId } from "../../../api/src/plans/plans.ts";

// What GET /api/accounts/:id/billing answers (apps/api billing/view.ts).
export type Stage = "off" | "trial" | "paid" | "comped" | "grace" | "stopped" | "removed";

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

// "2027-02-01T00:00:00.000Z" as "February 1, 2027".
export function writtenDay(iso: string, locale: Locale): string {
    return new Date(iso).toLocaleDateString(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
    });
}
