import { Prisma } from "@prisma/client";
import { eventCoverage, filterWhere, isoDay, type Days, type Scope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { importedByValue, spansFor } from "../imports/read.ts";
import { visitRowsSql } from "./form.ts";

// Visit figures for a report. Without a filter, from the
// daily totals, which cover any range from the day visits were first counted.
// A filter is about the visitor-day, which only raw events can be matched to,
// so under one they are counted from raw events over the last 90 days, as
// goal figures are. Under 5 visits, everything but the count is withheld.

export type VisitFigures = {
    visits: number;
    bounces: number | null;
    bounceRate: number | null;
    averageSeconds: number | null;
};
export type VisitDimension =
    | "total"
    | "channel"
    | "source"
    | "medium"
    | "campaign"
    | "content"
    | "term"
    | "referrer"
    | "entry";
export type VisitSummary = {
    current: VisitFigures | null;
    previous: VisitFigures | null;
    from: string | null;
};
type Project = { id: string; visitsFrom: Date | null };

export const VISIT_FLOOR = 5;
const DAY_MS = 86_400_000;
const DIMENSIONS: VisitDimension[] = [
    "total",
    "channel",
    "source",
    "medium",
    "campaign",
    "content",
    "term",
    "referrer",
    "entry",
];
// How each is stored in DailyVisit (visits/rollup.ts).
const STORED: Record<VisitDimension, string> = {
    total: "all",
    channel: "channel",
    source: "source",
    medium: "medium",
    campaign: "campaign",
    content: "content",
    term: "term",
    referrer: "referrer",
    entry: "landing",
};

export function isVisitDimension(dimension: string): dimension is VisitDimension {
    return (DIMENSIONS as string[]).includes(dimension);
}

export function figuresOf(visits: number, bounces: number, seconds: number): VisitFigures {
    if (visits < VISIT_FLOOR)
        return { visits, bounces: null, bounceRate: null, averageSeconds: null };
    return {
        visits,
        bounces,
        bounceRate: bounces / visits,
        averageSeconds: Math.round(seconds / visits),
    };
}

// The days a range can be counted over, and the day counting starts from when
// that cuts the range.
function coverage(
    project: Project,
    scope: Scope,
    now: Date,
): { covered: Days | null; from: string | null } {
    if (scope.filters.length > 0) {
        const { covered, eventsFrom } = eventCoverage(scope, now);
        return { covered, from: eventsFrom };
    }
    const start = project.visitsFrom;
    if (!start || scope.from >= start)
        return { covered: { from: scope.from, to: scope.to }, from: null };
    return {
        covered: start <= scope.to ? { from: start, to: scope.to } : null,
        from: isoDay(start),
    };
}

// A visit's value as DailyVisit stores it.
function valueSql(dimension: VisitDimension): Prisma.Sql {
    if (dimension === "total") return Prisma.sql`''`;
    if (dimension === "entry")
        return Prisma.sql`COALESCE(NULLIF(v.landing, '(other)'), '(not set)')`;
    return Prisma.raw(`COALESCE(NULLIF(u."${dimension}", '(other)'), '(not set)')`);
}

type Sums = Map<string, { visits: number; bounces: number; seconds: number }>;

async function fromTotals(
    projectId: string,
    days: Days,
    dimension: VisitDimension,
    values?: string[],
): Promise<Sums> {
    const rows = await prisma.dailyVisit.groupBy({
        by: ["value"],
        where: {
            projectId,
            dimension: STORED[dimension],
            day: { gte: days.from, lte: days.to },
            ...(dimension !== "total" && values ? { value: { in: values } } : {}),
        },
        _sum: { visits: true, bounces: true, seconds: true },
    });
    return new Map(
        rows.map((row) => [
            row.value,
            {
                visits: row._sum.visits ?? 0,
                bounces: row._sum.bounces ?? 0,
                seconds: Number(row._sum.seconds ?? 0n),
            },
        ]),
    );
}

async function fromRawEvents(
    projectId: string,
    scope: Scope,
    days: Days,
    dimension: VisitDimension,
    values?: string[],
): Promise<Sums> {
    const only =
        dimension === "total" || !values
            ? Prisma.empty
            : Prisma.sql`AND (${valueSql(dimension)}) IN (${Prisma.join(values)})`;
    const rows = await prisma.$queryRaw<
        { value: string; visits: bigint; bounces: bigint; seconds: bigint | null }[]
    >(Prisma.sql`
    WITH v AS (${visitRowsSql({ projectId }, days.from, new Date(days.to.getTime() + DAY_MS))})
    SELECT (${valueSql(dimension)}) AS value, COUNT(*) AS visits, COUNT(*) FILTER (WHERE v.bounced) AS bounces, SUM(v.seconds) AS seconds
    FROM v
    JOIN "UserDay" u ON u."projectId" = ${projectId} AND u."anonymousId" = v.a AND u."day" = v.day
    WHERE ${filterWhere(scope.filters, "u")} ${only}
    GROUP BY 1
  `);
    return new Map(
        rows.map((row) => [
            row.value,
            {
                visits: Number(row.visits),
                bounces: Number(row.bounces),
                seconds: Number(row.seconds ?? 0n),
            },
        ]),
    );
}

/**
 * Each of `values` of `dimension` ("" alone for the total) with its figures,
 * or null when nothing in the range could be counted, and the day counting
 * starts from when that cuts the range.
 */
export async function visitColumns(
    project: Project,
    scope: Scope,
    now: Date,
    dimension: VisitDimension,
    values?: string[],
): Promise<{ byValue: Map<string, VisitFigures | null>; visitsFrom: string | null }> {
    const wanted = dimension === "total" ? [""] : (values ?? []);
    const { covered, from } = coverage(project, scope, now);
    const byValue = new Map<string, VisitFigures | null>();
    // Imported days' visits, bounces and seconds, under the
    // same floor as the project's own.
    const spans = wanted.length > 0 ? await spansFor(project.id, scope, scope.filters) : [];
    const imported = await importedByValue(
        project.id,
        spans,
        dimension,
        dimension === "total" ? undefined : values,
    );
    if (!covered && imported.size === 0) {
        for (const value of wanted) byValue.set(value, null);
        return { byValue, visitsFrom: from };
    }
    // A report with no rows, as under a filter that matches nothing, has
    // nothing to count; an empty IN () is not SQL.
    if (wanted.length === 0) return { byValue, visitsFrom: from };
    const sums: Sums = !covered
        ? new Map()
        : scope.filters.length > 0
          ? await fromRawEvents(project.id, scope, covered, dimension, values)
          : await fromTotals(project.id, covered, dimension, values);
    for (const [value, totals] of imported) {
        const own = sums.get(value) ?? { visits: 0, bounces: 0, seconds: 0 };
        sums.set(value, {
            visits: own.visits + totals.visits,
            bounces: own.bounces + totals.bounces,
            seconds: own.seconds + totals.seconds,
        });
    }
    for (const value of wanted) {
        const sum = sums.get(value) ?? { visits: 0, bounces: 0, seconds: 0 };
        byValue.set(value, figuresOf(sum.visits, sum.bounces, sum.seconds));
    }
    return { byValue, visitsFrom: from };
}

/** The Overview's visit figures, with the previous period's when it is counted in full. */
export async function visitSummary(
    project: Project,
    scope: Scope,
    now: Date,
): Promise<VisitSummary> {
    const current = await visitColumns(project, scope, now, "total");
    // A part-counted previous period would read as growth that never happened.
    let previous: VisitFigures | null = null;
    if (scope.previous) {
        const before = await visitColumns(
            project,
            { ...scope, from: scope.previous.from, to: scope.previous.to, previous: null },
            now,
            "total",
        );
        if (before.visitsFrom === null) previous = before.byValue.get("") ?? null;
    }
    return { current: current.byValue.get("") ?? null, previous, from: current.visitsFrom };
}
