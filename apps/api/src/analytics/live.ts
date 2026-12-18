import { ENGAGEMENT_EVENT } from "../visits/signal.ts";
import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { hasVersions } from "../versions/has-versions.ts";
import { visitorWhere, type Days, type Filter } from "./scope.ts";
import { importedByValue, spansFor } from "../imports/read.ts";

// Dashboard queries that read what ingest writes directly — raw events and
// UserDay — instead of the hourly DailyEventCount rollup. They answer "is data
// arriving, and what is it" with no delay, which is what a customer checking
// a fresh install is asking. The range totals and devices read UserDay, which
// is never pruned, so they answer any range the dashboard offers.

const DAY_MS = 86_400_000;
const TREND_DAYS = 14;

function utcDayOf(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function isoDay(date: Date): string {
    return date.toISOString().slice(0, 10);
}

export type ProjectSummary = {
    id: string;
    name: string;
    kind: string;
    createdAt: string;
    // Where its reports may start: its first imported day when that is earlier
    // than the project, else when it was created.
    historyFrom: string;
    lastEventAt: string | null;
    events7d: number;
    visitors7d: number;
    series: { day: string; count: number }[];
    // Whether the project offers Versions.
    hasVersions: boolean;
    // A website's Storage setting; absent for any other kind.
    storage?: boolean;
};

/**
 * The projects `where` picks, each with enough to judge its health at a
 * glance: when it last heard from anyone, its last seven days, and a trend.
 */
export async function getProjectSummaries(
    where: Prisma.ProjectWhereInput,
    now = new Date(),
): Promise<ProjectSummary[]> {
    const projects = await prisma.project.findMany({
        where,
        select: {
            id: true,
            name: true,
            kind: true,
            createdAt: true,
            versionsSeenAt: true,
            storage: true,
            imports: {
                where: { status: "done", firstDay: { not: null } },
                orderBy: { firstDay: "asc" },
                take: 1,
                select: { firstDay: true },
            },
        },
        orderBy: { createdAt: "asc" },
    });
    if (projects.length === 0) return [];

    const ids = projects.map((project) => project.id);
    const today = utcDayOf(now);
    const weekStart = new Date(today.getTime() - 6 * DAY_MS);
    const trendStart = new Date(today.getTime() - (TREND_DAYS - 1) * DAY_MS);

    const [last, perDay, visitors] = await Promise.all([
        prisma.event.groupBy({
            by: ["projectId"],
            where: { projectId: { in: ids } },
            _max: { ts: true },
        }),
        prisma.$queryRaw<{ projectId: string; day: Date; count: bigint }[]>(Prisma.sql`
      SELECT "projectId", date_trunc('day', "ts") AS day, COUNT(*) AS count
      FROM "Event"
      WHERE "projectId" IN (${Prisma.join(ids)}) AND "ts" >= ${trendStart}
        -- The SDK's visible-time signal is no event.
        AND "name" <> ${ENGAGEMENT_EVENT}
      GROUP BY 1, 2
    `),
        prisma.$queryRaw<{ projectId: string; count: bigint }[]>(Prisma.sql`
      SELECT "projectId", COUNT(DISTINCT "anonymousId") AS count
      FROM "UserDay"
      WHERE "projectId" IN (${Prisma.join(ids)}) AND "day" >= ${weekStart}
      GROUP BY 1
    `),
    ]);

    const lastBy = new Map(last.map((row) => [row.projectId, row._max.ts]));
    const visitorsBy = new Map(visitors.map((row) => [row.projectId, Number(row.count)]));
    const countBy = new Map(
        perDay.map((row) => [`${row.projectId}:${isoDay(row.day)}`, Number(row.count)]),
    );

    return projects.map((project) => {
        // Zero-filled so every trend has the same fourteen points and a quiet day
        // reads as a dip rather than silently closing the gap.
        const series = Array.from({ length: TREND_DAYS }, (_, index) => {
            const day = isoDay(new Date(trendStart.getTime() + index * DAY_MS));
            return { day, count: countBy.get(`${project.id}:${day}`) ?? 0 };
        });

        return {
            id: project.id,
            name: project.name,
            kind: project.kind,
            hasVersions: hasVersions(project.kind, project.versionsSeenAt),
            // A website's Storage setting, for the snippets Setup shows.
            ...(project.kind === "web" ? { storage: project.storage } : {}),
            createdAt: project.createdAt.toISOString(),
            historyFrom: (project.imports[0]?.firstDay &&
            project.imports[0].firstDay < project.createdAt
                ? project.imports[0].firstDay
                : project.createdAt
            ).toISOString(),
            lastEventAt: lastBy.get(project.id)?.toISOString() ?? null,
            events7d: series.slice(-7).reduce((total, point) => total + point.count, 0),
            visitors7d: visitorsBy.get(project.id) ?? 0,
            series,
        };
    });
}

export type ActivityRow = {
    id: string;
    name: string;
    ts: string;
    props: unknown;
    country: string | null;
    client: string;
    visitor: string;
};

/** The latest raw events of one project, newest first. */
export async function getRecentActivity(projectId: string, limit: number): Promise<ActivityRow[]> {
    const rows = await prisma.event.findMany({
        // The SDK's visible-time signal is no event to show.
        where: { projectId, name: { not: ENGAGEMENT_EVENT } },
        orderBy: { ts: "desc" },
        take: limit,
        select: {
            id: true,
            name: true,
            ts: true,
            props: true,
            country: true,
            client: true,
            anonymousId: true,
        },
    });

    return rows.map((row) => ({
        id: row.id.toString(),
        name: row.name,
        ts: row.ts.toISOString(),
        props: row.props,
        country: row.country,
        client: row.client,
        // Enough to tell one visitor's events from another's in a list, without
        // printing the full identifier on screen.
        visitor: row.anonymousId.slice(0, 8),
    }));
}

// dayOnlyVisitors: those counted without storing anything, known for one day
// only; never new, so returning visitors are the rest.
export type VisitorTotals = { visitors: number; newVisitors: number; dayOnlyVisitors: number };

/** Distinct visitors and first-seen visitors over the days, under the filters. */
export async function getVisitorTotals(
    projectId: string,
    filters: Filter[],
    days: Days,
): Promise<VisitorTotals> {
    const [row] = await prisma.$queryRaw<
        { visitors: bigint; new_visitors: bigint; day_only_visitors: bigint }[]
    >(Prisma.sql`
    SELECT COUNT(DISTINCT u."anonymousId") AS visitors,
           COUNT(*) FILTER (WHERE u."firstSeen") AS new_visitors,
           COUNT(DISTINCT u."anonymousId") FILTER (WHERE u."dayOnly") AS day_only_visitors
    FROM "UserDay" u
    WHERE ${visitorWhere(projectId, filters, days, "u")}
  `);
    // Imported days add their daily totals: summed, as they
    // carry no identifiers to count distinct.
    const imported = (
        await importedByValue(projectId, await spansFor(projectId, days, filters), "total")
    ).get("");
    return {
        visitors: Number(row?.visitors ?? 0n) + (imported?.visitors ?? 0),
        newVisitors: Number(row?.new_visitors ?? 0n) + (imported?.newVisitors ?? 0),
        dayOnlyVisitors: Number(row?.day_only_visitors ?? 0n),
    };
}

export type DeviceRow = { value: string; visitors: number };
export type Devices = {
    browsers: DeviceRow[];
    systems: DeviceRow[];
    devices: DeviceRow[];
    // Distinct visitors in the range with devices on at least one day, which is
    // known by the system: a native app declares one and has no browser. This is
    // what each row's share is of, and those with none on any day: history from
    // before devices were recorded, or events sent from a server.
    recorded: number;
    unrecorded: number;
};

// From UserDay rather than Event, so the counts are exact over any range and
// survive the raw-event prune. The lists are short by construction, so none
// is truncated.
export async function getDevices(
    projectId: string,
    filters: Filter[],
    days: Days,
): Promise<Devices> {
    const where = visitorWhere(projectId, filters, days, "u");
    const rows = await prisma.$queryRaw<
        { kind: string; value: string; visitors: bigint }[]
    >(Prisma.sql`
    SELECT d.kind, d.value, COUNT(DISTINCT u."anonymousId") AS visitors
    FROM "UserDay" u
    CROSS JOIN LATERAL (VALUES ('browser', u."browser"), ('os', u."os"), ('device', u."device")) AS d(kind, value)
    WHERE ${where} AND d.value IS NOT NULL
    GROUP BY d.kind, d.value
    ORDER BY visitors DESC, d.value ASC
  `);
    const [counts] = await prisma.$queryRaw<{ recorded: bigint; total: bigint }[]>(Prisma.sql`
    SELECT COUNT(DISTINCT u."anonymousId") FILTER (WHERE u."os" IS NOT NULL) AS recorded,
           COUNT(DISTINCT u."anonymousId") AS total
    FROM "UserDay" u
    WHERE ${where}
  `);

    const spans = await spansFor(projectId, days, filters);
    const [browsers, systems, kinds] = await Promise.all(
        (["browser", "os", "device"] as const).map((dimension) =>
            importedByValue(projectId, spans, dimension),
        ),
    );
    const imported: Record<string, Map<string, { visitors: number }>> = {
        browser: browsers!,
        os: systems!,
        device: kinds!,
    };
    const of = (kind: string) => {
        const merged = new Map<string, number>();
        for (const row of rows.filter((each) => each.kind === kind))
            merged.set(row.value, Number(row.visitors));
        for (const [value, totals] of imported[kind]!)
            merged.set(value, (merged.get(value) ?? 0) + totals.visitors);
        return [...merged]
            .map(([value, visitors]) => ({ value, visitors }))
            .sort(
                (x, y) =>
                    y.visitors - x.visitors || (x.value < y.value ? -1 : x.value > y.value ? 1 : 0),
            );
    };
    let importedRecorded = 0;
    for (const totals of systems!.values()) importedRecorded += totals.visitors;
    const recorded = Number(counts?.recorded ?? 0) + importedRecorded;
    return {
        browsers: of("browser"),
        systems: of("os"),
        devices: of("device"),
        recorded,
        unrecorded: Number(counts?.total ?? 0) + importedRecorded - recorded,
    };
}
