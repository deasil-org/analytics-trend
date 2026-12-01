import { Prisma } from "@prisma/client";
import { DIMENSION_CAP } from "../analytics/rollup.ts";
import { prisma } from "../db.ts";
import { revenueAmount, ruleCondition, ruleOf } from "./rule.ts";

// A goal's daily totals: for each day, the events
// that completed it and the distinct visitor-days among them, in total and per
// value of each report dimension, read from the visitor-day each event belongs
// to. Totals only: no visitor identifier is ever written here.

const DAY_MS = 86_400_000;
export const GOAL_HISTORY_DAYS = 90;
// The first key of the two-key advisory lock a goal's writes take; the second
// is the goal's own. Never the dimension pass's single key.
const GOAL_LOCK = 734_202;

// The visitor-day column each dimension reads. Column names come from this
// list, never from input.
const DIMENSIONS: [dimension: string, column: string][] = [
    ["channel", "channel"],
    ["source", "source"],
    ["campaign", "campaign"],
    ["medium", "medium"],
    ["content", "content"],
    ["term", "term"],
    ["referrer", "referrer"],
    ["entry", "entryPath"],
    ["country", "country"],
    ["region", "region"],
    ["browser", "browser"],
    ["os", "os"],
    ["device", "device"],
    ["language", "language"],
    ["version", "appVersion"],
];

const DIMENSION_VALUES = Prisma.raw(DIMENSIONS.map(([dimension]) => `('${dimension}')`).join(", "));
const DIMENSION_VALUE = Prisma.raw(
    `CASE d."dimension" ${DIMENSIONS.map(([dimension, column]) => `WHEN '${dimension}' THEN m."${column}"`).join(" ")} END`,
);

type GoalForRollup = {
    id: string;
    projectId: string;
    kind: string;
    eventName: string | null;
    propertyKey: string | null;
    propertyValue: string | null;
    path: string | null;
    revenueKey: string | null;
    revenueCurrency: string | null;
};

const GOAL_SELECT = {
    id: true,
    projectId: true,
    kind: true,
    eventName: true,
    propertyKey: true,
    propertyValue: true,
    path: true,
    revenueKey: true,
    revenueCurrency: true,
} as const;

