import { Prisma } from "@prisma/client";
import { REGIONS } from "../collect/regions.ts";
import { prisma } from "../db.ts";
import {
    importDimensionOf,
    importedByBucket,
    importedByValue,
    importedMark,
    spansFor,
    type Totals,
} from "../imports/read.ts";
import type { ImportSource } from "../imports/spans.ts";
import {
    bucketLabel,
    bucketOf,
    bucketStarts,
    columnOf,
    isLabelled,
    isPartial,
    labelledColumn,
    visitorWhere,
    type Bucket,
    type FilterDimension,
    type Scope,
} from "./scope.ts";

// Every report page's numbers, from UserDay alone: it is never
// pruned and carries every visitor dimension, so a breakdown is exact over any
// range and under any mix of filters.

// imported: the source of the bucket's imported days, when it has any.
// importedShare: the share of the bucket's days that are imported, when only part are.
export type SeriesPoint = {
    label: string;
    value: number;
    partial?: true;
    imported?: ImportSource;
    importedShare?: number;
};
export type Series = { bucket: Bucket; lines: { value: string; points: SeriesPoint[] }[] };
export type BreakdownRow = {
    value: string;
    visitors: number;
    // Of those, the ones whose first day was in the range.
    newVisitors: number;
    previous: number | null;
    // A referring site's name, when it is more than its address.
    name?: string;
};
export type BreakdownRows = {
    rows: BreakdownRow[];
    rest: { rows: number; visitors: number };
    // Distinct visitors in the scope with this dimension known, which is what a
    // row's share is of, and those without it.
    recorded: number;
    unrecorded: number;
};

export const BREAKDOWN_LIMIT = 500;
const SERIES_LINES = 5;

// date_trunc's unit, from a fixed map rather than a parameter, so the grouped
// expression is the same text in SELECT and GROUP BY.
const TRUNC: Record<Bucket, Prisma.Sql> = {
    day: Prisma.raw("'day'"),
    week: Prisma.raw("'week'"),
    month: Prisma.raw("'month'"),
};

// Channel, source and campaign label an empty value "(not set)", which is a
// row of its own. The other dimensions leave unknown values out of the rows
// and count them as unrecorded instead.
function knownOnly(dimension: FilterDimension): Prisma.Sql {
    return isLabelled(dimension)
        ? Prisma.empty
        : Prisma.sql`AND ${columnOf(dimension, "u")} IS NOT NULL`;
}

