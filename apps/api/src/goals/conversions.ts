import { Prisma } from "@prisma/client";
import { rawEventsFrom } from "../analytics/event-counts.ts";
import {
    bucketLabel,
    bucketOf,
    bucketStarts,
    columnOf,
    eventCoverage,
    isPartial,
    isLabelled,
    labelledColumn,
    visitorWhere,
    type Bucket,
    type Days,
    type FilterDimension,
    type Scope,
} from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { WITHHELD_BELOW } from "../funnels/count.ts";
import { revenueAmount, ruleCondition, type GoalRule } from "./rule.ts";
import { importedGoal } from "../imports/goals.ts";
import { importedByValue, spansFor } from "../imports/read.ts";

// A goal's figures beside a report's rows.
// Without a filter they come from the daily totals, which cover any range.
// A filter is about the visitor-day, which only raw events can be matched to,
// so under one they come from raw events, over the days those cover, and say
// from when. The rate is always over visitor-days from UserDay, for the same
// days as the conversions it divides.

export type GoalForReport = { id: string; rule: GoalRule };
// revenue is there only for a goal with revenue: its sum in the goal's
// currency, or null when fewer than WITHHELD_BELOW conversions make it, since
// with one buyer a row's revenue is what that person paid.
export type GoalFigures = {
    completions: number;
    conversions: number;
    conversionRate: number | null;
    revenue?: number | null;
};
type Counted = { completions: number; conversions: number; revenue: number };
export type GoalDimension = FilterDimension | "total";

// How a visitor-day's value reads, as DailyGoal stores it: (not set) when
// unknown, and a stored "(other)" never passing for the fold row.
function valueOf(dimension: GoalDimension): Prisma.Sql {
    if (dimension === "total") return Prisma.sql`''`;
    if (isLabelled(dimension)) return labelledColumn(dimension, "u");
    return Prisma.sql`COALESCE(NULLIF(${columnOf(dimension, "u")}, '(other)'), '(not set)')`;
}

const only = (dimension: GoalDimension, values: string[] | undefined) =>
    dimension === "total" || values === undefined
        ? Prisma.empty
        : Prisma.sql`AND (${valueOf(dimension)}) IN (${Prisma.join(values)})`;

async function visitorDays(
    projectId: string,
    scope: Scope,
    days: Days,
    dimension: GoalDimension,
    values: string[] | undefined,
): Promise<Map<string, number>> {
    const rows = await prisma.$queryRaw<{ value: string; visitor_days: bigint }[]>(Prisma.sql`
    SELECT (${valueOf(dimension)}) AS value, COUNT(*) AS visitor_days
    FROM "UserDay" u
    WHERE ${visitorWhere(projectId, scope.filters, days, "u")} ${only(dimension, values)}
    GROUP BY 1
  `);
    return new Map(rows.map((row) => [row.value, Number(row.visitor_days)]));
}

async function fromTotals(
    goal: GoalForReport,
    days: Days,
    dimension: GoalDimension,
    values: string[] | undefined,
): Promise<Map<string, Counted>> {
    const rows = await prisma.dailyGoal.groupBy({
        by: ["value"],
        where: {
            goalId: goal.id,
            dimension,
            day: { gte: days.from, lte: days.to },
            ...(dimension !== "total" && values ? { value: { in: values } } : {}),
        },
        _sum: { completions: true, conversions: true, revenue: true },
    });
    return new Map(
        rows.map((row) => [
            row.value,
            {
                completions: row._sum.completions ?? 0,
                conversions: row._sum.conversions ?? 0,
                revenue: Number(row._sum.revenue ?? 0),
            },
        ]),
    );
}

async function fromRawEvents(
    projectId: string,
    goal: GoalForReport,
    scope: Scope,
    days: Days,
    dimension: GoalDimension,
    values: string[] | undefined,
): Promise<Map<string, Counted>> {
    const rows = await prisma.$queryRaw<
        {
            value: string;
            completions: bigint;
            conversions: bigint;
            revenue: Prisma.Decimal | null;
        }[]
    >(Prisma.sql`
    SELECT (${valueOf(dimension)}) AS value, COUNT(*) AS completions,
           COUNT(DISTINCT (u."anonymousId", u."day")) AS conversions,
           SUM(${revenueAmount(goal.rule)}) AS revenue
    ${rawEventsFrom(projectId, scope.filters, days)} AND ${ruleCondition(goal.rule)} ${only(dimension, values)}
    GROUP BY 1
  `);
    return new Map(
        rows.map((row) => [
            row.value,
            {
                completions: Number(row.completions),
                conversions: Number(row.conversions),
                revenue: Number(row.revenue ?? 0),
            },
        ]),
    );
}

