import { LIMITS } from "@analyticstrend/event-schema";
import { Prisma } from "@prisma/client";
import { ENGAGEMENT_EVENT } from "./signal.ts";

// Visits from raw events: one statement, used by the
// rollup, the backfill and filtered reads alike, so the three cannot drift.
//
// A visit is one visitor's events until 30 minutes pass with nothing, the
// rule Journeys uses. A page_engagement signal never starts or splits one: it
// joins the visit of the latest other event before it, so a long read sent as
// one signal on leaving stays one visit. A visit's duration is the sum of its
// signals' visible time, or without any, its first to last event; it is a
// bounce with at most one page view, no other event, and under 10 seconds
// visible when that is known.

export const VISIT_GAP_MINUTES = 30;
export const BOUNCE_UNDER_MS = 10_000;
const DAY_MS = 86_400_000;
const GAP = Prisma.raw(`interval '${VISIT_GAP_MINUTES} minutes'`);

/** Whose events: one project, or every website (the rollup), optionally only some. */
export type VisitSource = { projectId: string } | { webProjects: true; projectIds?: string[] };

function whose(source: VisitSource): Prisma.Sql {
    if ("projectId" in source) return Prisma.sql`e."projectId" = ${source.projectId}`;
    const only = source.projectIds
        ? Prisma.sql`AND p."id" IN (${Prisma.join(source.projectIds)})`
        : Prisma.empty;
    return Prisma.sql`e."projectId" IN (SELECT p."id" FROM "Project" p WHERE p."kind" = 'web' ${only})`;
}

/**
 * One row per visit begun in [from, end): "projectId", a, began, day (UTC
 * midnight of began), landing, seconds and bounced. Events are read from a
 * day earlier, so a visit begun before `from` is seen to begin there and left
 * out, and to a day later, so a visit running past `end` is counted whole.
 */
export function visitRowsSql(source: VisitSource, from: Date, end: Date): Prisma.Sql {
    const lookback = new Date(from.getTime() - DAY_MS);
    const until = new Date(end.getTime() + DAY_MS);
    return Prisma.sql`
    SELECT "projectId", a, began, date_trunc('day', began) AS day, landing,
      (CASE WHEN timed > 0 THEN FLOOR(ms / 1000) ELSE FLOOR(EXTRACT(EPOCH FROM (last_at - began))) END)::bigint AS seconds,
      (pages <= 1 AND others = 0 AND (timed = 0 OR ms < ${BOUNCE_UNDER_MS})) AS bounced
    FROM (
      SELECT "projectId", a, v,
        MIN(ts) FILTER (WHERE NOT signal) AS began,
        MAX(ts) FILTER (WHERE NOT signal) AS last_at,
        COUNT(*) FILTER (WHERE page) AS pages,
        COUNT(*) FILTER (WHERE NOT page AND NOT signal) AS others,
        -- Only a signal that says how long counts as timing the visit: one
        -- with no valid $engaged_ms, from a site's own old event of that
        -- name, leaves the visit timed by its events (visits final review).
        COUNT(*) FILTER (WHERE signal AND ms > 0) AS timed,
        COALESCE(SUM(ms), 0) AS ms,
        (array_agg(path ORDER BY ts, id) FILTER (WHERE page))[1] AS landing
      FROM (
        SELECT *, SUM(starts) OVER (PARTITION BY "projectId", a ORDER BY ts, id ROWS UNBOUNDED PRECEDING) AS v
        FROM (
          SELECT *, CASE WHEN signal THEN 0 WHEN prev_at IS NULL OR ts - prev_at > ${GAP} THEN 1 ELSE 0 END AS starts
          FROM (
            SELECT e."id" AS id, e."projectId", e."anonymousId" AS a, e."ts" AS ts,
              e."name" = ${ENGAGEMENT_EVENT} AS signal,
              e."name" = 'page_view' AS page,
              CASE WHEN e."name" = 'page_view' AND e."props"->>'$path' LIKE '/%'
                THEN LEFT(e."props"->>'$path', ${LIMITS.MAX_CAPTURED_PATH_LENGTH}::int) END AS path,
              CASE WHEN e."name" = ${ENGAGEMENT_EVENT} AND jsonb_typeof(e."props"->'$engaged_ms') = 'number'
                THEN LEAST(GREATEST((e."props"->>'$engaged_ms')::numeric, 0), ${LIMITS.MAX_ENGAGED_MS}) ELSE 0 END AS ms,
              -- The latest other event before this one: what a visit's gap is
              -- measured from, which a signal never resets.
              MAX(CASE WHEN e."name" <> ${ENGAGEMENT_EVENT} THEN e."ts" END) OVER (
                PARTITION BY e."projectId", e."anonymousId" ORDER BY e."ts", e."id"
                ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
              ) AS prev_at
            FROM "Event" e
            WHERE ${whose(source)} AND e."ts" >= ${lookback} AND e."ts" < ${until}
          ) marked
        ) started
      ) numbered
      -- Signals before any other event in the window belong to no visit.
      WHERE v > 0
      GROUP BY "projectId", a, v
    ) visits
    WHERE began >= ${from} AND began < ${end}`;
}
