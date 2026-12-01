import type { Locale } from "../i18n/locales.ts";
import type { Translator } from "../i18n/react.tsx";
// What the API answers for visits, and how the dashboard
// writes them.
export type VisitFigures = {
    visits: number;
    bounces: number | null;
    bounceRate: number | null;
    averageSeconds: number | null;
};
export type VisitSummary = {
    current: VisitFigures | null;
    previous: VisitFigures | null;
    from: string | null;
};

/**
 * A length of time as the language writes one, through Intl.DurationFormat:
 * "48s", "2m 14s" or "1h 3m" in English, "2 min 14 s" in Portuguese. Seconds
 * are dropped from an hour or more, where they say nothing.
 */
export function durationText(seconds: number, t: Translator<"dashboard">): string {
    const whole = Math.round(seconds);
    const parts =
        whole < 3600
            ? { minutes: Math.floor(whole / 60), seconds: whole % 60 }
            : { hours: Math.floor(whole / 3600), minutes: Math.floor((whole % 3600) / 60) };
    return new Intl.DurationFormat(t.locale, { style: "narrow" }).format(parts);
}

export function rateText(rate: number | null, locale: Locale): string {
    return rate === null
        ? "—"
        : new Intl.NumberFormat(locale, {
              style: "percent",
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
          }).format(rate);
}
