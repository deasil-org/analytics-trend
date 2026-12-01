import { notSignal } from "../visits/signal.ts";
import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import {
    importedEvents,
    importedEventsByBucket,
    importedMark,
    mergeRanked,
    spansFor,
} from "../imports/read.ts";
import { BREAKDOWN_LIMIT, type Series, type SeriesPoint } from "./breakdown.ts";
import {
    bucketLabel,
    bucketOf,
    bucketStarts,
    coverageStart,
    eventCoverage,
    filterWhere,
    isPartial,
    type Bucket,
    type Days,
    type Filter,
    type Scope,
} from "./scope.ts";

// Event counts for a scope. Without a filter they come from the
// daily rollup, which is kept for all history. A filter is a visitor
// dimension, which only UserDay knows, and only raw events can be matched to
// a visitor's day — and raw events are deleted after 90 days, so under a
// filter the counts cover those days and say from when.

export type EventCounts = {
    rows: { name: string; count: number; previous: number | null }[];
    rest: { rows: number; count: number };
    total: number;
    // The first five names, summed per bucket.
    series: Series;
    // The first day counted, when it is later than the range's first day.
    eventsFrom: string | null;
};

const DAY_MS = 86_400_000;
const SERIES_LINES = 5;
const TRUNC: Record<Bucket, Prisma.Sql> = {
    day: Prisma.raw("'day'"),
    week: Prisma.raw("'week'"),
    month: Prisma.raw("'month'"),
};

// Where the counts come from: the rows of one range, and how to read a name,
// a day and a count from them.
type Source = {
    rows: (days: Days) => Prisma.Sql;
    name: Prisma.Sql;
    day: Prisma.Sql;
    count: Prisma.Sql;
};

function rollup(projectId: string): Source {
    return {
        rows: (days) => Prisma.sql`
      FROM "DailyEventCount" d
      WHERE d."projectId" = ${projectId} AND d."day" >= ${days.from} AND d."day" <= ${days.to}`,
        name: Prisma.raw(`d."name"`),
        day: Prisma.raw(`d."day"`),
        count: Prisma.raw(`SUM(d."count")`),
    };
}

/**
 * Raw events over `days`, each meeting the visitor-day it was sent on through
 * UserDay's primary key, with the filters applied to that day. A FROM and
 * WHERE clause for a caller to select from, aliasing Event `e` and UserDay `u`.
 */
export function rawEventsFrom(projectId: string, filters: Filter[], days: Days): Prisma.Sql {
    return Prisma.sql`
    FROM "Event" e
    JOIN "UserDay" u ON u."projectId" = e."projectId" AND u."anonymousId" = e."anonymousId"
      AND u."day" = date_trunc('day', e."ts")
    WHERE e."projectId" = ${projectId} AND e."ts" >= ${days.from} AND e."ts" < ${new Date(days.to.getTime() + DAY_MS)}
      AND ${filterWhere(filters, "u")} AND ${notSignal("e")}`;
}

function raw(projectId: string, scope: Scope): Source {
    return {
        rows: (days) => rawEventsFrom(projectId, scope.filters, days),
        name: Prisma.raw(`e."name"`),
        day: Prisma.raw(`date_trunc('day', e."ts")`),
        count: Prisma.raw(`COUNT(*)`),
    };
}

