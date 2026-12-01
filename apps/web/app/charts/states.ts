// The rules every chart and list follows, from the approved design.
// Pure, so each rule is tested on its own and every chart applies the same one.

import { formatPercent } from "../i18n/format.ts";
import type { Translator } from "../i18n/react.tsx";

// `partial` marks a week or month the range cuts, which would otherwise read
// as a drop.
// imported: the bucket holds days imported from another tool.
export type ImportSource = "ga4" | "plausible" | "fathom";
// importedShare: the share of the bucket's days that are imported, when only part are.
export type Point = {
    label: string;
    value: number | null;
    partial?: true;
    imported?: ImportSource;
    importedShare?: number;
};
export type ChartMode = "empty" | "single" | "few" | "many";

/** Up to this many known points, each is marked with a dot. */
export const FEW_POINTS_MAX = 14;

/** Below this total, shares read "3 of 4": a percentage of a handful overstates it. */
export const SHARE_COUNTS_BELOW = 20;

/** How many rows a list shows before folding the rest into "N others". */
export const TOP_ROWS = 5;

export function chartMode(points: Point[]): ChartMode {
    const known = points.filter((point) => point.value !== null).length;
    if (known === 0) return "empty";
    if (known === 1) return "single";
    return known <= FEW_POINTS_MAX ? "few" : "many";
}

export type Bucket = "day" | "week" | "month";

export function bucketFor(days: number): Bucket {
    if (days > 365) return "month";
    if (days > 90) return "week";
    return "day";
}

/**
 * A bucket's label in words, as the language writes a day: "Sep 2", "Week of
 * Aug 31, 2026", "Sep 2026" in English. A week carries its year because a
 * weekly range is long enough to span two. Labels arrive as the API sends
 * them, an ISO day for days and weeks (a week by its Monday) and YYYY-MM for
 * months.
 */
export function bucketText(
    label: string,
    bucket: Bucket,
    t: Translator<"dashboard">,
    partial = false,
): string {
    const day = new Date(bucket === "month" ? `${label}-01T00:00:00Z` : `${label}T00:00:00Z`);
    const as = (options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(t.locale, { ...options, timeZone: "UTC" }).format(day);
    const text =
        bucket === "month"
            ? as({ month: "short", year: "numeric" })
            : bucket === "week"
              ? t("weekOf", { day: as({ day: "numeric", month: "short", year: "numeric" }) })
              : as({ day: "numeric", month: "short" });
    return partial ? t("partial", { label: text }) : text;
}

function mondayOf(day: string): string {
    const date = new Date(`${day}T00:00:00Z`);
    const offset = (date.getUTCDay() + 6) % 7;
    return new Date(date.getTime() - offset * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Days summed into weeks (labelled by their Monday) or months. A bucket whose
 * every day is missing stays missing: a gap in the data is not a zero.
 */
export function bucketSeries(
    days: { day: string; value: number | null }[],
    bucket: Bucket,
): Point[] {
    if (bucket === "day") return days.map(({ day, value }) => ({ label: day, value }));

    const key = bucket === "week" ? mondayOf : (day: string) => day.slice(0, 7);
    const sums = new Map<string, number | null>();
    for (const { day, value } of days) {
        const label = key(day);
        const sum = sums.get(label) ?? null;
        sums.set(label, value === null ? sum : (sum ?? 0) + value);
    }
    return [...sums].map(([label, value]) => ({ label, value }));
}

/**
 * A row's share of a total, as people read it: counts for a handful, where 1
 * of 1 would otherwise shout "100%", and a percentage from 20 up that never
 * rounds into a claim the count contradicts.
 */
export function shareText(count: number, total: number, t: Translator<"dashboard">): string {
    if (total <= 0) return "0";
    if (total < SHARE_COUNTS_BELOW) return t("shareOf", { count, total });
    const percent = (count / total) * 100;
    const written = (value: number) => formatPercent(t.locale, value / 100);
    if (percent > 0 && percent < 1) return `<${written(1)}`;
    if (percent > 99 && percent < 100) return `>${written(99)}`;
    return written(Math.round(percent));
}

export function topWithOthers<T>(
    rows: T[],
    value: (row: T) => number,
    limit = TOP_ROWS,
): { rows: T[]; others: { rows: number; value: number } | null } {
    if (rows.length <= limit) return { rows, others: null };
    const rest = rows.slice(limit);
    return {
        rows: rows.slice(0, limit),
        others: { rows: rest.length, value: rest.reduce((sum, row) => sum + value(row), 0) },
    };
}

/** Always from zero, and never an empty span, so a flat line of zeros still draws. */
export function yDomain(points: Point[]): [0, number] {
    const max = Math.max(0, ...points.map((point) => point.value ?? 0));
    return [0, max === 0 ? 1 : max];
}

/**
 * The points as a chart should draw them for a project created on `created`
 * (an ISO day, or a timestamp whose day counts): a bucket that ended before
 * then is a gap, not a zero — the API gives every bucket of the range, but no
 * visitors before a project existed is not a figure. A bucket the project
 * began in keeps its figure, and its partial mark.
 */
export function clipToProject(points: Point[], bucket: Bucket, created: string): Point[] {
    const first = created.slice(0, 10);
    const endOf = (label: string): string => {
        if (bucket === "month") {
            const [year, month] = label.split("-").map(Number);
            return new Date(Date.UTC(year!, month!, 0)).toISOString().slice(0, 10);
        }
        if (bucket === "week")
            return new Date(Date.parse(`${label}T00:00:00Z`) + 6 * 86_400_000)
                .toISOString()
                .slice(0, 10);
        return label;
    };
    return points.map((point) => (endOf(point.label) < first ? { ...point, value: null } : point));
}

/**
 * Whether the point at `index` is partial or next to one: the segments a chart
 * draws dashed, so a week the range cuts, or today, does not read as a drop.
 */
export function touchesPartial(points: Point[], index: number): boolean {
    return Boolean(
        points[index]?.partial || points[index - 1]?.partial || points[index + 1]?.partial,
    );
}
