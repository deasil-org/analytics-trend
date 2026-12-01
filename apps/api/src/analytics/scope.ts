import { Prisma } from "@prisma/client";
import type { Refused } from "../i18n/locale.ts";

// The scope every report is asked for: a range of UTC days and up to one
// filter per visitor dimension. Read here and only here, so
// every route agrees on what "the last 30 days, Canada, Chrome" means.

const DAY_MS = 86_400_000;

export const FILTER_DIMENSIONS = [
    "country",
    "region",
    "browser",
    "os",
    "device",
    "language",
    // The app's version on the user-day, as sent.
    "version",
    "channel",
    "source",
    "campaign",
    // The tagged link's other tags.
    "medium",
    "content",
    "term",
    "entry",
    "referrer",
] as const;
export type FilterDimension = (typeof FILTER_DIMENSIONS)[number];
export type Filter = { dimension: FilterDimension; value: string };

/** UTC midnights, both days included. */
export type Days = { from: Date; to: Date };
// `today` is the UTC day the scope was read on: its bucket is still arriving.
export type Scope = Days & { previous: Days | null; filters: Filter[]; all: boolean; today: Date };
export type ScopeQuery = { range?: string; from?: string; to?: string; filter?: string | string[] };
export type ScopeEcho = {
    from: string;
    to: string;
    previous: { from: string; to: string } | null;
    filters: Filter[];
};

const PRESETS = new Set(["7", "30", "90", "365"]);
const DEFAULT_DAYS = 30;
const MAX_VALUE_LENGTH = 200;

// The dimensions the Sources report labels: an empty value and the rollup's
// fold row both read "(not set)" there, so a filter on it matches both.
const LABELLED = new Set<FilterDimension>([
    "channel",
    "source",
    "campaign",
    "medium",
    "content",
    "term",
]);
const NOT_SET = "(not set)";

export function utcDay(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function isoDay(date: Date): string {
    return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
    return new Date(date.getTime() + days * DAY_MS);
}

function lengthOf(days: Days): number {
    return Math.round((days.to.getTime() - days.from.getTime()) / DAY_MS) + 1;
}

function previousOf(days: Days): Days {
    return { from: addDays(days.from, -lengthOf(days)), to: addDays(days.from, -1) };
}

function parseDay(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) || isoDay(parsed) !== value ? null : parsed;
}

export function parseFilters(
    raw: string | string[] | undefined,
): { ok: true; filters: Filter[] } | ({ ok: false } & Refused) {
    const values = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
    const filters: Filter[] = [];
    for (const each of values) {
        const colon = each.indexOf(":");
        const dimension = colon < 0 ? each : each.slice(0, colon);
        const value = colon < 0 ? "" : each.slice(colon + 1);
        if (!(FILTER_DIMENSIONS as readonly string[]).includes(dimension)) {
            return {
                ok: false,
                error: "filterShape",
                params: { dimensions: FILTER_DIMENSIONS.join(", ") },
            };
        }
        if (value.length === 0 || value.length > MAX_VALUE_LENGTH) {
            return { ok: false, error: "filterValueLength", params: { max: MAX_VALUE_LENGTH } };
        }
        if (value === NOT_SET && !LABELLED.has(dimension as FilterDimension)) {
            return { ok: false, error: "filterNotSet" };
        }
        if (filters.some((filter) => filter.dimension === dimension)) {
            return { ok: false, error: "filterOnce" };
        }
        filters.push({ dimension: dimension as FilterDimension, value });
    }
    // Region names repeat across countries, so a region alone is ambiguous.
    if (
        filters.some((filter) => filter.dimension === "region") &&
        !filters.some((filter) => filter.dimension === "country")
    ) {
        return { ok: false, error: "filterRegion" };
    }
    return { ok: true, filters };
}

export function parseScope(
    query: ScopeQuery,
    project: { createdAt: Date; historyFrom?: Date | null },
    now: Date,
): { ok: true; scope: Scope } | ({ ok: false } & Refused) {
    const filters = parseFilters(query.filter);
    if (!filters.ok) return filters;

    const today = utcDay(now);
    // The project's history starts when it was created, or at its first
    // imported day when that is earlier.
    const start =
        project.historyFrom && project.historyFrom < project.createdAt
            ? project.historyFrom
            : project.createdAt;
    const created = utcDay(start);

    if (query.from !== undefined || query.to !== undefined) {
        if (query.from === undefined || query.to === undefined) {
            return { ok: false, error: "fromToTogether" };
        }
        const from = parseDay(query.from);
        if (!from) return { ok: false, error: "fromDate" };
        const to = parseDay(query.to);
        if (!to) return { ok: false, error: "toDate" };
        if (from > to) return { ok: false, error: "fromAfterTo" };
        if (from < created) return { ok: false, error: "fromBeforeCreated" };
        if (to > today) return { ok: false, error: "toAfterToday" };
        const days = { from, to };
        return {
            ok: true,
            scope: {
                ...days,
                previous: comparable(previousOf(days), created),
                filters: filters.filters,
                all: false,
                today,
            },
        };
    }

    const range = query.range ?? String(DEFAULT_DAYS);
    if (range === "all") {
        const from = created > today ? today : created;
        return {
            ok: true,
            scope: { from, to: today, previous: null, filters: filters.filters, all: true, today },
        };
    }
    if (!PRESETS.has(range)) return { ok: false, error: "rangeChoice" };
    // Presets keep their length rather than stopping at the creation day, so
    // their previous period compares like with like.
    const days = { from: addDays(today, -(Number(range) - 1)), to: today };
    return {
        ok: true,
        scope: {
            ...days,
            previous: comparable(previousOf(days), created),
            filters: filters.filters,
            all: false,
            today,
        },
    };
}

