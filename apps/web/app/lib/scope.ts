import { historyStart } from "./dashboard.ts";
import type { MessageKey, Translator } from "../i18n/react.tsx";
import { countryName, languageName } from "./dashboard.ts";

// What every dashboard page shows: one range of UTC days and up to one filter
// per visitor dimension. This module is the only code that reads or
// writes them in a URL, so every link agrees on the format.
//
// Filters travel as a repeated `filter=dimension:value` rather than as
// `country=CA`: the dashboard measures itself with AnalyticsTrend's own web
// SDK, which reads a landing page's `source` and `ref` parameters as where the
// visit came from, and a `source=` filter would be recorded as exactly that.

export const FILTER_DIMENSIONS = [
    "country",
    "region",
    "browser",
    "os",
    "device",
    "language",
    "version",
    "channel",
    "source",
    "campaign",
    "medium",
    "content",
    "term",
    "entry",
    "referrer",
] as const;
export type FilterDimension = (typeof FILTER_DIMENSIONS)[number];
export type Filter = { dimension: FilterDimension; value: string };
export type PresetDays = 7 | 30 | 90 | 365;
export type RangeChoice =
    | { kind: "preset"; days: PresetDays }
    | { kind: "all" }
    | { kind: "custom"; from: string; to: string };
export type Scope = { range: RangeChoice; filters: Filter[] };
/** The first day a range may start and the last it may end: ISO days, UTC. */
export type ScopeBounds = { first: string; today: string };

export const PRESETS: readonly (PresetDays | "all")[] = [7, 30, 90, 365, "all"];
export const DEFAULT_SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };

export const DIMENSION_LABEL: Record<FilterDimension, MessageKey<"dashboard">> = {
    country: "dimensionCountry",
    region: "dimensionRegion",
    browser: "dimensionBrowser",
    os: "dimensionOs",
    device: "dimensionDevice",
    language: "dimensionLanguage",
    version: "dimensionVersion",
    channel: "dimensionChannel",
    source: "dimensionSource",
    campaign: "dimensionCampaign",
    medium: "dimensionMedium",
    content: "dimensionContent",
    term: "dimensionTerm",
    entry: "dimensionEntry",
    referrer: "dimensionReferrer",
};

const MAX_VALUE_LENGTH = 200;
const NOT_SET = "(not set)";
const LABELLED = new Set<FilterDimension>([
    "channel",
    "source",
    "campaign",
    "medium",
    "content",
    "term",
]);
const DAY_MS = 86_400_000;

export function boundsFor(
    project: { createdAt: string; historyFrom?: string },
    now: string,
): ScopeBounds {
    return { first: historyStart(project).slice(0, 10), today: now.slice(0, 10) };
}

