import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import {
    bucketStarts,
    isoDay,
    type Bucket,
    type Days,
    type Filter,
    type FilterDimension,
    type Scope,
} from "../analytics/scope.ts";
import {
    importedSpans,
    type ImportDimension,
    type ImportedSpan,
    type ImportSource,
} from "./spans.ts";

// The imported part of a report: the import's daily totals
// summed over the imported days a report covers. Imported totals come one
// dimension at a time, so they cannot be cut by another: under any filter a
// report adds none, and says it left them out.

export type ImportedPart = { spans: ImportedSpan[]; hidden: boolean };
export type Totals = {
    visitors: number;
    newVisitors: number;
    views: number;
    visits: number;
    bounces: number;
    seconds: number;
};
export type EventTotals = { count: number; visitors: number };

/** The imported days a report over `scope` adds, or none under a filter. */
export async function importedPart(projectId: string, scope: Scope): Promise<ImportedPart> {
    const spans = await importedSpans(projectId, scope);
    if (scope.filters.length > 0) return { spans: [], hidden: spans.length > 0 };
    return { spans, hidden: false };
}

/** The imported spans a figure over `days` adds: none under a filter. */
export async function spansFor(
    projectId: string,
    days: Days,
    filters: readonly Filter[],
): Promise<ImportedSpan[]> {
    return filters.length > 0 ? [] : importedSpans(projectId, days);
}

const IMPORTED_DIMENSION: Partial<Record<FilterDimension, ImportDimension>> = {
    country: "country",
    region: "region",
    browser: "browser",
    os: "os",
    device: "device",
    language: "language",
    channel: "channel",
    source: "source",
    campaign: "campaign",
    medium: "medium",
    content: "content",
    term: "term",
    entry: "entry",
    referrer: "referrer",
};

/** The imported dimension a report dimension reads, or null for one no source carries (version). */
export function importDimensionOf(dimension: FilterDimension): ImportDimension | null {
    return IMPORTED_DIMENSION[dimension] ?? null;
}

/** What a report's body says about imported days: which, from where, and whether a filter hid them. */
export function importEcho(part: ImportedPart): {
    imported: { source: ImportSource; from: string; to: string }[];
    importedHidden: boolean;
} {
    return {
        imported: part.spans.map((span) => ({
            source: span.source,
            from: isoDay(span.from),
            to: isoDay(span.to),
        })),
        importedHidden: part.hidden,
    };
}

function inSpans(spans: ImportedSpan[]): Prisma.Sql {
    return Prisma.join(
        spans.map(
            (span) =>
                Prisma.sql`("importId" = ${span.importId} AND "day" >= ${span.from} AND "day" <= ${span.to})`,
        ),
        " OR ",
    );
}

const TRUNC: Record<Bucket, Prisma.Sql> = {
    day: Prisma.sql`to_char("day", 'YYYY-MM-DD')`,
    week: Prisma.sql`to_char(date_trunc('week', "day"), 'YYYY-MM-DD')`,
    month: Prisma.sql`to_char("day", 'YYYY-MM')`,
};

type TotalsRow = {
    label?: string;
    value: string;
    visitors: bigint;
    newVisitors: bigint;
    views: bigint;
    visits: bigint;
    bounces: bigint;
    seconds: bigint;
};

const totalsOf = (row: TotalsRow): Totals => ({
    visitors: Number(row.visitors),
    newVisitors: Number(row.newVisitors),
    views: Number(row.views),
    visits: Number(row.visits),
    bounces: Number(row.bounces),
    seconds: Number(row.seconds),
});

const SUMS = Prisma.sql`SUM("visitors") AS "visitors", COALESCE(SUM("newVisitors"), 0) AS "newVisitors", COALESCE(SUM("views"), 0) AS "views",
  COALESCE(SUM("visits"), 0) AS "visits", COALESCE(SUM("bounces"), 0) AS "bounces", COALESCE(SUM("seconds"), 0) AS "seconds"`;

function onlyValues(values: string[] | undefined): Prisma.Sql {
    if (values === undefined) return Prisma.empty;
    return values.length === 0
        ? Prisma.sql`AND FALSE`
        : Prisma.sql`AND "value" IN (${Prisma.join(values)})`;
}

/** Each value's totals over the spans' days. */
export async function importedByValue(
    projectId: string,
    spans: ImportedSpan[],
    dimension: ImportDimension,
    values?: string[],
): Promise<Map<string, Totals>> {
    const result = new Map<string, Totals>();
    if (spans.length === 0) return result;
    const rows = await prisma.$queryRaw<TotalsRow[]>`
    SELECT "value", ${SUMS}
    FROM "ImportedDay"
    WHERE "projectId" = ${projectId} AND "dimension" = ${dimension} AND (${inSpans(spans)}) ${onlyValues(values)}
    GROUP BY "value"
  `;
    for (const row of rows) result.set(row.value, totalsOf(row));
    return result;
}