export async function rollUpGoalDay(
    goal: GoalForRollup,
    day: Date,
    nextDay: Date,
    cap: number,
): Promise<void> {
    const rule = ruleOf(goal);
    // A goal with revenue sums it, an event without a usable amount adding 0;
    // one without keeps none.
    const revenueSum =
        rule.kind === "event" && rule.revenue
            ? Prisma.sql`COALESCE(SUM("amount"), 0)`
            : Prisma.sql`NULL::numeric`;
    await prisma.$transaction(
        async (tx) => {
            // One lock per goal: a fill and the hourly run never write the same
            // goal-day at once, while other goals, and the dimension pass, which
            // writes nothing of a goal's, never wait on it.
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(${GOAL_LOCK}::int, hashtext(${goal.id}))`;
            // A goal deleted since the run read its list is skipped, and one still
            // here cannot be deleted until this day is written: a member deleting
            // a goal never fails the hourly run.
            const [kept] = await tx.$queryRaw<
                { id: string }[]
            >`SELECT "id" FROM "Goal" WHERE "id" = ${goal.id} FOR KEY SHARE`;
            if (!kept) return;
            await tx.$executeRaw`
        WITH matched AS (
          SELECT e."anonymousId", u."channel", u."source", u."campaign", u."medium", u."content", u."term",
                 u."referrer", u."entryPath",
                 u."country", u."region", u."browser", u."os", u."device", u."language", u."appVersion",
                 ${revenueAmount(rule)} AS "amount"
          FROM "Event" e
          LEFT JOIN "UserDay" u
            ON u."projectId" = e."projectId" AND u."anonymousId" = e."anonymousId" AND u."day" = ${day}
          WHERE e."projectId" = ${goal.projectId} AND e."ts" >= ${day} AND e."ts" < ${nextDay}
            AND ${ruleCondition(rule)}
        ),
        base AS (
          SELECT 'total' AS "dimension", '' AS "value",
                 COUNT(*)::int AS "completions", COUNT(DISTINCT "anonymousId")::int AS "conversions",
                 ${revenueSum} AS "revenue"
          FROM matched
          HAVING COUNT(*) > 0
          UNION ALL
          -- One visitor-day has one value per dimension, so conversions add
          -- up across a dimension's values to the total.
          SELECT d."dimension", COALESCE(NULLIF(${DIMENSION_VALUE}, '(other)'), '(not set)'),
                 COUNT(*)::int, COUNT(DISTINCT m."anonymousId")::int, ${revenueSum}
          FROM matched m
          CROSS JOIN (VALUES ${DIMENSION_VALUES}) AS d("dimension")
          GROUP BY 1, 2
        ),
        ranked AS (
          SELECT *, ROW_NUMBER() OVER (PARTITION BY "dimension" ORDER BY "completions" DESC, "value") AS rn
          FROM base
        ),
        fresh AS (
          SELECT "dimension", "value", "completions", "conversions", "revenue" FROM ranked WHERE rn <= ${cap}::int
          UNION ALL
          SELECT "dimension", '(other)', SUM("completions")::int, SUM("conversions")::int, SUM("revenue")
          FROM ranked WHERE rn > ${cap}::int
          GROUP BY 1
        ),
        upserted AS (
          INSERT INTO "DailyGoal" ("goalId", "projectId", "day", "dimension", "value", "completions", "conversions", "revenue")
          SELECT ${goal.id}, ${goal.projectId}, ${day}, "dimension", "value", "completions", "conversions", "revenue" FROM fresh
          ON CONFLICT ("goalId", "day", "dimension", "value")
          DO UPDATE SET "completions" = EXCLUDED."completions", "conversions" = EXCLUDED."conversions",
            "revenue" = EXCLUDED."revenue"
        )
        DELETE FROM "DailyGoal" dg
        WHERE dg."goalId" = ${goal.id} AND dg."day" = ${day}
          AND NOT EXISTS (SELECT 1 FROM fresh f WHERE f."dimension" = dg."dimension" AND f."value" = dg."value")
      `;
        },
        { timeout: 60_000 },
    );
}

/**
 * One day of goal totals. By project, for the goals already filled, as the
 * hourly run does; or by goal id, whether filled or not, as a fill does.
 */
export async function rollUpGoals(
    day: Date,
    nextDay: Date,
    cap: number,
    scope: { projectIds?: string[]; goalIds?: string[] },
): Promise<void> {
    if (scope.projectIds?.length === 0 || scope.goalIds?.length === 0) return;
    const goals = await prisma.goal.findMany({
        where: scope.goalIds
            ? { id: { in: scope.goalIds } }
            : {
                  filledAt: { not: null },
                  ...(scope.projectIds ? { projectId: { in: scope.projectIds } } : {}),
              },
        select: GOAL_SELECT,
    });
    for (const goal of goals) await rollUpGoalDay(goal, day, nextDay, cap);
}

/**
 * Counts a goal's last 90 days from the raw events still held.
 * `goal` is the goal as it stood when the fill was started: it is marked
 * filled only if it has not changed since, because a change starts a fill of
 * its own.
 */
export type GoalFill = (goal: { id: string; updatedAt: Date }) => Promise<void>;

export async function fillGoal(
    goal: { id: string; updatedAt: Date },
    now = new Date(),
): Promise<void> {
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    for (let offset = GOAL_HISTORY_DAYS - 1; offset >= 0; offset -= 1) {
        const day = new Date(today - offset * DAY_MS);
        await rollUpGoals(day, new Date(day.getTime() + DAY_MS), DIMENSION_CAP, {
            goalIds: [goal.id],
        });
    }
    await prisma.goal.updateMany({
        where: { id: goal.id, updatedAt: goal.updatedAt },
        data: { filledAt: new Date() },
    });
}

/** Fills every goal still waiting, such as one whose fill a restart cut short. */
export async function fillUnfilledGoals(
    now = new Date(),
    scope: { projectIds?: string[] } = {},
): Promise<void> {
    // Limited to some projects as runRollup can be, so a run for one project
    // never counts another's goals.
    const waiting = await prisma.goal.findMany({
        where: {
            filledAt: null,
            ...(scope.projectIds ? { projectId: { in: scope.projectIds } } : {}),
        },
        select: { id: true, updatedAt: true },
    });
    for (const goal of waiting) await fillGoal(goal, now);
}
