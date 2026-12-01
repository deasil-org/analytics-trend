import { LIMITS } from "@analyticstrend/event-schema";
import { Prisma } from "@prisma/client";
import { RESERVED_LABELS } from "../collect/source.ts";
import { prisma } from "../db.ts";
import {
    importedByBucket,
    importedByValue,
    importedMark,
    mergeRanked,
    spansFor,
} from "../imports/read.ts";
import { BREAKDOWN_LIMIT, type Series, type SeriesPoint } from "./breakdown.ts";
import { rawEventsFrom } from "./event-counts.ts";
import {
    bucketLabel,
    bucketOf,
    bucketStarts,
    coverageStart,
    eventCoverage,
    isoDay,
    isPartial,
    type Bucket,
    type Days,
    type Scope,
} from "./scope.ts";

// The Pages report's top pages. Views come from the path
// rollup, which keeps every day, or from raw events under a filter, as event
// counts do. Visitors per page are distinct visitors, which cannot be summed
// across days, so they always come from raw events and cover the 90 days
// those are kept. Which pages a visitor saw is never kept longer than that.

export type PageRow = {
    path: string;
    views: number;
    previousViews: number | null;
    visitors: number | null;
};

export type PageCounts = {
    // visitors is null for the rollup's (other), whose pages are not known.
    rows: PageRow[];
    rest: { rows: number; views: number };
    // The first five pages' views, per bucket.
    series: Series;
    // The first day views are counted from, when a filter cuts the range.
    viewsFrom: string | null;
    // The first day visitors are counted from, when the range starts earlier.
    visitorsFrom: string | null;
};

const SERIES_LINES = 5;
const TRUNC: Record<Bucket, Prisma.Sql> = {
    day: Prisma.raw("'day'"),
    week: Prisma.raw("'week'"),
    month: Prisma.raw("'month'"),
};

// What is counted: a website's page views by path, or an app's screen views
// by screen. Each value as the rollup files it (rollup.ts):
// untrusted input, so anything that is not a path, or no screen name, is
// (not set), and a long one is clipped.
export type ViewKind = "page" | "screen";
const VIEWS: Record<ViewKind, { event: string; dimension: string; raw: Prisma.Sql }> = {
    page: {
        event: "page_view",
        dimension: "path",
        raw: Prisma.sql`(CASE WHEN e."props"->>'$path' LIKE '/%'
  THEN LEFT(e."props"->>'$path', ${LIMITS.MAX_CAPTURED_PATH_LENGTH}::int) ELSE '(not set)' END)`,
    },
    screen: {
        event: "screen_view",
        dimension: "screen",
        raw: Prisma.sql`(CASE WHEN jsonb_typeof(e."props"->'$screen') = 'string' AND e."props"->>'$screen' <> ''
    AND lower(e."props"->>'$screen') NOT IN (${Prisma.join([...RESERVED_LABELS])})
  THEN LEFT(e."props"->>'$screen', ${LIMITS.MAX_CAPTURED_PATH_LENGTH}::int) ELSE '(not set)' END)`,
    },
};

const DAY_MS = 86_400_000;

// Page or screen views over `days`: matched to their visitor-days under a
// filter, and read directly otherwise, as the rollup reads them.
function pageViewsFrom(projectId: string, scope: Scope, days: Days, kind: ViewKind): Prisma.Sql {
    const event = VIEWS[kind].event;
    if (scope.filters.length > 0)
        return Prisma.sql`${rawEventsFrom(projectId, scope.filters, days)} AND e."name" = ${event}`;
    return Prisma.sql`
    FROM "Event" e
    WHERE e."projectId" = ${projectId} AND e."ts" >= ${days.from} AND e."ts" < ${new Date(days.to.getTime() + DAY_MS)}
      AND e."name" = ${event}`;
}

type Source = {
    rows: (days: Days) => Prisma.Sql;
    path: Prisma.Sql;
    day: Prisma.Sql;
    views: Prisma.Sql;
};

function rollup(projectId: string, kind: ViewKind): Source {
    return {
        rows: (days) => Prisma.sql`
      FROM "DailyDimension" d
      WHERE d."projectId" = ${projectId} AND d."dimension" = ${VIEWS[kind].dimension} AND d."name" = ${VIEWS[kind].event}
        AND d."day" >= ${days.from} AND d."day" <= ${days.to}`,
        path: Prisma.raw(`d."value"`),
        day: Prisma.raw(`d."day"`),
        views: Prisma.raw(`SUM(d."events")`),
    };
}

function raw(projectId: string, scope: Scope, kind: ViewKind): Source {
    return {
        rows: (days) => pageViewsFrom(projectId, scope, days, kind),
        path: VIEWS[kind].raw,
        day: Prisma.raw(`date_trunc('day', e."ts")`),
        views: Prisma.raw(`COUNT(*)`),
    };
}

