import { Prisma, type Goal } from "@prisma/client";
import { coverageStart, filterWhere, isoDay, type Scope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { ruleCondition, ruleOf } from "../goals/rule.ts";
import { notSignal } from "../visits/signal.ts";
import {
    buildJourney,
    DEPTH_DEFAULT,
    type Journey,
    type JourneyMode,
    type VisitGroup,
} from "./build.ts";

// Journeys counted from the raw events held: one
// statement turns a project's events into visits, finds each visit's anchor
// and groups the visits by their five steps. Only those groups leave the
// database; buildJourney turns them into totals, withholding below 5. How
// deep, how many rows and which steps to leave out are the reader's.

export type JourneyOptions = {
    mode: JourneyMode;
    anchor?: { step: string } | { goal: Goal };
    through: (string | null)[];
    pagesOnly: boolean;
    // What "views only" keeps: a website's page views, or an app's screen views.
    // Page views when not said.
    viewKind?: "page" | "screen";
    depth?: number;
    rows?: number;
    hide?: string[];
};

const MAX_STEP = 200;
const DAY_MS = 86_400_000;
// A visit ends after this long with nothing.
const VISIT_GAP = Prisma.raw("interval '30 minutes'");

// What a step is called: a page view's path, a screen view's screen, any
// other event's name.
const STEP = Prisma.sql`CASE WHEN e."name" = 'page_view' THEN left(e."props"->>'$path', ${MAX_STEP})
  WHEN e."name" = 'screen_view' THEN left(NULLIF(e."props"->>'$screen', ''), ${MAX_STEP})
  ELSE left(e."name", ${MAX_STEP}) END`;

function hitOf(options: JourneyOptions): Prisma.Sql {
    const anchor = options.anchor;
    if (options.mode === "entry" || !anchor) return Prisma.sql`FALSE`;
    if ("goal" in anchor) return ruleCondition(ruleOf(anchor.goal), "e");
    return Prisma.sql`(${STEP}) = ${anchor.step.slice(0, MAX_STEP)}`;
}

// A hidden step is part of its visit, so it still keeps a visit going and
// still marks where it began, but it is no step: it is left out before steps
// are numbered, so the next one moves up and the repeats it leaves merge.
function hidden(options: JourneyOptions): Prisma.Sql {
    if (!options.hide?.length) return Prisma.sql`FALSE`;
    return Prisma.sql`(${STEP}) IN (${Prisma.join(options.hide.map((step) => step.slice(0, MAX_STEP)))})`;
}

type Row = Record<string, string | null | bigint>;

export async function journeyGroups(
    projectId: string,
    scope: Scope,
    options: JourneyOptions,
    now: Date,
): Promise<VisitGroup[]> {
    const query = journeySql(projectId, scope, options, now);
    if (!query) return [];
    const depth = options.depth ?? DEPTH_DEFAULT;
    const rows = await prisma.$queryRaw<Row[]>(query);
    return rows.map((row) => ({
        steps: Array.from(
            { length: depth },
            (_, index) => (row[`s${index + 1}`] as string | null) ?? null,
        ),
        visits: Number(row.visits),
    }));
}

/** The statement journeyGroups runs, or null when the range holds no raw events. */
export function journeySql(
    projectId: string,
    scope: Scope,
    options: JourneyOptions,
    now: Date,
): Prisma.Sql | null {
    const earliest = coverageStart(now);
    const from = scope.from > earliest ? scope.from : earliest;
    const end = new Date(scope.to.getTime() + DAY_MS);
    if (from >= end) return null;
    // Visits are found from a day earlier, so one begun before the range is
    // seen to begin there and left out, rather than counted from midnight.
    const lookback = new Date(from.getTime() - DAY_MS);

    const filtered = scope.filters.length > 0;
    const depth = options.depth ?? DEPTH_DEFAULT;
    // Column k is the step k after the anchor, or for "before" the step k
    // before it, laid out so the anchor is the last column.
    const [low, offset] = options.mode === "before" ? [-(depth - 1), depth - 1] : [0, 0];
    const pivot = Prisma.join(
        Array.from(
            { length: depth },
            (_, index) =>
                Prisma.sql`MAX(c.step) FILTER (WHERE c.col = ${index}) AS ${Prisma.raw(`s${index + 1}`)}`,
        ),
        ", ",
    );

    // Every window runs over one visitor's events in time order, so the rows
    // are sorted once (timed: joining visits back to their rows
    // cost four times as much). Each row carries its visit's start, so a visit
    // is kept or dropped without a join, and the filters join the visitor-day
    // once per visit, at the end.
    const columns = Prisma.raw(
        Array.from({ length: depth }, (_, index) => `s${index + 1}`).join(", "),
    );
    const groupBy = Prisma.raw(
        Array.from({ length: depth }, (_, index) => String(index + 1)).join(", "),
    );
    return Prisma.sql`
    WITH ev AS (
      SELECT e."anonymousId" AS a, e."ts" AS ts, ${STEP} AS step, e."name" = 'page_view' AS page, ${hitOf(options)} AS hit, ${hidden(options)} AS gone
      FROM "Event" e
      WHERE e."projectId" = ${projectId} AND e."ts" >= ${lookback} AND e."ts" < ${end}
        AND ${STEP} IS NOT NULL AND ${notSignal("e")} ${options.pagesOnly ? Prisma.sql`AND e."name" = ${options.viewKind === "screen" ? "screen_view" : "page_view"}` : Prisma.empty}
    ),
    split AS (
      SELECT *,
        CASE WHEN lag(ts) OVER w IS NULL OR ts - lag(ts) OVER w > ${VISIT_GAP} THEN 1 ELSE 0 END AS starts,
        lag(step) OVER w AS before
      FROM ev WINDOW w AS (PARTITION BY a ORDER BY ts)
    ),
    visits AS (
      SELECT *, SUM(starts) OVER w AS v, MAX(CASE WHEN starts = 1 THEN ts END) OVER w AS began
      FROM split WINDOW w AS (PARTITION BY a ORDER BY ts ROWS UNBOUNDED PRECEDING)
    ),
    kept AS (
      -- The step before, in the same visit. With nothing hidden that is the
      -- row before, already at hand; with steps hidden, the one before among
      -- those kept, which costs one more pass, so only then.
      SELECT *, ${options.hide?.length ? Prisma.sql`lag(step) OVER (PARTITION BY a, v ORDER BY ts)` : Prisma.sql`CASE WHEN starts = 1 THEN NULL ELSE before END`} AS prev
      FROM visits
      WHERE NOT gone AND began >= ${from} AND began < ${end}
    ),
    numbered AS (
      SELECT a, v, began, step, hit, ROW_NUMBER() OVER (PARTITION BY a, v ORDER BY ts) AS n
      FROM kept
      -- A repeat merges into the step before it in the same visit.
      WHERE prev IS DISTINCT FROM step
    ),
    anchored AS (
      SELECT *, ${options.mode === "entry" ? Prisma.sql`1` : Prisma.sql`MIN(n) FILTER (WHERE hit) OVER (PARTITION BY a, v)`} AS at
      FROM numbered
    ),
    c AS (
      SELECT a, v, began, n - at + ${offset} AS col, step FROM anchored
      WHERE at IS NOT NULL AND n - at BETWEEN ${low} AND ${low + depth - 1}
    ),
    laid AS (SELECT c.a, MIN(c.began) AS began, ${pivot} FROM c GROUP BY c.a, c.v)
    SELECT ${columns}, COUNT(*) AS visits FROM laid
    ${filtered ? Prisma.sql`JOIN "UserDay" u ON u."projectId" = ${projectId} AND u."anonymousId" = laid.a AND u."day" = date_trunc('day', laid.began) WHERE ${filterWhere(scope.filters, "u")}` : Prisma.empty}
    GROUP BY ${groupBy}
  `;
}

// Counting takes about half a second per 100,000 events in the range (Task
// 3's timing check), and choosing steps in a journey only regroups visits
// already counted. So a journey's groups are kept for two minutes, keyed by
// everything but the choices and the rows: following a path through the
// diagram, or showing more rows, counts nothing again. In this process only, and small, as the API runs as one.
const CACHE_MS = 2 * 60_000;
const CACHE_MAX = 200;
const cache = new Map<string, { at: number; groups: Promise<VisitGroup[]> }>();

export function clearJourneyCache(): void {
    cache.clear();
}

function cacheKey(projectId: string, scope: Scope, options: JourneyOptions): string {
    const anchor = !options.anchor
        ? null
        : "goal" in options.anchor
          ? ruleOf(options.anchor.goal)
          : options.anchor.step;
    return JSON.stringify([
        projectId,
        isoDay(scope.from),
        isoDay(scope.to),
        scope.filters,
        options.mode,
        anchor,
        options.pagesOnly,
        options.viewKind ?? "page",
        options.depth ?? DEPTH_DEFAULT,
        [...(options.hide ?? [])].sort(),
    ]);
}

function cachedGroups(
    projectId: string,
    scope: Scope,
    options: JourneyOptions,
    now: Date,
): Promise<VisitGroup[]> {
    const key = cacheKey(projectId, scope, options);
    const held = cache.get(key);
    if (held && now.getTime() - held.at < CACHE_MS) return held.groups;
    const groups = journeyGroups(projectId, scope, options, now);
    // A failed count is not kept: the next request tries again.
    groups.catch(() => cache.delete(key));
    cache.delete(key);
    cache.set(key, { at: now.getTime(), groups });
    while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
    return groups;
}

export async function countJourney(
    projectId: string,
    scope: Scope,
    options: JourneyOptions,
    now: Date,
): Promise<Journey & { from: string }> {
    const earliest = coverageStart(now);
    const from = scope.from > earliest ? scope.from : earliest;
    const groups = await cachedGroups(projectId, scope, options, now);
    return {
        ...buildJourney(groups, options.mode, options.through, {
            depth: options.depth,
            rows: options.rows,
        }),
        from: isoDay(from),
    };
}