export async function getEventCounts(
    projectId: string,
    scope: Scope,
    now: Date,
    limit = BREAKDOWN_LIMIT,
): Promise<EventCounts> {
    const filtered = scope.filters.length > 0;
    const source = filtered ? raw(projectId, scope) : rollup(projectId);
    const bucket = bucketOf(scope);

    const window = coverageStart(now);
    const { covered, eventsFrom } = eventCoverage(scope, now);
    if (!covered) {
        return {
            rows: [],
            rest: { rows: 0, count: 0 },
            total: 0,
            series: { bucket, lines: [] },
            eventsFrom,
        };
    }
    // A previous period reaching past the window would read as a collapse.
    const previousDays =
        scope.previous && (!filtered || scope.previous.from >= window) ? scope.previous : null;

    // Imported event totals; with any, the limit applies
    // after adding.
    const spans = await spansFor(projectId, scope, scope.filters);
    const imported = await importedEvents(projectId, spans);
    const ownLimit = imported.size > 0 ? Prisma.empty : Prisma.sql`LIMIT ${limit}`;

    const [rows, totals] = await Promise.all([
        prisma.$queryRaw<{ name: string; count: bigint | number }[]>(Prisma.sql`
      SELECT ${source.name} COLLATE "C" AS name, ${source.count} AS count
      ${source.rows(covered)}
      GROUP BY 1
      ORDER BY count DESC, name ASC
      ${ownLimit}
    `),
        prisma.$queryRaw<{ names: bigint; count: bigint | number | null }[]>(Prisma.sql`
      SELECT COUNT(DISTINCT ${source.name}) AS names, ${source.count} AS count
      ${source.rows(covered)}
    `),
    ]);
    const merged = mergeRanked(
        rows.map((row) => ({ key: row.name, amount: Number(row.count) })),
        new Map([...imported].map(([name, totals]) => [name, totals.count])),
        limit,
    );
    const sent = merged.rows.map((row) => ({ name: row.key, count: row.amount }));
    const names = sent.map((row) => row.name);

    const previous = new Map<string, number>();
    if (previousDays && names.length > 0) {
        const before = await prisma.$queryRaw<
            { name: string; count: bigint | number }[]
        >(Prisma.sql`
      SELECT ${source.name} AS name, ${source.count} AS count
      ${source.rows(previousDays)} AND ${source.name} IN (${Prisma.join(names)})
      GROUP BY 1
    `);
        for (const row of before) previous.set(row.name, Number(row.count));
        const earlier = await importedEvents(
            projectId,
            await spansFor(projectId, previousDays, scope.filters),
            names,
        );
        for (const [name, totals] of earlier)
            previous.set(name, (previous.get(name) ?? 0) + totals.count);
    }

    const lines = names.slice(0, SERIES_LINES);
    const points = new Map<string, number>();
    if (lines.length > 0) {
        const buckets = await prisma.$queryRaw<
            { name: string; bucket: Date; count: bigint | number }[]
        >(Prisma.sql`
      SELECT ${source.name} AS name, date_trunc(${TRUNC[bucket]}, ${source.day}) AS bucket, ${source.count} AS count
      ${source.rows(covered)} AND ${source.name} IN (${Prisma.join(lines)})
      GROUP BY 1, 2
    `);
        for (const row of buckets)
            points.set(`${row.name}\u0000${bucketLabel(row.bucket, bucket)}`, Number(row.count));
        for (const [label, values] of await importedEventsByBucket(
            projectId,
            spans,
            bucket,
            lines,
        )) {
            for (const [name, totals] of values)
                points.set(
                    `${name}\u0000${label}`,
                    (points.get(`${name}\u0000${label}`) ?? 0) + totals.count,
                );
        }
    }
    const starts = bucketStarts(covered, bucket);

    const total = Number(totals[0]?.count ?? 0) + merged.importedTotal;
    return {
        rows: sent.map((row) => ({
            ...row,
            previous: previousDays ? (previous.get(row.name) ?? 0) : null,
        })),
        rest: {
            rows: Math.max(0, Number(totals[0]?.names ?? 0n) + merged.importedOnly - sent.length),
            count: Math.max(0, total - sent.reduce((sum, row) => sum + row.count, 0)),
        },
        total,
        series: {
            bucket,
            lines: lines.map((name) => ({
                value: name,
                points: starts.map((start) => {
                    const label = bucketLabel(start, bucket);
                    const point: SeriesPoint = {
                        label,
                        value: points.get(`${name}\u0000${label}`) ?? 0,
                        ...(spans.length > 0 ? importedMark(spans, start, bucket, covered) : {}),
                    };
                    return isPartial(start, bucket, covered, scope.today)
                        ? { ...point, partial: true }
                        : point;
                }),
            })),
        },
        eventsFrom,
    };
}
