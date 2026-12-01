import type { Locale } from "../i18n/locales.ts";
import type { Translator } from "../i18n/react.tsx";
// A journey as the API answers it (apps/api/src/journeys/
// build.ts). Totals only: a count below 5 arrives as null with withheld set.

export type JourneyMode = "entry" | "after" | "before";
export type Count = { visits: number | null; withheld: boolean };
export type JourneyNode = { step: string; chosen: boolean } & Count;
export type JourneyColumn = {
    index: number;
    total: number | null;
    steps: JourneyNode[];
    other: Count;
    ended: Count;
};
/** step: null is Other. */
export type JourneyMove = {
    from: { column: number; step: string | null };
    to: { column: number; step: string | null };
    visits: number;
};
export type Journey = { visits: number | null; columns: JourneyColumn[]; moves: JourneyMove[] };

// The two ways the flow is drawn.
export type FlowView = "bars" | "cards";

// The API's limits (apps/api/src/journeys/build.ts).
export const DEPTH_DEFAULT = 5;
export const DEPTH_MIN = 3;
export const DEPTH_MAX = 8;
export const ROWS_DEFAULT = 6;
export const ROWS_MIN = 3;
export const ROWS_MAX = 10;

// A step's share of the start, as a card says it.
/** A share of a journey's start: "<1%", "40%", ">99%", as the language writes a percentage. */
export function sharePercent(visits: number, start: number, locale: Locale): string {
    if (start <= 0) return "";
    const share = visits / start;
    const format = (value: number) =>
        new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(value);
    return share > 0 && share < 0.01
        ? `<${format(0.01)}`
        : share > 0.99 && share < 1
          ? `>${format(0.99)}`
          : format(share);
}

export function ofStart(visits: number, start: number, t: Translator<"dashboard">): string {
    if (start <= 0) return "";
    return t("ofStart", { share: sharePercent(visits, start, t.locale) });
}
