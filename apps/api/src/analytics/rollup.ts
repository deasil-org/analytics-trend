import { LIMITS } from "@analyticstrend/event-schema";
import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { RESERVED_LABELS } from "../collect/source.ts";
import { rollUpGoals } from "../goals/rollup.ts";
import { rollUpWebsiteVisits } from "../visits/rollup.ts";
import { ENGAGEMENT_EVENT, notSignal } from "../visits/signal.ts";

type RollupOptions = {
    now?: Date;
    recomputeDays?: number;
    rawRetentionDays?: number;
    dimensionCap?: number;
    // Limits every part of the run — counts, dimensions and the prune — to these
    // projects. The hourly job never sets it; the repair command does, so that
    // repairing one site neither recomputes nor prunes anybody else's data.
    projectIds?: string[];
};

function utcDayOf(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

// How many recent days runRollup recomputes on each run.
//
// Derived from the wire contract rather than chosen, because the rollup must
// cover every day the wire contract will accept an event for. validateBatch
// accepts any timestamp within MAX_CLOCK_SKEW_MS of now, so an event can be
// persisted with a ts that far in the past — a laptop that was offline for
// four days, a service worker the browser suspended, a client with a skewed
// clock. All three are exactly who the durable queue exists to serve. A
// window shorter than the acceptance window means those events are written to
// Event, never summarised into DailyEventCount, and therefore invisible to
// getTopEvents forever — while the visitor series, which reads UserDay
// written at ingest, still shows the user active on that day. After the
// 90-day raw prune it is unrecoverable.
//
// Ceiling to whole days because the skew is a duration and the rollup's unit
// is a UTC day. Then +2, and the second of those is the one worth explaining.
//
// The first covers the calendar edge: the oldest acceptable timestamp can land
// on the day before the one the ceiling names, because an event at the far
// edge of the window stamped just after midnight UTC belongs to a day whose
// start is MAX_CLOCK_SKEW_MS plus almost another day behind now.
//
// The second covers rollup latency, which the first does not. Coverage has to
// hold measured from the moment of INGEST, but the window is evaluated at the
// moment the rollup RUNS, and those differ by up to one scheduling interval.
// With +1 and an hourly schedule, an event ingested at 23:30 UTC with a
// timestamp near the edge of the acceptance window needs a rollup before
// midnight; the next run is at 00:00, by which time the window has rolled
// forward a day and permanently stepped over it. That is the same invisible
// loss this constant exists to prevent, just in a narrower band. One extra
// recomputed day out of nine buys immunity to any rollup latency under 24
// hours, which is far more headroom than the hourly schedule needs.
//
// Exported because the cardinality cap (collect/cardinality.ts) uses the same
// window to look back at raw events for names this job has not yet
// summarised. Deriving it here rather than hardcoding is what stops the two
// drifting from the acceptance window again.
export const ROLLUP_RECOMPUTE_DAYS = Math.ceil(LIMITS.MAX_CLOCK_SKEW_MS / 86_400_000) + 2;

// Postgres caps a single statement at 65535 bind parameters, and each row of
// the upsert below binds 4 (projectId, day, name, count). 4000 rows per
// chunk (16000 parameters) sits well under the ~16383-row boundary the limit
// implies, leaving margin for a future column without recomputing the
// arithmetic.
// Days after which a user-day's version time is cleared: the contract's
// 7 days of clock skew, and one more.
const VERSION_TIME_DAYS = 8;

/**
 * Clears the version time on every user-day before `settled`. A version's
 * time falls within its own day, so "before the day" and "before the time"
 * are one test, and it reads the appVersionAt index rather than every
 * user-day: this runs hourly across all projects.
 */
export function clearVersionTimesSql(settled: Date, projectIds?: string[]): Prisma.Sql {
    return Prisma.sql`
    UPDATE "UserDay" SET "appVersionAt" = NULL
    WHERE "appVersionAt" < ${settled}
    ${projectIds ? Prisma.sql`AND "projectId" IN (${Prisma.join(projectIds)})` : Prisma.empty}
  `;
}
const UPSERT_CHUNK_SIZE = 4000;

// How many values each project, day, event and dimension keeps before the rest
// fold into "(other)". Without a cap, a site whose links carry a campaign per
// email would grow DailyDimension without bound.
export const DIMENSION_CAP = 1000;

// Serialises the dimension pass across overlapping runs. The pass deletes rows
// that are no longer true, and two runs over different snapshots could each
// delete what the other had just written.
export const DIMENSION_PASS_LOCK = 734_201;

// One day of DailyDimension, for every web project, in one statement.
//
// Each event is attributed to its visitor-day's channel, source and campaign.
// The join to UserDay is a LEFT JOIN so an event with no visitor-day still
// counts, under (not set) — which is what makes every dimension's event totals
// reconcile exactly with DailyEventCount. A stored "(other)" is read as
// (not set) so it can never collide with the fold row.
//
// Rows no longer in the result are deleted, not just left alone, because a
// visitor-day upgraded from (direct) to a real source by a later event moves
// its events from one value to another, and an upsert alone would leave the
// old row holding numbers that no longer exist. The delete is confined to
// projects with events that day, so it only ever touches rows this statement
// has just recomputed.
//
// Extension projects are skipped: an extension has no sources, and a
// (not set) row for every event name of every extension would be pure waste.
async function rollUpDimensions(
    day: Date,
    nextDay: Date,
    cap: number,
    projectIds: string[] | undefined,
): Promise<void> {
    const scope = projectIds
        ? Prisma.sql`AND e."projectId" IN (${Prisma.join(projectIds)})`
        : Prisma.empty;
    await prisma.$transaction(
        async (tx) => {
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(${DIMENSION_PASS_LOCK})`;
            await tx.$executeRaw`
        WITH base AS (
          SELECT e."projectId", e."name", d."dimension",
                 COALESCE(NULLIF(CASE d."dimension"
                                   WHEN 'channel' THEN u."channel"
                                   WHEN 'source' THEN u."source"
                                   ELSE u."campaign" END, '(other)'), '(not set)') AS "value",
                 COUNT(*)::int AS "events",
                 COUNT(DISTINCT e."anonymousId")::int AS "visitors"
          FROM "Event" e
          JOIN "Project" p ON p."id" = e."projectId" AND p."kind" = 'web'
          LEFT JOIN "UserDay" u
            ON u."projectId" = e."projectId" AND u."anonymousId" = e."anonymousId" AND u."day" = ${day}
          CROSS JOIN (VALUES ('channel'), ('source'), ('campaign')) AS d("dimension")
          WHERE e."ts" >= ${day} AND e."ts" < ${nextDay} AND ${notSignal("e")} ${scope}
          GROUP BY 1, 2, 3, 4
          UNION ALL
          -- Page views per path. The path is untrusted
          -- input: one that is not a path at all, a reserved label among
          -- them, is filed under (not set), and a long one is clipped as the
          -- SDK clips it.
          SELECT e."projectId", e."name", 'path',
                 CASE WHEN e."props"->>'$path' LIKE '/%'
                   THEN LEFT(e."props"->>'$path', ${LIMITS.MAX_CAPTURED_PATH_LENGTH}::int)
                   ELSE '(not set)' END,
                 COUNT(*)::int,
                 COUNT(DISTINCT e."anonymousId")::int
          FROM "Event" e
          JOIN "Project" p ON p."id" = e."projectId" AND p."kind" = 'web'
          WHERE e."ts" >= ${day} AND e."ts" < ${nextDay} AND e."name" = 'page_view' ${scope}
          GROUP BY 1, 2, 3, 4
          UNION ALL
          -- Screen views per screen, as page views per path:
          -- a name that is no string, empty, or a reserved label is filed
          -- under (not set), and a long one is clipped as a path is.
          SELECT e."projectId", e."name", 'screen',
                 CASE WHEN jsonb_typeof(e."props"->'$screen') = 'string' AND e."props"->>'$screen' <> ''
                        AND lower(e."props"->>'$screen') NOT IN (${Prisma.join([...RESERVED_LABELS])})
                   THEN LEFT(e."props"->>'$screen', ${LIMITS.MAX_CAPTURED_PATH_LENGTH}::int)
                   ELSE '(not set)' END,
                 COUNT(*)::int,
                 COUNT(DISTINCT e."anonymousId")::int
          FROM "Event" e
          JOIN "Project" p ON p."id" = e."projectId" AND p."kind" IN ('web', 'app')
          WHERE e."ts" >= ${day} AND e."ts" < ${nextDay} AND e."name" = 'screen_view' ${scope}
          GROUP BY 1, 2, 3, 4
        ),
        ranked AS (
          SELECT *, ROW_NUMBER() OVER (
            PARTITION BY "projectId", "name", "dimension" ORDER BY "events" DESC, "value"
          ) AS rn
          FROM base
        ),
        fresh AS (
          SELECT "projectId", "name", "dimension", "value", "events", "visitors"
          FROM ranked WHERE rn <= ${cap}::int
          UNION ALL
          SELECT "projectId", "name", "dimension", '(other)', SUM("events")::int, NULL::int
          FROM ranked WHERE rn > ${cap}::int
          GROUP BY 1, 2, 3
        ),
        upserted AS (
          INSERT INTO "DailyDimension" ("projectId", "day", "name", "dimension", "value", "events", "visitors")
          SELECT "projectId", ${day}, "name", "dimension", "value", "events", "visitors" FROM fresh
          ON CONFLICT ("projectId", "day", "name", "dimension", "value")
          DO UPDATE SET "events" = EXCLUDED."events", "visitors" = EXCLUDED."visitors"
        )
        DELETE FROM "DailyDimension" dd
        WHERE dd."day" = ${day}
          AND dd."dimension" IN ('channel', 'source', 'campaign', 'path')
          AND dd."projectId" IN (SELECT "projectId" FROM base)
          AND NOT EXISTS (
            SELECT 1 FROM fresh f
            WHERE f."projectId" = dd."projectId" AND f."name" = dd."name"
              AND f."dimension" = dd."dimension" AND f."value" = dd."value"
          )
      `;
        },
        // A busy day across every web project can outlast Prisma's five-second
        // default for an interactive transaction.
        { timeout: 60_000 },
    );
}

// Recomputes recent days rather than accumulating, which makes the job
// idempotent: a crashed or double-scheduled run produces the same numbers.
// Each day's counts are upserted atomically per row, so a doubled or
// overlapping run recomputes the same values and cannot error — nothing is
// ever transiently absent, unlike a delete-then-insert.
// How long an origin is remembered after it was last seen.
export const ORIGIN_RETENTION_DAYS = 30;

// How long the record of sent email is kept.
export const EMAIL_LOG_RETENTION_DAYS = 90;

// How long raw events are kept, and how long an event name keeps its place in
// a project's list of names after it was last sent.
export const RAW_RETENTION_DAYS = 90;

export async function runRollup(
    options: RollupOptions = {},
): Promise<{ daysRecomputed: number; eventsPruned: number }> {
    const now = options.now ?? new Date();
    const recomputeDays = options.recomputeDays ?? ROLLUP_RECOMPUTE_DAYS;
    const rawRetentionDays = options.rawRetentionDays ?? RAW_RETENTION_DAYS;
    const dimensionCap = options.dimensionCap ?? DIMENSION_CAP;
    const { projectIds } = options;
    const inScope = projectIds ? { projectId: { in: projectIds } } : {};
    // An empty scope is nothing to do, not "everything" — and IN () is not SQL.
    if (projectIds?.length === 0) return { daysRecomputed: 0, eventsPruned: 0 };

    const today = utcDayOf(now);

    for (let offset = 0; offset < recomputeDays; offset += 1) {
        const day = new Date(today.getTime() - offset * 86_400_000);
        const nextDay = new Date(day.getTime() + 86_400_000);

        const counts = await prisma.event.groupBy({
            by: ["projectId", "name"],
            // The SDK's visible-time signal is no event of the site's.
            where: { ts: { gte: day, lt: nextDay }, name: { not: ENGAGEMENT_EVENT }, ...inScope },
            _count: { _all: true },
        });

        // A real upsert rather than delete-then-insert. The delete-then-insert
        // form is not concurrency-safe even inside a transaction: on a fresh day
        // neither delete takes a lock, and on a populated day the blocked delete
        // re-checks only its own target tuple and never sees the row the other
        // run just committed — so both inserts collide. ON CONFLICT resolves that
        // in one atomic statement, and leaves no window where a day's rows are
        // missing to a concurrent reader.
        //
        // Chunked because counts spans every project for the day, so it can grow
        // past what a single statement is allowed to bind (see UPSERT_CHUNK_SIZE).
        // Each chunk's upsert is independently atomic and
        // idempotent, so chunking introduces no partial-state risk — a chunk
        // that has landed is simply correct regardless of the others.
        for (let start = 0; start < counts.length; start += UPSERT_CHUNK_SIZE) {
            const chunk = counts.slice(start, start + UPSERT_CHUNK_SIZE);
            const values = chunk.map(
                (row) => Prisma.sql`(${row.projectId}, ${day}, ${row.name}, ${row._count._all})`,
            );

            await prisma.$executeRaw`
        INSERT INTO "DailyEventCount" ("projectId", "day", "name", "count")
        VALUES ${Prisma.join(values)}
        ON CONFLICT ("projectId", "day", "name")
        DO UPDATE SET "count" = EXCLUDED."count"
      `;
        }

        // Written in its own statement rather than folded into the counts above:
        // no chunking is needed, because the value space is capped per day and the
        // rows never cross the wire — Postgres computes and writes them itself.
        await rollUpDimensions(day, nextDay, dimensionCap, projectIds);
        // Goals already filled. One still waiting
        // is left to its own fill.
        await rollUpGoals(day, nextDay, dimensionCap, projectIds ? { projectIds } : {});
    }

    // Visits, once for the whole window rather than per day: forming them reads
    // a day either side, which per-day runs would read three times over. A
    // failure here must not skip the prune below, which privacy promise 1.9
    // depends on, so it is held and thrown once the run's other work is done.
    const oldest = new Date(today.getTime() - (recomputeDays - 1) * 86_400_000);
    let visitsFailure: unknown = null;
    try {
        await rollUpWebsiteVisits(
            oldest,
            new Date(today.getTime() + 86_400_000),
            dimensionCap,
            projectIds,
        );
    } catch (error) {
        visitsFailure = error;
    }

    const cutoff = new Date(today.getTime() - rawRetentionDays * 86_400_000);
    const pruned = await prisma.event.deleteMany({ where: { ts: { lt: cutoff }, ...inScope } });

    // A day's version time is needed only while a batch for that day can
    // still arrive, which the contract bounds at 7 days of clock skew: after
    // that it is cleared, so no time of activity outlives the raw events
    //. The version itself stays.
    await prisma.$executeRaw(
        clearVersionTimesSql(
            new Date(today.getTime() - VERSION_TIME_DAYS * 86_400_000),
            projectIds,
        ),
    );

    // Where events came from is about recent traffic only, so an origin not seen for a while is forgotten.
    await prisma.projectOrigin.deleteMany({
        where: {
            lastSeenAt: { lt: new Date(now.getTime() - ORIGIN_RETENTION_DAYS * 86_400_000) },
            ...inScope,
        },
    });

    // The email record is about logins, not projects, so only the full hourly
    // run prunes it.
    if (!projectIds) {
        // A finished day's visitor-hash secret (collect/day-visitor.ts): the
        // next day's first batch deletes it too, but a quiet site may send
        // none for hours. Privacy promise 1.2.
        await prisma.daySecret.deleteMany({ where: { day: { lt: today } } });
        // The return emails' records: sends after 90
        // days, and silences 90 days after they ended. A silence still open is kept.
        const ninetyDaysAgo = new Date(now.getTime() - 90 * 86_400_000);
        await prisma.reportSend.deleteMany({ where: { sentAt: { lt: ninetyDaysAgo } } });
        await prisma.projectSilence.deleteMany({ where: { recoveredAt: { lt: ninetyDaysAgo } } });
        await prisma.emailLog.deleteMany({
            where: {
                createdAt: { lt: new Date(now.getTime() - EMAIL_LOG_RETENTION_DAYS * 86_400_000) },
            },
        });
    }

    if (visitsFailure !== null) throw visitsFailure;
    return { daysRecomputed: recomputeDays, eventsPruned: pruned.count };
}