/**
 * The goal's completions, conversions and conversion rate for each of
 * `values` of `dimension` ("" alone for the total), and the first day they
 * are counted from when a filter cuts the range.
 */
export async function goalColumns(
    projectId: string,
    goal: GoalForReport,
    scope: Scope,
    now: Date,
    dimension: GoalDimension,
    values?: string[],
): Promise<{ byValue: Map<string, GoalFigures>; goalFrom: string | null }> {
    const wanted = dimension === "total" ? [""] : (values ?? []);
    const filtered = scope.filters.length > 0;
    const { covered, eventsFrom } = eventCoverage(scope, now);
    const byValue = new Map<string, GoalFigures>();
    const hasRevenue = goal.rule.kind === "event" && goal.rule.revenue !== undefined;
    const revenueOf = (counted: Counted) =>
        hasRevenue
            ? { revenue: counted.conversions < WITHHELD_BELOW ? null : counted.revenue }
            : {};
    if (!covered || (dimension !== "total" && wanted.length === 0)) {
        for (const value of wanted) {
            byValue.set(value, {
                completions: 0,
                conversions: 0,
                conversionRate: null,
                ...revenueOf({ completions: 0, conversions: 0, revenue: 0 }),
            });
        }
        return { byValue, goalFrom: filtered ? eventsFrom : null };
    }

    const [figures, denominators] = await Promise.all([
        filtered
            ? fromRawEvents(projectId, goal, scope, covered, dimension, values)
            : fromTotals(goal, covered, dimension, values),
        visitorDays(projectId, scope, covered, dimension, values),
    ]);
    // Imported days, for the goal's total only: imported totals carry no
    // breakdown by source or country. Their visitors are
    // daily totals, which are visitor-days, the rate's denominator.
    // Revenue is never imported, so its floor counts the project's own
    // conversions, the ones its sum comes from.
    let ownConversions: number | null = null;
    if (dimension === "total") {
        const spans = await spansFor(projectId, scope, scope.filters);
        if (spans.length > 0) {
            const [imported, visitors] = await Promise.all([
                importedGoal(projectId, spans, goal.rule),
                importedByValue(projectId, spans, "total"),
            ]);
            const own = figures.get("") ?? { completions: 0, conversions: 0, revenue: 0 };
            ownConversions = own.conversions;
            figures.set("", {
                ...own,
                completions: own.completions + imported.completions,
                conversions: own.conversions + imported.conversions,
            });
            denominators.set("", (denominators.get("") ?? 0) + (visitors.get("")?.visitors ?? 0));
        }
    }
    for (const value of wanted) {
        const counted = figures.get(value) ?? { completions: 0, conversions: 0, revenue: 0 };
        const of = denominators.get(value) ?? 0;
        byValue.set(value, {
            completions: counted.completions,
            conversions: counted.conversions,
            conversionRate: of > 0 ? counted.conversions / of : null,
            ...revenueOf(
                ownConversions === null ? counted : { ...counted, conversions: ownConversions },
            ),
        });
    }
    return { byValue, goalFrom: filtered ? eventsFrom : null };
}

export type GoalPoint = {
    label: string;
    conversions: number | null;
    rate: number | null;
    partial?: true;
};
export type GoalSeries = {
    bucket: Bucket;
    lines: { value: string; points: GoalPoint[] }[];
    other: GoalPoint[] | null;
};

const TRUNC: Record<Bucket, Prisma.Sql> = {
    day: Prisma.sql`'day'`,
    week: Prisma.sql`'week'`,
    month: Prisma.sql`'month'`,
};
const OTHER = " other";

/**
 * The goal's conversions and conversion rate for each of `values` per bucket
 * of the range, for the charts above a report's table: from the same totals
 * (or raw events, under a filter) and visitor-days as goalColumns, grouped by
 * bucket as well. With `other`, every other recorded value as one line.
 * Buckets the figures cannot cover, before the raw events under a filter, are
 * no data rather than zero.
 */