export async function getPageCounts(
    projectId: string,
    scope: Scope,
    now: Date,
    limit = BREAKDOWN_LIMIT,
    kind: ViewKind = "page",
): Promise<PageCounts> {
    const filtered = scope.filters.length > 0;
    const source = filtered ? raw(projectId, scope, kind) : rollup(projectId, kind);
    const RAW_VALUE = VIEWS[kind].raw;
    const bucket = bucketOf(scope);

    const window = coverageStart(now);
    const visitorDays: Days | null =
        window <= scope.to
            ? { from: scope.from > window ? scope.from : window, to: scope.to }
            : null;
    const visitorsFrom = scope.from < window ? isoDay(window) : null;

    const { covered, eventsFrom: viewsFrom } = eventCoverage(scope, now);
    if (!covered) {
        return {
            rows: [],
            rest: { rows: 0, views: 0 },
            series: { bucket, lines: [] },
            viewsFrom,
            visitorsFrom,
        };
    }
    // A previous period reaching past the window would read as a collapse.
    const previousDays =
        scope.previous && (!filtered || scope.previous.from >= window) ? scope.previous : null;

    // A website's imported page views and visitors per path.
    // With any, the own rows are read whole so the limit applies after adding.
    const spans = kind === "page" ? await spansFor(projectId, scope, scope.filters) : [];
    const imported = await importedByValue(projectId, spans, "path");
    const ownLimit = imported.size > 0 ? Prisma.empty : Prisma.sql`LIMIT ${limit}`;

    const [rows, totals] = await Promise.all([
        prisma.$queryRaw<{ path: string; views: bigint | number }[]>(Prisma.sql`
      SELECT ${source.path} COLLATE "C" AS path, ${source.views} AS views
      ${source.rows(covered)}
      GROUP BY 1
      ORDER BY views DESC, path ASC
      ${ownLimit}
    `),
        prisma.$queryRaw<{ paths: bigint; views: bigint | number | null }[]>(Prisma.sql`
      SELECT COUNT(DISTINCT ${source.path}) AS paths, ${source.views} AS views
      ${source.rows(covered)}
    `),
    ]);
    const merged = mergeRanked(
        rows.map((row) => ({ key: row.path, amount: Number(row.views) })),
        new Map([...imported].map(([path, totals]) => [path, totals.views])),
        limit,
    );
    const sent = merged.rows.map((row) => ({ path: row.key, views: row.amount }));
    const paths = sent.map((row) => row.path);

    const previous = new Map<string, number>();
    if (previousDays && paths.length > 0) {
        const before = await prisma.$queryRaw<
            { path: string; views: bigint | number }[]
        >(Prisma.sql`
      SELECT ${source.path} AS path, ${source.views} AS views
      ${source.rows(previousDays)} AND ${source.path} IN (${Prisma.join(paths)})
      GROUP BY 1
    `);
        for (const row of before) previous.set(row.path, Number(row.views));
        const earlier =
            kind === "page"
                ? await importedByValue(
                      projectId,
                      await spansFor(projectId, previousDays, scope.filters),
                      "path",
                      paths,
                  )
                : new Map();
        for (const [path, totals] of earlier)
            previous.set(path, (previous.get(path) ?? 0) + totals.views);
    }

    const visitors = new Map<string, number>();
    if (visitorDays && paths.length > 0) {
        const counted = await prisma.$queryRaw<{ path: string; visitors: bigint }[]>(Prisma.sql`
      SELECT ${RAW_VALUE} AS path, COUNT(DISTINCT e."anonymousId") AS visitors
      ${pageViewsFrom(projectId, scope, visitorDays, kind)}
        AND ${RAW_VALUE} IN (${Prisma.join(paths)})
      GROUP BY 1
    `);
        for (const row of counted) visitors.set(row.path, Number(row.visitors));
    }
    // Imported days' visitors per page: their daily totals added up.
    for (const path of paths) {
        const extra = imported.get(path)?.visitors;
        if (extra) visitors.set(path, (visitors.get(path) ?? 0) + extra);
    }

    const lines = paths.slice(0, SERIES_LINES);
    const points = new Map<string, number>();
    if (lines.length > 0) {
        const buckets = await prisma.$queryRaw<
            { path: string; bucket: Date; views: bigint | number }[]
        >(Prisma.sql`
      SELECT ${source.path} AS path, date_trunc(${TRUNC[bucket]}, ${source.day}) AS bucket, ${source.views} AS views
      ${source.rows(covered)} AND ${source.path} IN (${Prisma.join(lines)})
      GROUP BY 1, 2
    `);
        for (const row of buckets)
            points.set(`${row.path}\u0000${bucketLabel(row.bucket, bucket)}`, Number(row.views));
        for (const [label, values] of await importedByBucket(
            projectId,
            spans,
            bucket,
            "path",
            lines,
        )) {
            for (const [path, totals] of values)
                points.set(
                    `${path}\u0000${label}`,
                    (points.get(`${path}\u0000${label}`) ?? 0) + totals.views,
                );
        }
    }
    const starts = bucketStarts(covered, bucket);

    const total = Number(totals[0]?.views ?? 0) + merged.importedTotal;
    return {
        rows: sent.map((row) => ({
            ...row,
            previousViews: previousDays ? (previous.get(row.path) ?? 0) : null,
            visitors: row.path === "(other)" ? null : (visitors.get(row.path) ?? 0),
        })),
        rest: {
            rows: Math.max(0, Number(totals[0]?.paths ?? 0n) + merged.importedOnly - sent.length),
            views: Math.max(0, total - sent.reduce((sum, row) => sum + row.views, 0)),
        },
        series: {
            bucket,
            lines: lines.map((path) => ({
                value: path,
                points: starts.map((start) => {
                    const label = bucketLabel(start, bucket);
                    const point: SeriesPoint = {
                        label,
                        value: points.get(`${path}\u0000${label}`) ?? 0,
                        ...(spans.length > 0 ? importedMark(spans, start, bucket, covered) : {}),
                    };
                    return isPartial(start, bucket, covered, scope.today)
                        ? { ...point, partial: true }
                        : point;
                }),
            })),
        },
        viewsFrom,
        visitorsFrom,
    };
}