export async function getBreakdownRows(
    projectId: string,
    scope: Scope,
    dimension: FilterDimension,
    limit = BREAKDOWN_LIMIT,
): Promise<BreakdownRows> {
    const value = labelledColumn(dimension, "u");
    const where = visitorWhere(projectId, scope.filters, scope, "u");
    const known = knownOnly(dimension);
    const recordedWhen = isLabelled(dimension)
        ? Prisma.sql`TRUE`
        : Prisma.sql`${columnOf(dimension, "u")} IS NOT NULL`;
    // Imported days' visitors per value. With any, the own
    // rows are read whole and the limit applies after adding, so an imported
    // value ranks where its total puts it.
    const importedAs = importDimensionOf(dimension);
    const spans = importedAs ? await spansFor(projectId, scope, scope.filters) : [];
    const imported = importedAs
        ? await importedByValue(projectId, spans, importedAs)
        : new Map<string, Totals>();
    const ownLimit = imported.size > 0 ? Prisma.empty : Prisma.sql`LIMIT ${limit}`;

    // Ties are broken in byte order (COLLATE "C"), as the Sources report does,
    // so the order does not depend on the database's locale.
    const [rows, totals, counts] = await Promise.all([
        prisma.$queryRaw<{ value: string; visitors: bigint; new_visitors: bigint }[]>(Prisma.sql`
      SELECT (${value}) COLLATE "C" AS value, COUNT(DISTINCT u."anonymousId") AS visitors,
             COUNT(DISTINCT u."anonymousId") FILTER (WHERE u."firstSeen") AS new_visitors
      FROM "UserDay" u
      WHERE ${where} ${known}
      GROUP BY 1
      ORDER BY visitors DESC, value ASC
      ${ownLimit}
    `),
        prisma.$queryRaw<{ value_rows: bigint; visitors: bigint | null }[]>(Prisma.sql`
      SELECT COUNT(*) AS value_rows, SUM(visitors) AS visitors
      FROM (
        SELECT (${value}) AS value, COUNT(DISTINCT u."anonymousId") AS visitors
        FROM "UserDay" u
        WHERE ${where} ${known}
        GROUP BY 1
      ) per_value
    `),
        prisma.$queryRaw<{ recorded: bigint; total: bigint }[]>(Prisma.sql`
      SELECT COUNT(DISTINCT u."anonymousId") FILTER (WHERE ${recordedWhen}) AS recorded,
             COUNT(DISTINCT u."anonymousId") AS total
      FROM "UserDay" u
      WHERE ${where}
    `),
    ]);

    let sent = rows.map((row) => ({
        value: row.value,
        visitors: Number(row.visitors),
        newVisitors: Number(row.new_visitors),
    }));
    let importedVisitors = 0;
    let importedOnly = 0;
    if (imported.size > 0) {
        const merged = new Map(sent.map((row) => [row.value, { ...row }]));
        for (const [value, totals] of imported) {
            importedVisitors += totals.visitors;
            // An import's fold row is the rest of a busy day, never a value of its
            // own: it counts in the rest, as the rows below the limit do.
            if (value === "(other)") continue;
            const row = merged.get(value);
            if (row) {
                row.visitors += totals.visitors;
                row.newVisitors += totals.newVisitors;
            } else {
                importedOnly += 1;
                merged.set(value, {
                    value,
                    visitors: totals.visitors,
                    newVisitors: totals.newVisitors,
                });
            }
        }
        sent = [...merged.values()]
            .sort(
                (a, b) =>
                    b.visitors - a.visitors || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0),
            )
            .slice(0, limit);
    }
    const previous = new Map<string, number>();
    if (scope.previous && sent.length > 0) {
        const before = await prisma.$queryRaw<{ value: string; visitors: bigint }[]>(Prisma.sql`
      SELECT (${value}) AS value, COUNT(DISTINCT u."anonymousId") AS visitors
      FROM "UserDay" u
      WHERE ${visitorWhere(projectId, scope.filters, scope.previous, "u")} ${known}
        AND (${value}) IN (${Prisma.join(sent.map((row) => row.value))})
      GROUP BY 1
    `);
        for (const row of before) previous.set(row.value, Number(row.visitors));
        if (importedAs) {
            const earlierSpans = await spansFor(projectId, scope.previous, scope.filters);
            const earlier = await importedByValue(
                projectId,
                earlierSpans,
                importedAs,
                sent.map((row) => row.value),
            );
            for (const [value, totals] of earlier)
                previous.set(value, (previous.get(value) ?? 0) + totals.visitors);
        }
    }

    const names =
        dimension === "referrer"
            ? await referrerNames(
                  where,
                  sent.map((row) => row.value),
              )
            : new Map<string, string>();

    const totalRows = Number(totals[0]?.value_rows ?? 0n) + importedOnly;
    const totalVisitors = Number(totals[0]?.visitors ?? 0n) + importedVisitors;
    const recorded = Number(counts[0]?.recorded ?? 0n) + importedVisitors;
    return {
        rows: sent.map((row) => {
            const name = names.get(row.value);
            return {
                ...row,
                previous: scope.previous ? (previous.get(row.value) ?? 0) : null,
                ...(name ? { name } : {}),
            };
        }),
        rest: {
            rows: Math.max(0, totalRows - sent.length),
            visitors: Math.max(0, totalVisitors - sent.reduce((sum, row) => sum + row.visitors, 0)),
        },
        recorded,
        unrecorded: Number(counts[0]?.total ?? 0n) + importedVisitors - recorded,
    };
}

const bare = (host: string) => host.toLowerCase().replace(/^www./, "");

