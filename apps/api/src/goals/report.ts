import { Prisma } from "@prisma/client";
import type { Series, SeriesPoint } from "../analytics/breakdown.ts";
import { rawEventsFrom } from "../analytics/event-counts.ts";
import {
    bucketLabel,
    bucketOf,
    bucketStarts,
    eventCoverage,
    isPartial,
    type Bucket,
    type Scope,
} from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { importedGoalByBucket } from "../imports/goals.ts";
import { importedMark, spansFor } from "../imports/read.ts";
import { goalColumns, type GoalForReport } from "./conversions.ts";
import { ruleCondition, ruleOf } from "./rule.ts";

// The Goals page's numbers: each goal's figures
// for the range, its conversions in the previous period, and the busiest
// goals' conversions over time.

export type GoalsReport = {
    goals: {
        id: string;
        name: string;
        completions: number;
        conversions: number;
        conversionRate: number | null;
        previousConversions: number | null;
        filling: boolean;
        // A goal with revenue only: its sum and the previous period's, each null
        // under 5 conversions, and the currency it is in.
        revenue?: number | null;
        previousRevenue?: number | null;
        currency?: string;
    }[];
    // One line per goal, by id, for the five with the most conversions.
    series: Series;
    goalFrom: string | null;
};

const SERIES_LINES = 5;
const TRUNC: Record<Bucket, Prisma.Sql> = {
    day: Prisma.raw("'day'"),
    week: Prisma.raw("'week'"),
    month: Prisma.raw("'month'"),
};

export async function findGoal(
    projectId: string,
    id: unknown,
): Promise<GoalForReport | null | undefined> {
    if (id === undefined || id === "") return undefined;
    if (typeof id !== "string") return null;
    const goal = await prisma.goal.findFirst({ where: { id, projectId } });
    return goal ? { id: goal.id, rule: ruleOf(goal) } : null;
}

export async function getGoalsReport(
    projectId: string,
    scope: Scope,
    now: Date,
): Promise<GoalsReport> {
    const goals = await prisma.goal.findMany({ where: { projectId }, orderBy: { name: "asc" } });
    const bucket = bucketOf(scope);
    const { covered } = eventCoverage(scope, now);
    let goalFrom: string | null = null;

    const rows = await Promise.all(
        goals.map(async (goal) => {
            const forReport = { id: goal.id, rule: ruleOf(goal) };
            const current = await goalColumns(projectId, forReport, scope, now, "total");
            goalFrom = current.goalFrom;
            const previous = scope.previous
                ? await goalColumns(
                      projectId,
                      forReport,
                      {
                          ...scope,
                          from: scope.previous.from,
                          to: scope.previous.to,
                          previous: null,
                      },
                      now,
                      "total",
                  )
                : null;
            const figures = current.byValue.get("")!;
            const revenue =
                forReport.rule.kind === "event" && forReport.rule.revenue
                    ? {
                          revenue: figures.revenue ?? null,
                          previousRevenue: previous
                              ? (previous.byValue.get("")!.revenue ?? null)
                              : null,
                          currency: forReport.rule.revenue.currency,
                      }
                    : {};
            return {
                id: goal.id,
                name: goal.name,
                completions: figures.completions,
                conversions: figures.conversions,
                // No visitor-days at all is still a rate of nothing converting.
                conversionRate: figures.conversionRate ?? 0,
                previousConversions: previous ? previous.byValue.get("")!.conversions : null,
                filling: goal.filledAt === null,
                ...revenue,
            };
        }),
    );

    const lines = [...rows]
        .filter((row) => row.conversions > 0)
        .sort((a, b) => b.conversions - a.conversions || a.name.localeCompare(b.name, "en"))
        .slice(0, SERIES_LINES);
    const points = new Map<string, number>();
    // Imported days add each goal's imported conversions, and mark the bucket.
    const spans = await spansFor(projectId, scope, scope.filters);
    if (covered && lines.length > 0) {
        const filtered = scope.filters.length > 0;
        for (const line of lines) {
            const goal = goals.find((each) => each.id === line.id)!;
            const buckets = filtered
                ? await prisma.$queryRaw<{ bucket: Date; conversions: bigint }[]>(Prisma.sql`
            SELECT date_trunc(${TRUNC[bucket]}, u."day") AS bucket, COUNT(DISTINCT (u."anonymousId", u."day")) AS conversions
            ${rawEventsFrom(projectId, scope.filters, covered)} AND ${ruleCondition(ruleOf(goal))}
            GROUP BY 1`)
                : await prisma.$queryRaw<{ bucket: Date; conversions: bigint }[]>(Prisma.sql`
            SELECT date_trunc(${TRUNC[bucket]}, d."day") AS bucket, SUM(d."conversions") AS conversions
            FROM "DailyGoal" d
            WHERE d."goalId" = ${goal.id} AND d."dimension" = 'total' AND d."day" >= ${covered.from} AND d."day" <= ${covered.to}
            GROUP BY 1`);
            for (const row of buckets)
                points.set(
                    `${line.id}\u0000${bucketLabel(row.bucket, bucket)}`,
                    Number(row.conversions),
                );
            for (const [label, conversions] of await importedGoalByBucket(
                projectId,
                spans,
                ruleOf(goal),
                bucket,
            )) {
                points.set(
                    `${line.id}\u0000${label}`,
                    (points.get(`${line.id}\u0000${label}`) ?? 0) + conversions,
                );
            }
        }
    }
    const starts = covered ? bucketStarts(covered, bucket) : [];

    return {
        goals: rows,
        series: {
            bucket,
            lines: lines.map((line) => ({
                value: line.id,
                points: starts.map((start) => {
                    const label = bucketLabel(start, bucket);
                    const point: SeriesPoint = {
                        label,
                        value: points.get(`${line.id}\u0000${label}`) ?? 0,
                        ...(covered && spans.length > 0
                            ? importedMark(spans, start, bucket, covered)
                            : {}),
                    };
                    return covered && isPartial(start, bucket, covered, scope.today)
                        ? { ...point, partial: true }
                        : point;
                }),
            })),
        },
        goalFrom,
    };
}
