import { Prisma } from "@prisma/client";
import { FILTER_DIMENSIONS, RAW_WINDOW_DAYS, utcDay } from "../analytics/scope.ts";
import type { ReportProject } from "../analytics/routes.ts";
import { prisma } from "../db.ts";
import { hasVersions } from "../versions/has-versions.ts";
import { APP_ONLY, BY, WEBSITE_ONLY } from "./dimensions.ts";

// describe_project: what data a project has, so an AI can ask
// for it by name. A property value is named only when at least FLOOR distinct
// visitors sent it, and the visitors are counted inside the database: the
// anonymous ids never reach this code.

const FLOOR = 5;
const TOP_VALUES = 20;
const VALUE_LENGTH = 200;
const DAY = 86_400_000;
// One answer may hold a database connection this long.
const TIMEOUT_MS = 5000;
// What the dashboard's tables filter by, kind by kind: the Sources and
// Referrals pages are a website's, and "entry" is set from the entry pages of a
// website and the first screens of an app, so an extension has none of them.
const WEBSITE_FILTERS = new Set([
    "channel",
    "source",
    "campaign",
    "medium",
    "content",
    "term",
    "referrer",
]);
const PAGE_FILTERS = new Set(["entry"]);

export type DescribedProject = ReportProject & {
    name: string;
    createdAt: Date;
    versionsSeenAt: Date | null;
};

export type Description = {
    project: {
        id: string;
        name: string;
        kind: string;
        firstDay: string | null;
        eventsHeldFrom: string;
    };
    events: {
        name: string;
        count: number;
        lastSeen: string;
        // A key's count is left out while any of its values is withheld: it would give the withheld ones' events by subtraction.
        properties: {
            key: string;
            count?: number;
            values?: { value: string; count: number }[];
            moreValues?: number;
        }[];
        // Keys under the floor, counted and never named.
        moreKeys?: number;
    }[];
    goals: { id: string; name: string; kind: string; rule: string }[];
    funnels: { id: string; name: string; steps: string[]; window: string }[];
    breakdown: { by: string[]; filters: string[] };
};

const dayText = (date: Date) => date.toISOString().slice(0, 10);
// Cut on whole characters, so a surrogate pair is never split.
const cut = (text: string) => {
    const characters = Array.from(text);
    return characters.length > VALUE_LENGTH ? characters.slice(0, VALUE_LENGTH).join("") : text;
};

function ruleText(goal: {
    kind: string;
    eventName: string | null;
    propertyKey: string | null;
    propertyValue: string | null;
    path: string | null;
}) {
    if (goal.kind === "page") return `page ${goal.path}`;
    if (goal.kind === "screen") return `screen ${goal.path}`;
    const withProperty = goal.propertyKey
        ? ` with ${goal.propertyKey} = ${goal.propertyValue ?? ""}`
        : "";
    return `event ${goal.eventName}${withProperty}`;
}

// A statement cut short by statement_timeout (Postgres 57014), or a transaction
// that could not start or ran out of time (Prisma P2028, such as a busy pool):
// either way the answer is the same refusal.
const isStatementTimeout = (error: unknown) =>
    (error as { code?: unknown } | null)?.code === "P2028" ||
    /57014|statement timeout|P2028/i.test(
        String((error as { message?: unknown } | null)?.message ?? error),
    );

/** The project holds too many events to describe within the time one answer may take. */
export class DescribeTimedOut extends Error {
    constructor() {
        super("describe_project timed out");
    }
}