// A previous period that ended before the project existed has nothing in it
// to compare with, and every row would read as new. One that only starts
// before it keeps the visitors it has.
function comparable(previous: Days, created: Date): Days | null {
    return previous.to < created ? null : previous;
}

export function echoScope(scope: Scope): ScopeEcho {
    return {
        from: isoDay(scope.from),
        to: isoDay(scope.to),
        previous: scope.previous
            ? { from: isoDay(scope.previous.from), to: isoDay(scope.previous.to) }
            : null,
        filters: scope.filters,
    };
}

// Raw events are deleted after 90 days (rollup.ts), so the last 90 days,
// today included, are the ones an event count under a filter can cover.
export const RAW_WINDOW_DAYS = 90;

export function coverageStart(now: Date): Date {
    return addDays(utcDay(now), -(RAW_WINDOW_DAYS - 1));
}

/**
 * The days an event figure can cover. Without a filter, the whole range: the
 * rollups keep every day. Under a filter, only the raw-event window, so the
 * range is cut there and `eventsFrom` says from when — or there is nothing
 * to count at all when the range ends before the window starts.
 */
export function eventCoverage(
    scope: Scope,
    now: Date,
): { covered: Days | null; eventsFrom: string | null } {
    if (scope.filters.length === 0)
        return { covered: { from: scope.from, to: scope.to }, eventsFrom: null };
    const window = coverageStart(now);
    if (scope.from >= window)
        return { covered: { from: scope.from, to: scope.to }, eventsFrom: null };
    return {
        covered: window <= scope.to ? { from: window, to: scope.to } : null,
        eventsFrom: isoDay(window),
    };
}

export type Bucket = "day" | "week" | "month";

// The chart kit's rule (apps/web/app/charts/states.ts bucketFor), applied
// here because a visitor series must be counted per bucket, not summed.
export function bucketOf(days: Days): Bucket {
    const length = lengthOf(days);
    if (length > 365) return "month";
    if (length > 90) return "week";
    return "day";
}

function startOf(date: Date, bucket: Bucket): Date {
    if (bucket === "week") return addDays(date, -((date.getUTCDay() + 6) % 7));
    if (bucket === "month") return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
    return date;
}

function nextOf(start: Date, bucket: Bucket): Date {
    if (bucket === "week") return addDays(start, 7);
    if (bucket === "month")
        return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    return addDays(start, 1);
}

export function bucketStarts(days: Days, bucket: Bucket): Date[] {
    const starts: Date[] = [];
    for (let start = startOf(days.from, bucket); start <= days.to; start = nextOf(start, bucket))
        starts.push(start);
    return starts;
}

/**
 * A week or month the range cuts, or the bucket holding today, which is still
 * arriving: either would otherwise read as a drop.
 */
export function isPartial(start: Date, bucket: Bucket, days: Days, today?: Date): boolean {
    const end = addDays(nextOf(start, bucket), -1);
    return (
        start < days.from ||
        end > days.to ||
        (today !== undefined && start <= today && today <= end)
    );
}

export function bucketLabel(start: Date, bucket: Bucket): string {
    return bucket === "month" ? isoDay(start).slice(0, 7) : isoDay(start);
}

// Column names come from this map, never from input.
const COLUMN: Record<FilterDimension, string> = {
    country: "country",
    region: "region",
    browser: "browser",
    os: "os",
    device: "device",
    language: "language",
    version: "appVersion",
    channel: "channel",
    source: "source",
    campaign: "campaign",
    medium: "medium",
    content: "content",
    term: "term",
    entry: "entryPath",
    referrer: "referrer",
};

export function columnOf(dimension: FilterDimension, alias: "u"): Prisma.Sql {
    return Prisma.raw(`"${alias}"."${COLUMN[dimension]}"`);
}

/** The column as reports show it: channel, source and the campaign tags read "(not set)" when empty. */
export function labelledColumn(dimension: FilterDimension, alias: "u"): Prisma.Sql {
    const column = columnOf(dimension, alias);
    return LABELLED.has(dimension)
        ? Prisma.sql`COALESCE(NULLIF(${column}, '(other)'), '(not set)')`
        : column;
}

export function isLabelled(dimension: FilterDimension): boolean {
    return LABELLED.has(dimension);
}

/** Every filter, ANDed, as a condition on UserDay rows under `alias`. */
export function filterWhere(filters: Filter[], alias: "u"): Prisma.Sql {
    if (filters.length === 0) return Prisma.sql`TRUE`;
    return Prisma.join(
        filters.map(({ dimension, value }) => {
            const column = columnOf(dimension, alias);
            return value === NOT_SET && LABELLED.has(dimension)
                ? Prisma.sql`(${column} IS NULL OR ${column} = ${"(other)"})`
                : Prisma.sql`${column} = ${value}`;
        }),
        " AND ",
    );
}

/** One project's visitor-days in `days` that match every filter. */
export function visitorWhere(
    projectId: string,
    filters: Filter[],
    days: Days,
    alias: "u",
): Prisma.Sql {
    const at = (column: string) => Prisma.raw(`"${alias}"."${column}"`);
    return Prisma.sql`${at("projectId")} = ${projectId} AND ${at("day")} >= ${days.from} AND ${at("day")} <= ${days.to} AND ${filterWhere(filters, alias)}`;
}
