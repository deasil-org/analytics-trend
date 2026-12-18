// Every analytics read in the product goes through the query modules in this
// directory (this file, live.ts, breakdown.ts and event-counts.ts), and no
// route writes analytics SQL of its own. That is deliberate: the whole storage
// decision behind this project rests on it. If Postgres is later replaced
// with a columnar store (ClickHouse, etc.) for analytics workloads, the
// migration is "reimplement these modules against these same signatures" —
// not "hunt down every place a route queried UserDay, DailyEventCount or
// Event directly." Keep it that way: add new analytics reads here, not in
// route handlers.

import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { importedByValue, spansFor } from "../imports/read.ts";
import { filterWhere, labelledColumn, visitorWhere, type Filter } from "./scope.ts";

function utcDayOf(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function isoDay(date: Date): string {
    return date.toISOString().slice(0, 10);
}

// The two numeric parameters below reach SQL directly — `limit` as a LIMIT
// and `weeks` as a multiplier on an INTERVAL — and TypeScript's `number`
// admits fractions, zero, negatives and NaN. node-postgres binds a plain
// JS number as double precision, so `weeks = 1.5` silently becomes a
// 10.5-day boundary rather than an error, and zero or negative values
// silently return nothing. Reject them here instead: these functions are
// the interface every analytics read in the product goes through, so a
// route can pass a parsed query parameter straight in and get a clear
// error rather than a plausible-looking empty grid.
function requirePositiveInteger(name: string, value: number): void {
    if (!Number.isInteger(value) || value < 1) {
        throw new Error(`${name} must be a positive integer, received ${value}`);
    }
}

// COUNT(DISTINCT "anonymousId") in SQL rather than findMany + distinct +
// .length. The alternative pulls one row per distinct active user back to
// Node just to read the array length; for monthly actives that is every
// user active in the last 30 days, and getActiveUsers below fires three of
// these concurrently, so a project with 100k monthly users would move 100k
// identifiers over the wire per dashboard load instead of one integer per
// window. The bind bounds (gte/lte) are inclusive of both day endpoints,
// matching the semantics of the three windows in getActiveUsers.
export async function distinctUsersBetween(
    projectId: string,
    filters: Filter[],
    from: Date,
    to: Date,
): Promise<number> {
    const rows = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT COUNT(DISTINCT u."anonymousId") AS count
    FROM "UserDay" u
    WHERE u."projectId" = ${projectId} AND u."day" >= ${from} AND u."day" <= ${to} AND ${filterWhere(filters, "u")}
  `);

    return Number(rows[0]?.count ?? 0n);
}

/** Active on the day `on`, in the week and in the 30 days ending with it, under the filters. */
export async function getActiveUsers(
    projectId: string,
    on: Date,
    filters: Filter[] = [],
): Promise<{ dau: number; wau: number; mau: number }> {
    const day = utcDayOf(on);
    const [dau, wau, mau] = await Promise.all([
        distinctUsersBetween(projectId, filters, day, day),
        distinctUsersBetween(projectId, filters, new Date(day.getTime() - 6 * 86_400_000), day),
        distinctUsersBetween(projectId, filters, new Date(day.getTime() - 29 * 86_400_000), day),
    ]);
    return { dau, wau, mau };
}

export async function getTopEvents(
    projectId: string,
    from: Date,
    to: Date,
    limit = 20,
): Promise<{ name: string; count: number }[]> {
    requirePositiveInteger("limit", limit);

    const rows = await prisma.dailyEventCount.groupBy({
        by: ["name"],
        where: { projectId, day: { gte: utcDayOf(from), lte: utcDayOf(to) } },
        _sum: { count: true },
        orderBy: { _sum: { count: "desc" } },
        take: limit,
    });

    return rows.map((row) => ({ name: row.name, count: row._sum.count ?? 0 }));
}

// Cohort retention: group each user by the ISO week of their first active
// day, then count how many were active N weeks later. Expressed in SQL
// because it is a self-join over the same table and Prisma's query builder
// cannot express it without loading every row into memory. Under filters,
// both the cohorts and the returns are counted from matching visitor-days.
export async function getRetentionCohorts(
    projectId: string,
    weeks = 12,
    filters: Filter[] = [],
): Promise<{ cohortWeek: string; weekOffset: number; users: number }[]> {
    requirePositiveInteger("weeks", weeks);

    const rows = await prisma.$queryRaw<
        { cohort_week: Date; week_offset: number; users: bigint }[]
    >(Prisma.sql`
    WITH cohorts AS (
      SELECT u."anonymousId", date_trunc('week', MIN(u."day")) AS cohort_week
      FROM "UserDay" u
      WHERE u."projectId" = ${projectId} AND NOT u."dayOnly" AND ${filterWhere(filters, "u")}
      GROUP BY u."anonymousId"
    ),
    activity AS (
      SELECT
        c.cohort_week,
        (EXTRACT(EPOCH FROM (date_trunc('week', u."day") - c.cohort_week)) / 604800)::int
          AS week_offset,
        COUNT(DISTINCT u."anonymousId") AS users
      FROM "UserDay" u
      JOIN cohorts c ON c."anonymousId" = u."anonymousId"
      WHERE u."projectId" = ${projectId} AND NOT u."dayOnly" AND ${filterWhere(filters, "u")}
        -- Bound relative to each user's own cohort week, not to now(): a
        -- clock-relative bound would make fixed historical fixture dates
        -- drift out of the window as real time passes, turning these tests
        -- into a time bomb. A cohort-relative bound has no such dependence
        -- and discards out-of-window rows before aggregation instead of
        -- after, which is the whole point of pushing it down here.
        AND u."day" < c.cohort_week + (${weeks} * INTERVAL '1 week')
      GROUP BY 1, 2
    )
    SELECT cohort_week, week_offset, users
    FROM activity
    WHERE week_offset >= 0 AND week_offset < ${weeks}
    ORDER BY cohort_week ASC, week_offset ASC
  `);

    return rows.map((row) => ({
        cohortWeek: isoDay(row.cohort_week),
        weekOffset: row.week_offset,
        users: Number(row.users),
    }));
}

/**
 * Visitors counted without storing anything (UserDay.dayOnly), between the two
 * days inclusive, under the filters. Each is known for one day only, so one
 * person on three days counts three times: the reports that follow visitors
 * across days leave them out and say how many they left out.
 */
export async function countDayOnlyVisitors(
    projectId: string,
    from: Date,
    to: Date,
    filters: Filter[],
): Promise<number> {
    const rows = await prisma.$queryRaw<{ count: bigint }[]>(Prisma.sql`
    SELECT COUNT(DISTINCT u."anonymousId") AS count
    FROM "UserDay" u
    WHERE u."projectId" = ${projectId} AND u."dayOnly"
      AND u."day" >= ${utcDayOf(from)} AND u."day" <= ${utcDayOf(to)}
      AND ${filterWhere(filters, "u")}
  `);
    return Number(rows[0]?.count ?? 0n);
}

// ---------------------------------------------------------------------------
// The Sources report's visitors. They come from UserDay, which is never
// pruned and holds one row per visitor-day, so they are exact at any range.
// A goal's figures beside them come from goals/conversions.ts, which replaced the single conversion event.

export type SourcesDimension = "channel" | "source" | "medium" | "campaign" | "content" | "term";
export const SOURCES_DIMENSIONS: readonly SourcesDimension[] = [
    "channel",
    "source",
    "medium",
    "campaign",
    "content",
    "term",
];

export type SourcesRow = {
    value: string;
    visitors: number;
    newVisitors: number;
    visitorDays: number;
};

export async function getSourcesReport(
    projectId: string,
    options: {
        from: Date;
        to: Date;
        dimension: SourcesDimension;
        limit?: number;
        filters?: Filter[];
        // The period a row's change is measured against, or none for a range that has no previous period.
        previous?: { from: Date; to: Date } | null;
    },
): Promise<{ rows: (SourcesRow & { previous: number | null })[]; total: number }> {
    const { dimension, limit = 50, filters = [] } = options;
    requirePositiveInteger("limit", limit);
    const days = { from: utcDayOf(options.from), to: utcDayOf(options.to) };
    // The labelling the rollup applies too, so the two sides meet on equal
    // values: null is (not set), and a stored "(other)" never passes for the
    // fold row.
    const value = labelledColumn(dimension, "u");
    // Imported days add their visitors per value; summed daily
    // visitors are visitor-days, so they add to those too. With any, the own
    // rows are read whole and the limit applies after adding.
    const spans = await spansFor(projectId, days, filters);
    const imported = await importedByValue(projectId, spans, dimension);
    const ownLimit = imported.size > 0 ? Prisma.empty : Prisma.sql`LIMIT ${limit}`;

    // Ties are broken in byte order (COLLATE "C", set on the column itself,
    // because ORDER BY only accepts an output column by its bare name) rather
    // than the database's locale, which ignores punctuation — "(direct)" would sort as "direct" on
    // one server and not on another, and the report's order would differ with
    // where it happened to run.
    const visitorRows = await prisma.$queryRaw<
        { value: string; visitors: bigint; new_visitors: bigint; visitor_days: bigint }[]
    >(Prisma.sql`
    SELECT (${value}) COLLATE "C" AS value,
           COUNT(DISTINCT u."anonymousId") AS visitors,
           COUNT(*) FILTER (WHERE u."firstSeen") AS new_visitors,
           COUNT(*) AS visitor_days
    FROM "UserDay" u
    WHERE ${visitorWhere(projectId, filters, days, "u")}
    GROUP BY 1
    ORDER BY visitors DESC, value ASC
    ${ownLimit}
  `);

    let rows = visitorRows.map((row) => ({
        value: row.value,
        visitors: Number(row.visitors),
        newVisitors: Number(row.new_visitors),
        visitorDays: Number(row.visitor_days),
    }));
    let importedTotal = 0;
    if (imported.size > 0) {
        const merged = new Map(rows.map((row) => [row.value, { ...row }]));
        for (const [each, totals] of imported) {
            // An import's fold row is the rest of a busy day, not a source.
            if (each === "(other)") continue;
            const row = merged.get(each) ?? {
                value: each,
                visitors: 0,
                newVisitors: 0,
                visitorDays: 0,
            };
            row.visitors += totals.visitors;
            row.newVisitors += totals.newVisitors;
            row.visitorDays += totals.visitors;
            merged.set(each, row);
        }
        rows = [...merged.values()]
            .sort(
                (a, b) =>
                    b.visitors - a.visitors || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0),
            )
            .slice(0, limit);
        importedTotal = (await importedByValue(projectId, spans, "total")).get("")?.visitors ?? 0;
    }

    // Each shown value's visitors in the previous period, as breakdown.ts counts
    // them for every other report; a value with none there is zero, not unknown.
    const values = rows.map((row) => row.value);
    const previous = new Map<string, number>();
    if (options.previous && values.length > 0) {
        const before = { from: utcDayOf(options.previous.from), to: utcDayOf(options.previous.to) };
        const earlier = await prisma.$queryRaw<{ value: string; visitors: bigint }[]>(Prisma.sql`
      SELECT (${value}) COLLATE "C" AS value, COUNT(DISTINCT u."anonymousId") AS visitors
      FROM "UserDay" u
      WHERE ${visitorWhere(projectId, filters, before, "u")}
        AND (${value}) COLLATE "C" IN (${Prisma.join(values)})
      GROUP BY 1
    `);
        for (const row of earlier) previous.set(row.value, Number(row.visitors));
        const importedBefore = await importedByValue(
            projectId,
            await spansFor(projectId, before, filters),
            dimension,
            values,
        );
        for (const [each, totals] of importedBefore)
            previous.set(each, (previous.get(each) ?? 0) + totals.visitors);
    }

    // The distinct visitors a share is of: a visitor can arrive by more than one
    // channel in a range, so the rows add up to more than this.
    const totals = await prisma.$queryRaw<{ total: bigint }[]>(Prisma.sql`
    SELECT COUNT(DISTINCT u."anonymousId") AS total
    FROM "UserDay" u
    WHERE ${visitorWhere(projectId, filters, days, "u")}
  `);

    return {
        total: Number(totals[0]?.total ?? 0n) + importedTotal,
        rows: rows.map((row) => ({
            ...row,
            previous: options.previous ? (previous.get(row.value) ?? 0) : null,
        })),
    };
}