// The source most often stored with each referring address in the scope:
// Reddit for www.reddit.com. Left out when the source is the address itself,
// as it is for a site the hostname dataset does not know.
async function referrerNames(where: Prisma.Sql, referrers: string[]): Promise<Map<string, string>> {
    if (referrers.length === 0) return new Map();
    const rows = await prisma.$queryRaw<{ referrer: string; source: string }[]>(Prisma.sql`
    SELECT DISTINCT ON (referrer) referrer, source
    FROM (
      SELECT u."referrer" AS referrer, u."source" AS source, COUNT(DISTINCT u."anonymousId") AS visitors
      FROM "UserDay" u
      WHERE ${where} AND u."referrer" IN (${Prisma.join(referrers)}) AND u."source" IS NOT NULL
      GROUP BY 1, 2
    ) named
    ORDER BY referrer, visitors DESC, source COLLATE "C"
  `);
    return new Map(
        rows
            .filter((row) => bare(row.source) !== bare(row.referrer))
            .map((row) => [row.referrer, row.source]),
    );
}

/**
 * Distinct visitors per bucket: one line for the whole scope, or one per value
 * of `split`, in the order given. Every bucket of the range is present, zeros
 * included, and a week or month the range cuts is marked partial.
 */
export async function getVisitorSeries(
    projectId: string,
    scope: Scope,
    split?: { dimension: FilterDimension; values: string[] },
): Promise<Series> {
    const bucket = bucketOf(scope);
    if (split && split.values.length === 0) return { bucket, lines: [] };

    const value = split ? labelledColumn(split.dimension, "u") : Prisma.sql`''`;
    const only = split
        ? Prisma.sql`AND (${value}) IN (${Prisma.join(split.values)})`
        : Prisma.empty;
    const rows = await prisma.$queryRaw<
        { value: string; bucket: Date; visitors: bigint }[]
    >(Prisma.sql`
    SELECT (${value}) AS value, date_trunc(${TRUNC[bucket]}, u."day") AS bucket,
           COUNT(DISTINCT u."anonymousId") AS visitors
    FROM "UserDay" u
    WHERE ${visitorWhere(projectId, scope.filters, scope, "u")} ${only}
    GROUP BY 1, 2
  `);

    const key = (line: string, label: string) => `${line}\u0000${label}`;
    const counts = new Map(
        rows.map((row) => [key(row.value, bucketLabel(row.bucket, bucket)), Number(row.visitors)]),
    );
    const starts = bucketStarts(scope, bucket);

    // Imported days add their visitors per bucket, and mark the bucket.
    const importedAs = split ? importDimensionOf(split.dimension) : "total";
    const spans = importedAs ? await spansFor(projectId, scope, scope.filters) : [];
    if (importedAs && spans.length > 0) {
        const byBucket = await importedByBucket(
            projectId,
            spans,
            bucket,
            importedAs,
            split?.values,
        );
        for (const [label, values] of byBucket) {
            for (const [value, totals] of values)
                counts.set(
                    key(value, label),
                    (counts.get(key(value, label)) ?? 0) + totals.visitors,
                );
        }
    }

    return {
        bucket,
        lines: (split?.values ?? [""]).map((line) => ({
            value: line,
            points: starts.map((start) => {
                const label = bucketLabel(start, bucket);
                const point: SeriesPoint = {
                    label,
                    value: counts.get(key(line, label)) ?? 0,
                    ...(spans.length > 0 ? importedMark(spans, start, bucket, scope) : {}),
                };
                return isPartial(start, bucket, scope, scope.today)
                    ? { ...point, partial: true }
                    : point;
            }),
        })),
    };
}

/** A report page's breakdown: its rows, and the first five rows over time. */
export async function getBreakdown(
    projectId: string,
    scope: Scope,
    dimension: FilterDimension,
): Promise<BreakdownRows & { series: Series; regionsListed?: boolean }> {
    const rows = await getBreakdownRows(projectId, scope, dimension);
    const series = await getVisitorSeries(projectId, scope, {
        dimension,
        values: rows.rows.slice(0, SERIES_LINES).map((row) => row.value),
    });
    if (dimension !== "region") return { ...rows, series };

    // Regions are kept for the countries collect/regions.ts lists, and only
    // for those, so a page can say why another country has none.
    const country = scope.filters.find((filter) => filter.dimension === "country")?.value;
    return {
        ...rows,
        series,
        regionsListed: country !== undefined && Object.hasOwn(REGIONS, country),
    };
}
