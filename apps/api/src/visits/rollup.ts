import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { visitRowsSql } from "./form.ts";

// DailyVisit from the raw events: every website's visits
// begun in [from, end), summed per day for the site and per dimension value,
// each visit taking its start day's visitor-day channel, source, campaign tags and
// referring site, and its own landing page. Recomputed, not accumulated, like
// the other rollups: rows no longer true are deleted, so a later event that
// upgrades a visitor-day's source moves its visits.

// Serialises the pass across overlapping runs, as DIMENSION_PASS_LOCK does.
export const VISIT_PASS_LOCK = 734_202;

// A visitor-day's value as the other rollups store it: (not set) when
// unknown, and a stored "(other)" never passing for the fold row.
const valueOf = (column: string) =>
    Prisma.raw(`COALESCE(NULLIF(u."${column}", '(other)'), '(not set)')`);

export async function rollUpVisits(
    from: Date,
    end: Date,
    cap: number,
    projectIds?: string[],
): Promise<void> {
    // An empty scope is nothing to do, not "everything" — and IN () is not SQL.
    if (projectIds?.length === 0) return;
    const only = projectIds ? Prisma.sql`AND p."id" IN (${Prisma.join(projectIds)})` : Prisma.empty;
    await prisma.$transaction(
        async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VISIT_PASS_LOCK})`;
            await tx.$executeRaw`
        WITH v AS (${visitRowsSql({ webProjects: true, ...(projectIds ? { projectIds } : {}) }, from, end)}),
        base AS (
          SELECT v."projectId", v.day, d.dimension,
            CASE d.dimension
              WHEN 'all' THEN ''
              WHEN 'channel' THEN ${valueOf("channel")}
              WHEN 'source' THEN ${valueOf("source")}
              WHEN 'campaign' THEN ${valueOf("campaign")}
              WHEN 'medium' THEN ${valueOf("medium")}
              WHEN 'content' THEN ${valueOf("content")}
              WHEN 'term' THEN ${valueOf("term")}
              WHEN 'referrer' THEN ${valueOf("referrer")}
              ELSE COALESCE(NULLIF(v.landing, '(other)'), '(not set)') END AS value,
            COUNT(*)::int AS visits,
            (COUNT(*) FILTER (WHERE v.bounced))::int AS bounces,
            SUM(v.seconds)::bigint AS seconds
          FROM v
          LEFT JOIN "UserDay" u ON u."projectId" = v."projectId" AND u."anonymousId" = v.a AND u."day" = v.day
          CROSS JOIN (VALUES ('all'), ('channel'), ('source'), ('campaign'), ('medium'), ('content'), ('term'),
            ('referrer'), ('landing')) AS d(dimension)
          GROUP BY 1, 2, 3, 4
        ),
        ranked AS (
          SELECT *, ROW_NUMBER() OVER (PARTITION BY "projectId", day, dimension ORDER BY visits DESC, value) AS rn
          FROM base
        ),
        fresh AS (
          SELECT "projectId", day, dimension, value, visits, bounces, seconds FROM ranked WHERE rn <= ${cap}::int
          UNION ALL
          SELECT "projectId", day, dimension, '(other)', SUM(visits)::int, SUM(bounces)::int, SUM(seconds)::bigint
          FROM ranked WHERE rn > ${cap}::int
          GROUP BY 1, 2, 3
        ),
        upserted AS (
          INSERT INTO "DailyVisit" ("projectId", "day", "dimension", "value", "visits", "bounces", "seconds")
          SELECT "projectId", day, dimension, value, visits, bounces, seconds FROM fresh
          ON CONFLICT ("projectId", "day", "dimension", "value")
          DO UPDATE SET "visits" = EXCLUDED."visits", "bounces" = EXCLUDED."bounces", "seconds" = EXCLUDED."seconds"
        )
        DELETE FROM "DailyVisit" dv
        WHERE dv."day" >= ${from} AND dv."day" < ${end}
          AND dv."projectId" IN (SELECT p."id" FROM "Project" p WHERE p."kind" = 'web' ${only})
          AND NOT EXISTS (
            SELECT 1 FROM fresh f
            WHERE f."projectId" = dv."projectId" AND f.day = dv."day" AND f.dimension = dv."dimension" AND f.value = dv."value"
          )
      `;
        },
        // Up to 90 days of every website's events, for the backfill.
        { timeout: 600_000 },
    );
}

/**
 * The hourly pass: every website's visits in [from, end), one website at a
 * time (visits final review). Each statement then reads one site's events,
 * so the busiest site cannot hold one long transaction over all the others.
 */
export async function rollUpWebsiteVisits(
    from: Date,
    end: Date,
    cap: number,
    projectIds?: string[],
): Promise<void> {
    const sites = await prisma.project.findMany({
        where: { kind: "web", ...(projectIds ? { id: { in: projectIds } } : {}) },
        select: { id: true },
    });
    for (const { id } of sites) await rollUpVisits(from, end, cap, [id]);
}