export async function goalSeries(
    projectId: string,
    goal: GoalForReport,
    scope: Scope,
    now: Date,
    dimension: FilterDimension,
    values: string[],
    options: { other?: boolean } = {},
): Promise<GoalSeries> {
    const bucket = bucketOf(scope);
    const trunc = TRUNC[bucket];
    const filtered = scope.filters.length > 0;
    const { covered } = eventCoverage(scope, now);
    const value = valueOf(dimension);
    const shown =
        values.length > 0 ? Prisma.sql`(${value}) IN (${Prisma.join(values)})` : Prisma.sql`FALSE`;
    // Every other value, and never the unrecorded: they have no value to fold.
    const rest = Prisma.sql`(${value}) <> '(not set)' ${values.length > 0 ? Prisma.sql`AND (${value}) NOT IN (${Prisma.join(values)})` : Prisma.empty}`;
    // Which line a row belongs to: its own value, or Other.
    // Other is NULL here: Postgres refuses the marker, and no value is NULL.
    const lineOf = Prisma.sql`CASE WHEN ${shown} THEN (${value}) END`;
    const wanted = options.other ? Prisma.sql`(${shown} OR (${rest}))` : shown;

    type Row = { line: string | null; bucket: Date; n: bigint };
    const [conversions, denominators] = covered
        ? await Promise.all([
              filtered
                  ? prisma.$queryRaw<Row[]>(Prisma.sql`
              SELECT ${lineOf} AS line, date_trunc(${trunc}, u."day") AS bucket, COUNT(DISTINCT (u."anonymousId", u."day")) AS n
              ${rawEventsFrom(projectId, scope.filters, covered)} AND ${ruleCondition(goal.rule)} AND ${wanted}
              GROUP BY 1, 2
            `)
                  : prisma.$queryRaw<Row[]>(Prisma.sql`
              SELECT CASE WHEN g."value" IN (${values.length > 0 ? Prisma.join(values) : Prisma.sql`NULL`}) THEN g."value" END AS line,
                     date_trunc(${trunc}, g."day") AS bucket, SUM(g."conversions")::bigint AS n
              FROM "DailyGoal" g
              WHERE g."goalId" = ${goal.id} AND g."dimension" = ${dimension}
                AND g."day" >= ${covered.from} AND g."day" <= ${covered.to}
                AND (g."value" IN (${values.length > 0 ? Prisma.join(values) : Prisma.sql`NULL`})
                     ${options.other ? Prisma.sql`OR (g."value" <> '(not set)' AND g."value" <> '(other)')` : Prisma.empty})
              GROUP BY 1, 2
            `),
              prisma.$queryRaw<Row[]>(Prisma.sql`
          SELECT ${lineOf} AS line, date_trunc(${trunc}, u."day") AS bucket, COUNT(*) AS n
          FROM "UserDay" u
          WHERE ${visitorWhere(projectId, scope.filters, covered, "u")} AND ${wanted}
          GROUP BY 1, 2
        `),
          ])
        : [[], []];

    const key = (line: string, start: string) => `${line} ${start}`;
    const sum = (rows: Row[]) => {
        const map = new Map<string, number>();
        for (const row of rows) {
            const at = key(row.line ?? OTHER, bucketLabel(row.bucket, bucket));
            map.set(at, (map.get(at) ?? 0) + Number(row.n));
        }
        return map;
    };
    const converted = sum(conversions);
    const of = sum(denominators);
    const starts = bucketStarts(scope, bucket);
    const pointsOf = (line: string): GoalPoint[] =>
        starts.map((start, index) => {
            const label = bucketLabel(start, bucket);
            // A bucket wholly before the raw events a filter needs, or after the
            // days covered, has nothing to count; one they reach is counted over
            // the days they cover.
            const next = starts[index + 1] ?? new Date(scope.to.getTime() + 86_400_000);
            const outside = !covered || next <= covered.from || start > covered.to;
            const days = of.get(key(line, label)) ?? 0;
            const count = converted.get(key(line, label)) ?? 0;
            const point: GoalPoint = outside
                ? { label, conversions: null, rate: null }
                : {
                      label,
                      conversions: count,
                      rate: days > 0 ? Math.round((count / days) * 1000) / 10 : null,
                  };
            return isPartial(start, bucket, scope, scope.today)
                ? { ...point, partial: true }
                : point;
        });

    return {
        bucket,
        lines: values.map((each) => ({ value: each, points: pointsOf(each) })),
        other: options.other ? pointsOf(OTHER) : null,
    };
}