export async function describeProject(
    project: DescribedProject,
    now: Date,
    timeoutMs = TIMEOUT_MS,
): Promise<Description> {
    const heldFloor = new Date(utcDay(now).getTime() - (RAW_WINDOW_DAYS - 1) * DAY);
    const [first, oldest] = await Promise.all([
        prisma.dailyEventCount.aggregate({ where: { projectId: project.id }, _min: { day: true } }),
        prisma.event.aggregate({
            where: { projectId: project.id, ts: { gte: heldFloor } },
            _min: { ts: true },
        }),
    ]);
    const oldestDay = oldest._min.ts ? utcDay(oldest._min.ts) : heldFloor;
    const heldFrom = oldestDay > heldFloor ? oldestDay : heldFloor;

    // One object per event, whatever its props hold: a non-object is read as none.
    const objectProps = Prisma.sql`CASE WHEN jsonb_typeof(props) = 'object' THEN props ELSE '{}'::jsonb END`;
    // A JSON null is read as the text "null": a value like any other, counted and named under the same floor.
    const valueText = Prisma.sql`coalesce(p.value, 'null')`;
    // Each query holds its own connection, for at most the timeout.
    const bounded = <T>(run: (tx: Prisma.TransactionClient) => Promise<T>) =>
        prisma.$transaction(
            async (tx) => {
                await tx.$executeRaw(
                    Prisma.sql`SELECT set_config('statement_timeout', ${`${timeoutMs}ms`}, true)`,
                );
                return run(tx);
            },
            { timeout: timeoutMs + 5000, maxWait: 5000 },
        );
    let found;
    try {
        found = await Promise.all([
            bounded((tx) =>
                tx.$queryRaw<{ name: string; count: bigint; last: Date }[]>(Prisma.sql`
          SELECT name, count(*) AS count, max(ts) AS last FROM "Event"
          WHERE "projectId" = ${project.id} AND ts >= ${heldFrom}
          GROUP BY name ORDER BY count DESC, name`),
            ),
            bounded((tx) =>
                tx.$queryRaw<
                    { name: string; key: string; count: bigint; visitors: bigint }[]
                >(Prisma.sql`
          SELECT e.name, p.key, count(*) AS count, count(DISTINCT e."anonymousId") AS visitors FROM "Event" e, jsonb_each(${objectProps}) AS p
          WHERE e."projectId" = ${project.id} AND e.ts >= ${heldFrom}
          GROUP BY e.name, p.key ORDER BY count DESC, p.key`),
            ),
            // Grouped on the full text of the value, the floor applied here, and only
            // counts come back: the visitors are counted and never selected.
            bounded((tx) =>
                tx.$queryRaw<
                    { name: string; key: string; value: string; count: bigint }[]
                >(Prisma.sql`
          SELECT name, key, value, count FROM (
            SELECT name, key, value, count, row_number() OVER (PARTITION BY name, key ORDER BY count DESC, value) AS rank FROM (
              SELECT e.name, p.key, ${valueText} AS value, count(*) AS count FROM "Event" e, jsonb_each_text(${objectProps}) AS p
              WHERE e."projectId" = ${project.id} AND e.ts >= ${heldFrom}
                AND left(p.key, 1) <> '$'
              GROUP BY e.name, p.key, ${valueText}
              HAVING count(DISTINCT e."anonymousId") >= ${FLOOR}
            ) grouped
          ) ranked WHERE rank <= ${TOP_VALUES} ORDER BY name, key, count DESC, value`),
            ),
            bounded((tx) =>
                tx.$queryRaw<{ name: string; key: string; distinct: bigint }[]>(Prisma.sql`
          SELECT e.name, p.key, count(DISTINCT ${valueText}) AS distinct FROM "Event" e, jsonb_each_text(${objectProps}) AS p
          WHERE e."projectId" = ${project.id} AND e.ts >= ${heldFrom}
            AND left(p.key, 1) <> '$'
          GROUP BY e.name, p.key`),
            ),
        ]);
    } catch (error) {
        if (isStatementTimeout(error)) throw new DescribeTimedOut();
        throw error;
    }
    const [names, keys, values, distinct] = found;
    const [goals, funnels] = await Promise.all([
        prisma.goal.findMany({ where: { projectId: project.id }, orderBy: { name: "asc" } }),
        prisma.funnel.findMany({ where: { projectId: project.id }, orderBy: { name: "asc" } }),
    ]);

    const valuesOf = new Map<string, { value: string; count: number }[]>();
    for (const row of values) {
        const id = JSON.stringify([row.name, row.key]);
        valuesOf.set(id, [
            ...(valuesOf.get(id) ?? []),
            { value: cut(row.value), count: Number(row.count) },
        ]);
    }
    const distinctOf = new Map(
        distinct.map((row) => [JSON.stringify([row.name, row.key]), Number(row.distinct)]),
    );

    const events = names.map((event) => {
        const mine = keys.filter((key) => key.name === event.name);
        // A reserved key is listed by key only; any other, when 5 visitors sent it.
        const listed = mine.filter(
            (key) => key.key.startsWith("$") || Number(key.visitors) >= FLOOR,
        );
        const moreKeys = mine.length - listed.length;
        return {
            name: event.name,
            count: Number(event.count),
            lastSeen: dayText(event.last),
            properties: listed.map((key) => {
                const id = JSON.stringify([key.name, key.key]);
                const named = valuesOf.get(id) ?? [];
                const more = (distinctOf.get(id) ?? 0) - named.length;
                return {
                    key: cut(key.key),
                    ...(more > 0 ? {} : { count: Number(key.count) }),
                    ...(named.length ? { values: named } : {}),
                    ...(more > 0 ? { moreValues: more } : {}),
                };
            }),
            ...(moreKeys > 0 ? { moreKeys } : {}),
        };
    });

    const goalNames = new Map(goals.map((goal) => [goal.id, goal.name]));
    const by = (Object.keys(BY) as (keyof typeof BY)[]).filter(
        (name) =>
            !(project.kind !== "web" && WEBSITE_ONLY.has(name)) &&
            !(project.kind !== "app" && APP_ONLY.has(name)) &&
            (name !== "version" || hasVersions(project.kind, project.versionsSeenAt)),
    );
    const filters = FILTER_DIMENSIONS.filter(
        (name) =>
            (project.kind === "web" || !WEBSITE_FILTERS.has(name)) &&
            (project.kind !== "extension" || !PAGE_FILTERS.has(name)) &&
            (name !== "version" || hasVersions(project.kind, project.versionsSeenAt)),
    );

    return {
        project: {
            id: project.id,
            name: project.name,
            kind: project.kind,
            firstDay: first._min.day ? dayText(first._min.day) : null,
            eventsHeldFrom: dayText(heldFrom),
        },
        events,
        goals: goals.map((goal) => ({
            id: goal.id,
            name: goal.name,
            kind: goal.kind,
            rule: ruleText(goal),
        })),
        funnels: funnels.map((funnel) => ({
            id: funnel.id,
            name: funnel.name,
            steps: funnel.goalIds.map((id) => goalNames.get(id) ?? id),
            window: funnel.window,
        })),
        breakdown: { by, filters },
    };
}
