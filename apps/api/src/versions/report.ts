import { Prisma } from "@prisma/client";
import {
    bucketLabel,
    bucketOf,
    bucketStarts,
    isPartial,
    visitorWhere,
    type Bucket,
    type Scope,
} from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { goalSeries, type GoalForReport, type GoalSeries } from "../goals/conversions.ts";

// The Versions report: how a range's users split by app
// version, bucket by bucket, and which version is the newest. From UserDay, so
// it is exact over any range and outlives the raw events.

export type VersionRow = { value: string; users: number; share: number; firstSeen: string };
type SharePoint = { label: string; value: number | null; partial?: true };
export type Versions = {
    newest: string | null;
    // At most five, by users in the range, then value.
    top: VersionRow[];
    adoption: {
        bucket: Bucket;
        // The top five, newest first, as shares 0–100.
        lines: { value: string; points: SharePoint[] }[];
        // Every other version together; null when there are none.
        other: SharePoint[] | null;
    };
    // Users in the range with a version on some day, and those with none.
    recorded: number;
    unrecorded: number;
    // With a goal chosen: each charted version's conversions and rate per
    // bucket, and Other's, for the chart in place of the shares.
    goalSeries?: GoalSeries;
};

const TOP = 5;
const TRUNC: Record<Bucket, Prisma.Sql> = {
    day: Prisma.sql`'day'`,
    week: Prisma.sql`'week'`,
    month: Prisma.sql`'month'`,
};

const share = (part: number, whole: number) => Math.round((part / whole) * 1000) / 10;

/**
 * Each version's first day in the project, one index probe per version (the
 * (projectId, appVersion, day) index), rather than reading the project's
 * whole history on every Versions page and app overview.
 */
export function firstSeenSql(projectId: string, versions: string[]): Prisma.Sql {
    return Prisma.sql`
    SELECT v.value, (
      SELECT u."day" FROM "UserDay" u
      WHERE u."projectId" = ${projectId} AND u."appVersion" = v.value
      ORDER BY u."day" LIMIT 1
    ) AS first
    FROM unnest(ARRAY[${Prisma.join(versions)}]::text[]) AS v(value)
  `;
}

/**
 * The newest of the versions given (with their users in the range): the one
 * first seen latest in the project, whatever the range or filters, since that
 * is the one thing every versioning scheme agrees on. Then more users, then
 * the later string. Also the order the chart draws its lines in.
 */
export async function newestOf(projectId: string, users: Map<string, number>) {
    const first = new Map<string, string>();
    if (users.size > 0) {
        const rows = await prisma.$queryRaw<{ value: string; first: Date }[]>(
            firstSeenSql(projectId, [...users.keys()]),
        );
        for (const row of rows) first.set(row.value, row.first.toISOString().slice(0, 10));
    }
    const newestFirst = (a: string, b: string) =>
        (first.get(b) ?? "").localeCompare(first.get(a) ?? "") ||
        (users.get(b) ?? 0) - (users.get(a) ?? 0) ||
        (a < b ? 1 : a > b ? -1 : 0);
    const newest = [...users.keys()].sort(newestFirst)[0] ?? null;
    return { newest, first, newestFirst };
}

export async function getVersions(
    projectId: string,
    scope: Scope,
    options: { goal?: GoalForReport; now?: Date } = {},
): Promise<Versions> {
    const where = visitorWhere(projectId, scope.filters, scope, "u");
    const bucket = bucketOf(scope);
    const trunc = TRUNC[bucket];

    const [byVersion, counts, perBucket] = await Promise.all([
        prisma.$queryRaw<{ value: string; users: bigint }[]>(Prisma.sql`
      SELECT u."appVersion" AS value, COUNT(DISTINCT u."anonymousId") AS users
      FROM "UserDay" u
      WHERE ${where} AND u."appVersion" IS NOT NULL
      GROUP BY 1
    `),
        prisma.$queryRaw<{ recorded: bigint; total: bigint }[]>(Prisma.sql`
      SELECT COUNT(DISTINCT u."anonymousId") FILTER (WHERE u."appVersion" IS NOT NULL) AS recorded,
             COUNT(DISTINCT u."anonymousId") AS total
      FROM "UserDay" u
      WHERE ${where}
    `),
        // Each user once per bucket, on the version of their latest day in it, so
        // a bucket's shares add up to 100.
        prisma.$queryRaw<{ bucket: Date; value: string; users: bigint }[]>(Prisma.sql`
      WITH latest AS (
        SELECT DISTINCT ON (date_trunc(${trunc}, u."day"), u."anonymousId")
               date_trunc(${trunc}, u."day") AS bucket, u."appVersion" AS value
        FROM "UserDay" u
        WHERE ${where} AND u."appVersion" IS NOT NULL
        ORDER BY date_trunc(${trunc}, u."day"), u."anonymousId", u."day" DESC
      )
      SELECT bucket, value, COUNT(*) AS users FROM latest GROUP BY bucket, value
    `),
    ]);

    const recorded = Number(counts[0]?.recorded ?? 0n);
    const unrecorded = Number(counts[0]?.total ?? 0n) - recorded;
    const users = new Map(byVersion.map((row) => [row.value, Number(row.users)]));
    if (users.size === 0)
        return {
            newest: null,
            top: [],
            adoption: { bucket, lines: [], other: null },
            recorded,
            unrecorded,
        };

    const { newest, first, newestFirst } = await newestOf(projectId, users);

    const top = [...users.keys()]
        .sort((a, b) => users.get(b)! - users.get(a)! || (a < b ? -1 : a > b ? 1 : 0))
        .slice(0, TOP)
        .map((value) => ({
            value,
            users: users.get(value)!,
            share: share(users.get(value)!, recorded),
            firstSeen: first.get(value)!,
        }));

    const inBucket = new Map<string, Map<string, number>>();
    for (const row of perBucket) {
        const label = bucketLabel(row.bucket, bucket);
        const map = inBucket.get(label) ?? new Map<string, number>();
        map.set(row.value, Number(row.users));
        inBucket.set(label, map);
    }
    const starts = bucketStarts(scope, bucket);
    const pointsFor = (count: (map: Map<string, number>) => number): SharePoint[] =>
        starts.map((start) => {
            const label = bucketLabel(start, bucket);
            const map = inBucket.get(label);
            const total = map ? [...map.values()].reduce((sum, n) => sum + n, 0) : 0;
            const point: SharePoint = {
                label,
                value: total === 0 ? null : share(count(map!), total),
            };
            return isPartial(start, bucket, scope, scope.today)
                ? { ...point, partial: true }
                : point;
        });

    const shown = new Set(top.map((row) => row.value));
    const lines = top
        .map((row) => row.value)
        .sort(newestFirst)
        .map((value) => ({ value, points: pointsFor((map) => map.get(value) ?? 0) }));
    const other =
        users.size > TOP
            ? pointsFor((map) =>
                  [...map.entries()]
                      .filter(([value]) => !shown.has(value))
                      .reduce((sum, [, n]) => sum + n, 0),
              )
            : null;

    const charted = options.goal
        ? await goalSeries(
              projectId,
              options.goal,
              scope,
              options.now ?? new Date(),
              "version",
              lines.map((line) => line.value),
              { other: users.size > TOP },
          )
        : null;

    return {
        newest,
        top,
        adoption: { bucket, lines, other },
        recorded,
        unrecorded,
        ...(charted ? { goalSeries: charted } : {}),
    };
}