/** Each bucket's totals per value, the bucket labelled as the report labels it. */
export async function importedByBucket(
    projectId: string,
    spans: ImportedSpan[],
    bucket: Bucket,
    dimension: ImportDimension = "total",
    values?: string[],
): Promise<Map<string, Map<string, Totals>>> {
    const result = new Map<string, Map<string, Totals>>();
    if (spans.length === 0) return result;
    const rows = await prisma.$queryRaw<TotalsRow[]>`
    SELECT ${TRUNC[bucket]} AS "label", "value", ${SUMS}
    FROM "ImportedDay"
    WHERE "projectId" = ${projectId} AND "dimension" = ${dimension} AND (${inSpans(spans)}) ${onlyValues(values)}
    GROUP BY 1, 2
  `;
    for (const row of rows) {
        const label = row.label as string;
        if (!result.has(label)) result.set(label, new Map());
        result.get(label)!.set(row.value, totalsOf(row));
    }
    return result;
}

type EventRowSql = { label?: string; name: string; count: bigint; visitors: bigint };

function onlyNames(names: string[] | undefined): Prisma.Sql {
    if (names === undefined) return Prisma.empty;
    return names.length === 0
        ? Prisma.sql`AND FALSE`
        : Prisma.sql`AND "name" IN (${Prisma.join(names)})`;
}

/** Each event's count and summed daily visitors over the spans' days. */
export async function importedEvents(
    projectId: string,
    spans: ImportedSpan[],
    names?: string[],
): Promise<Map<string, EventTotals>> {
    const result = new Map<string, EventTotals>();
    if (spans.length === 0) return result;
    const rows = await prisma.$queryRaw<EventRowSql[]>`
    SELECT "name", SUM("count") AS "count", COALESCE(SUM("visitors"), 0) AS "visitors"
    FROM "ImportedEvent"
    WHERE "projectId" = ${projectId} AND (${inSpans(spans)}) ${onlyNames(names)}
    GROUP BY "name"
  `;
    for (const row of rows)
        result.set(row.name, { count: Number(row.count), visitors: Number(row.visitors) });
    return result;
}

/** Each bucket's event totals by name. */
export async function importedEventsByBucket(
    projectId: string,
    spans: ImportedSpan[],
    bucket: Bucket,
    names?: string[],
): Promise<Map<string, Map<string, EventTotals>>> {
    const result = new Map<string, Map<string, EventTotals>>();
    if (spans.length === 0) return result;
    const rows = await prisma.$queryRaw<EventRowSql[]>`
    SELECT ${TRUNC[bucket]} AS "label", "name", SUM("count") AS "count", COALESCE(SUM("visitors"), 0) AS "visitors"
    FROM "ImportedEvent"
    WHERE "projectId" = ${projectId} AND (${inSpans(spans)}) ${onlyNames(names)}
    GROUP BY 1, 2
  `;
    for (const row of rows) {
        const label = row.label as string;
        if (!result.has(label)) result.set(label, new Map());
        result
            .get(label)!
            .set(row.name, { count: Number(row.count), visitors: Number(row.visitors) });
    }
    return result;
}

/**
 * A report's own rows and the imported amounts per key, added, ordered by
 * amount (then key in byte order, as the reports break ties) and cut to
 * `limit`; with the count of keys only imports had, and the imported total.
 */
export function mergeRanked(
    own: { key: string; amount: number }[],
    imported: Map<string, number>,
    limit: number,
): { rows: { key: string; amount: number }[]; importedOnly: number; importedTotal: number } {
    const merged = new Map(own.map((row) => [row.key, row.amount]));
    let importedOnly = 0;
    let importedTotal = 0;
    for (const [key, amount] of imported) {
        importedTotal += amount;
        if (!merged.has(key)) importedOnly += 1;
        merged.set(key, (merged.get(key) ?? 0) + amount);
    }
    const rows = [...merged]
        .map(([key, amount]) => ({ key, amount }))
        .sort((a, b) => b.amount - a.amount || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
        .slice(0, limit);
    return { rows, importedOnly, importedTotal };
}

/**
 * What a series point says about imported days: their source when the bucket
 * has any, and, when only part of the bucket's days in the range are
 * imported, what share of them is, so a chart shades only
 * that part.
 */
export function importedMark(
    spans: ImportedSpan[],
    start: Date,
    bucket: Bucket,
    days: Days,
): { imported?: ImportSource; importedShare?: number } {
    const [next] = bucketStarts(
        { from: start, to: new Date(start.getTime() + 40 * 86_400_000) },
        bucket,
    ).slice(1);
    const end = Math.min((next ?? start).getTime() - 86_400_000, days.to.getTime());
    const from = Math.max(start.getTime(), days.from.getTime());
    if (end < from) return {};
    const total = Math.round((end - from) / 86_400_000) + 1;
    let covered = 0;
    for (const span of spans) {
        const a = Math.max(from, span.from.getTime());
        const b = Math.min(end, span.to.getTime());
        if (b >= a) covered += Math.round((b - a) / 86_400_000) + 1;
    }
    if (covered === 0) return {};
    const source = spans.find(
        (span) => span.from.getTime() <= end && span.to.getTime() >= from,
    )!.source;
    return covered < total
        ? { imported: source, importedShare: covered / total }
        : { imported: source };
}