function isDay(value: string | null): value is string {
    if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function byDimension(a: Filter, b: Filter): number {
    return FILTER_DIMENSIONS.indexOf(a.dimension) - FILTER_DIMENSIONS.indexOf(b.dimension);
}

function readRange(params: URLSearchParams, bounds: ScopeBounds): RangeChoice {
    const from = params.get("from");
    const to = params.get("to");
    if (isDay(from) && isDay(to) && from <= to && from >= bounds.first && to <= bounds.today) {
        return { kind: "custom", from, to };
    }
    const range = params.get("range");
    if (range === "all") return { kind: "all" };
    const days = Number(range);
    return days === 7 || days === 30 || days === 90 || days === 365
        ? { kind: "preset", days }
        : DEFAULT_SCOPE.range;
}

// Anything that cannot be used is dropped rather than refused, so a stale or
// hand-edited link still opens a page; the chips then show what was used.
function readFilters(params: URLSearchParams): Filter[] {
    const filters: Filter[] = [];
    for (const raw of params.getAll("filter")) {
        const colon = raw.indexOf(":");
        if (colon < 0) continue;
        const dimension = raw.slice(0, colon) as FilterDimension;
        const value = raw.slice(colon + 1);
        if (!FILTER_DIMENSIONS.includes(dimension)) continue;
        if (value.length === 0 || value.length > MAX_VALUE_LENGTH) continue;
        if (value === NOT_SET && !LABELLED.has(dimension)) continue;
        if (filters.some((filter) => filter.dimension === dimension)) continue;
        filters.push({ dimension, value });
    }
    // Region names repeat across countries, so a region alone means nothing.
    const country = filters.some((filter) => filter.dimension === "country");
    return filters.filter((filter) => country || filter.dimension !== "region").sort(byDimension);
}

export function readScope(url: URL, bounds: ScopeBounds): Scope {
    return { range: readRange(url.searchParams, bounds), filters: readFilters(url.searchParams) };
}

function rangeParams(range: RangeChoice, params: URLSearchParams, always: boolean) {
    if (range.kind === "custom") {
        params.append("from", range.from);
        params.append("to", range.to);
    } else if (range.kind === "all") {
        params.append("range", "all");
    } else if (always || range.days !== 30) {
        params.append("range", String(range.days));
    }
}

function filterParams(filters: Filter[], params: URLSearchParams) {
    for (const filter of [...filters].sort(byDimension))
        params.append("filter", `${filter.dimension}:${filter.value}`);
}

/** The scope as URL parameters: the range (left out when it is the default), then the filters in dimension order. */
export function scopeParams(scope: Scope): URLSearchParams {
    const params = new URLSearchParams();
    rangeParams(scope.range, params, false);
    filterParams(scope.filters, params);
    return params;
}

/** A link to `path` showing `scope`, with a page's own choices after it. */
/** A page's own parameters carried beside the scope: a record, or pairs when one repeats. */
export type ExtraParams = Record<string, string> | [string, string][];

export function withScope(path: string, scope: Scope, extra: ExtraParams = {}): string {
    const params = scopeParams(scope);
    for (const [name, value] of Array.isArray(extra) ? extra : Object.entries(extra))
        params.append(name, value);
    const query = params.toString();
    return query ? `${path}?${query}` : path;
}

/** The scope as the API reads it, with the range always named. */
export function apiQuery(scope: Scope): string {
    const params = new URLSearchParams();
    rangeParams(scope.range, params, true);
    filterParams(scope.filters, params);
    return params.toString();
}

export function addFilter(scope: Scope, filter: Filter): Scope {
    const others = scope.filters.filter((each) => each.dimension !== filter.dimension);
    return { ...scope, filters: [...others, filter].sort(byDimension) };
}

/** Without that filter; without the country, the region goes too. */
export function removeFilter(scope: Scope, dimension: FilterDimension): Scope {
    const gone = dimension === "country" ? ["country", "region"] : [dimension];
    return {
        ...scope,
        filters: scope.filters.filter((filter) => !gone.includes(filter.dimension)),
    };
}

function shiftDay(day: string, days: number): string {
    return new Date(new Date(`${day}T00:00:00.000Z`).getTime() + days * DAY_MS)
        .toISOString()
        .slice(0, 10);
}

export function rangeDays(scope: Scope, bounds: ScopeBounds): { from: string; to: string } {
    const { range } = scope;
    if (range.kind === "custom") return { from: range.from, to: range.to };
    if (range.kind === "all") return { from: bounds.first, to: bounds.today };
    return { from: shiftDay(bounds.today, -(range.days - 1)), to: bounds.today };
}

// A day as the language writes it, through Intl: "Aug 1, 2026", "1 août 2026".
function dayText(day: string, withYear: boolean, t: Translator<"dashboard">): string {
    return new Intl.DateTimeFormat(t.locale, {
        day: "numeric",
        month: "short",
        ...(withYear ? { year: "numeric" } : {}),
        timeZone: "UTC",
    }).format(new Date(`${day}T00:00:00Z`));
}

/** The preset's name on its button. */
export function presetLabel(preset: PresetDays | "all", t: Translator<"dashboard">): string {
    if (preset === "all") return t("allTime");
    return preset === 365 ? t("presetYear") : t("presetDays", { count: preset });
}

/** The range in words: "Last 30 days", "All time", "1 Aug – 31 Aug 2026". */
export function rangeTitle(scope: Scope, t: Translator<"dashboard">): string {
    const { range } = scope;
    if (range.kind === "all") return t("allTime");
    if (range.kind === "preset")
        return range.days === 365 ? t("lastYear") : t("lastDays", { count: range.days });
    if (range.from === range.to) return dayText(range.from, true, t);
    const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
    return t("dayRange", {
        from: dayText(range.from, !sameYear, t),
        to: dayText(range.to, true, t),
    });
}

/** The range as the end of a sentence: "No visitors match … in the last 30 days." */
export function rangePhrase(scope: Scope, t: Translator<"dashboard">): string {
    const { range } = scope;
    if (range.kind === "all") return t("soFar");
    if (range.kind === "preset")
        return range.days === 365 ? t("inLastYear") : t("inLastDays", { count: range.days });
    if (range.from === range.to) return t("onDay", { day: dayText(range.from, true, t) });
    const sameYear = range.from.slice(0, 4) === range.to.slice(0, 4);
    return t("betweenDays", {
        from: dayText(range.from, !sameYear, t),
        to: dayText(range.to, true, t),
    });
}

/** What each change is measured against, or null for all time, which has nothing before it. */
export function previousTitle(scope: Scope, t: Translator<"dashboard">): string | null {
    const { range } = scope;
    if (range.kind === "all") return null;
    if (range.kind === "preset")
        return range.days === 365 ? t("previousYear") : t("previousDays", { count: range.days });
    const days = Math.round((Date.parse(range.to) - Date.parse(range.from)) / DAY_MS) + 1;
    return days === 1 ? t("previousDay") : t("previousDays", { count: days });
}

/** A filter's value in words: country names rather than codes, device types capitalised. */
export function valueLabel(filter: Filter, t: Translator<"dashboard">): string {
    if (filter.dimension === "country") return countryName(filter.value, t.locale);
    if (filter.dimension === "language") return languageName(filter.value, t.locale);
    if (filter.dimension === "device")
        return filter.value.charAt(0).toUpperCase() + filter.value.slice(1);
    if (filter.dimension === "referrer") return filter.value.replace(/^www./, "");
    return filter.value;
}

/** A dimension's name, as a project's kind reads it: an app's entry is its first screen. */
export function dimensionLabel(
    dimension: FilterDimension,
    t: Translator<"dashboard">,
    kind?: string,
): string {
    return t(
        dimension === "entry" && kind === "app"
            ? "dimensionFirstScreen"
            : DIMENSION_LABEL[dimension],
    );
}

export function filterLabel(filter: Filter, t: Translator<"dashboard">, kind?: string): string {
    return t("filterLabel", {
        dimension: dimensionLabel(filter.dimension, t, kind),
        value: valueLabel(filter, t),
    });
}
