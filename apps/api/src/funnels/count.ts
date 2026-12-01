import { Prisma } from "@prisma/client";
import { coverageStart, filterWhere, isoDay, type Scope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { ruleCondition, ruleOf } from "../goals/rule.ts";

// Funnels, within the limits the roadmap
// sets in its §4: counted from the raw events already held, at most 90 days
// of them, within a window of at most 7 days of the first step, and answered
// as one count per step. No visitor, identifier or path ever leaves this
// file, and a step reached by fewer than 5 visitors is withheld, so a small
// site cannot single anyone out.

export const FUNNEL_WINDOWS = { "1h": 3_600_000, "1d": 86_400_000, "7d": 7 * 86_400_000 } as const;
export type FunnelWindow = keyof typeof FUNNEL_WINDOWS;
export const WITHHELD_BELOW = 5;

export type FunnelStep = {
    goalId: string;
    name: string;
    visitors: number | null;
    withheld: boolean;
};
export type FunnelCount = { steps: FunnelStep[]; window: FunnelWindow; from: string };

const DAY_MS = 86_400_000;

export async function countFunnel(
    projectId: string,
    funnel: { goalIds: string[]; window: string },
    scope: Scope,
    now: Date,
): Promise<FunnelCount> {
    const window = funnel.window as FunnelWindow;
    const goals = await prisma.goal.findMany({ where: { projectId, id: { in: funnel.goalIds } } });
    const ordered = funnel.goalIds
        .map((id) => goals.find((goal) => goal.id === id)!)
        .filter(Boolean);

    // The raw window: a funnel never reaches past it.
    const earliest = coverageStart(now);
    const from = scope.from > earliest ? scope.from : earliest;
    const end = new Date(scope.to.getTime() + DAY_MS);
    if (from >= end || ordered.length === 0) {
        return {
            steps: ordered.map((goal) => ({
                goalId: goal.id,
                name: goal.name,
                visitors: 0,
                withheld: false,
            })),
            window,
            from: isoDay(from),
        };
    }

    // Step 1: each visitor's first completion in the range, on a visitor-day
    // that meets the filters. Each later step: that visitor's first completion
    // after the step before, and no later than the window from step 1.
    const filtered = scope.filters.length > 0;
    const first = filtered
        ? Prisma.sql`
        SELECT e."anonymousId" AS visitor, MIN(e."ts") AS ts, MIN(e."ts") AS started
        FROM "Event" e
        JOIN "UserDay" u ON u."projectId" = e."projectId" AND u."anonymousId" = e."anonymousId"
          AND u."day" = date_trunc('day', e."ts")
        WHERE e."projectId" = ${projectId} AND e."ts" >= ${from} AND e."ts" < ${end}
          AND ${ruleCondition(ruleOf(ordered[0]!))} AND ${filterWhere(scope.filters, "u")}
        GROUP BY 1`
        : Prisma.sql`
        SELECT e."anonymousId" AS visitor, MIN(e."ts") AS ts, MIN(e."ts") AS started
        FROM "Event" e
        WHERE e."projectId" = ${projectId} AND e."ts" >= ${from} AND e."ts" < ${end}
          AND ${ruleCondition(ruleOf(ordered[0]!))}
        GROUP BY 1`;
    const steps = [Prisma.sql`s1 AS (${first})`];
    for (let index = 1; index < ordered.length; index += 1) {
        steps.push(Prisma.sql`${Prisma.raw(`s${index + 1}`)} AS (
      SELECT p.visitor, MIN(e."ts") AS ts, p.started
      FROM ${Prisma.raw(`s${index}`)} p
      JOIN "Event" e ON e."projectId" = ${projectId} AND e."anonymousId" = p.visitor
      WHERE e."ts" > p.ts AND e."ts" <= p.started + ${FUNNEL_WINDOWS[window]} * interval '1 millisecond'
        AND e."ts" < ${end} AND ${ruleCondition(ruleOf(ordered[index]!))}
      GROUP BY p.visitor, p.started)`);
    }
    const counts = Prisma.join(
        ordered.map(
            (_, index) => Prisma.sql`(SELECT COUNT(*) FROM ${Prisma.raw(`s${index + 1}`)})`,
        ),
        ", ",
    );
    const [row] = await prisma.$queryRaw<{ counts: bigint[] }[]>(Prisma.sql`
    WITH ${Prisma.join(steps, ", ")}
    SELECT ARRAY[${counts}] AS counts
  `);

    return {
        steps: ordered.map((goal, index) => {
            const visitors = Number(row?.counts[index] ?? 0n);
            const withheld = visitors > 0 && visitors < WITHHELD_BELOW;
            return {
                goalId: goal.id,
                name: goal.name,
                visitors: withheld ? null : visitors,
                withheld,
            };
        }),
        window,
        from: isoDay(from),
    };
}
