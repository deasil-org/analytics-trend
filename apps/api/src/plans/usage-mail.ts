import { createElement } from "react";
import { translator, type Locale } from "../i18n/locale.ts";
import { UsageEmail } from "../mail/emails/usage.tsx";
import type { Mail } from "../mail/send.ts";
import { eventsOf, paidPlan, pauseAt, planName, type PaidPlanId, type PlanId } from "./plans.ts";

export type UsageLevel = "80" | "100" | "paused";

// locale: the recipient's. Counts reach the words as
// numbers, which the catalog writes as the language writes them.
export type UsageMailInput = {
    locale: Locale;
    to: string;
    accountName: string;
    level: UsageLevel;
    plan: PlanId;
    events: number;
    resumesOn: Date;
    fits: PaidPlanId | null;
    overLastMonth: boolean;
    appUrl: string;
};

// The day a paused account collects again: the first of the next UTC month.
// Worked out here rather than with usage.ts's monthStart, so the words need
// no database.
export function resumesOn(month: Date): Date {
    return new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
}

/** That day as the recipient's language writes it; English keeps "November 1". */
export function resumeDay(locale: Locale, day: Date): string {
    return new Intl.DateTimeFormat(locale, {
        month: "long",
        day: "numeric",
        timeZone: "UTC",
    }).format(day);
}

function words(input: UsageMailInput): { title: string; lines: string[] } {
    const t = translator(input.locale, "mail");
    const values = {
        account: input.accountName,
        plan: planName(input.plan),
        events: input.events,
        pause: pauseAt(input.plan),
        day: resumeDay(input.locale, input.resumesOn),
    };
    if (input.level === "paused") {
        const trial = input.plan === "trial";
        return {
            title: t("usage.paused.title", values),
            lines: [
                trial ? t("usage.paused.trialLead", values) : t("usage.paused.planLead", values),
                trial ? t("usage.paused.trialUntil", values) : t("usage.paused.planUntil", values),
            ],
        };
    }
    const limit = { ...values, limit: eventsOf(input.plan)! };
    if (input.level === "100") {
        const lines = [t("usage.over.lead", limit), t("usage.over.still", limit)];
        if (input.overLastMonth) {
            lines.push(
                input.fits
                    ? t("usage.over.fits", {
                          fits: planName(input.fits),
                          fitsEvents: paidPlan(input.fits).events,
                      })
                    : t("usage.over.largest", { largest: paidPlan("scale").events }),
            );
        }
        return { title: t("usage.over.title", values), lines };
    }
    return {
        title: t("usage.near.title", values),
        lines: [t("usage.near.lead", limit), t("usage.near.nothing", limit)],
    };
}

export function usageMail(input: UsageMailInput): Mail {
    const t = translator(input.locale, "mail");
    const usageUrl = `${input.appUrl.replace(/\/+$/, "")}/account/usage`;
    const { title, lines } = words(input);
    return {
        to: input.to,
        kind: "usage",
        locale: input.locale,
        subject: title,
        text: [...lines, `${t("usage.page")}: ${usageUrl}`].join("\n\n"),
        email: createElement(UsageEmail, { locale: input.locale, title, lines, usageUrl }),
    };
}
