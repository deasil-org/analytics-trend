import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { DIMENSION_CAP } from "../analytics/rollup.ts";
import type { ImportDimension, ImportSource } from "./spans.ts";

// Writing, folding and removing an import's rows.

export type DayRow = {
    day: Date;
    dimension: ImportDimension;
    value: string;
    visitors: number;
    newVisitors?: number;
    views?: number;
    visits?: number;
    bounces?: number;
    seconds?: number;
};
export type EventRow = { day: Date; name: string; count: number; visitors?: number };

// Imports are free and outside usage; what
// bounds their storage is the rollups' own cap on values a day.
export const IMPORT_VALUE_CAP = DIMENSION_CAP;

// Each row binds at most 11 parameters; 4,000 rows stays well under
// Postgres's 65,535, as the rollup's chunks do.
const CHUNK = 4000;

const n = (value: number | undefined) => (value === undefined ? null : Math.round(value));

/**
 * Upserts an import's rows: writing the same rows twice leaves them as written
 * once. Rows of one call that share a day and value are added together first,
 * as one statement may not write a row twice.
 */
export async function writeRows(
    importId: string,
    projectId: string,
    given: DayRow[],
    givenEvents: EventRow[],
): Promise<void> {
    const summed = new DaySums();
    for (const row of given) summed.add(row);
    const days = summed.all();
    const eventsByKey = new Map<string, EventRow>();
    for (const event of givenEvents) {
        const key = `${event.day.getTime()}|${event.name}`;
        const held = eventsByKey.get(key);
        if (held) {
            held.count += event.count;
            if (event.visitors !== undefined) held.visitors = (held.visitors ?? 0) + event.visitors;
        } else eventsByKey.set(key, { ...event });
    }
    const events = [...eventsByKey.values()];
    for (let start = 0; start < days.length; start += CHUNK) {
        const values = days.slice(start, start + CHUNK).map(
            (
                row,
            ) => Prisma.sql`(${importId}, ${projectId}, ${row.day}, ${row.dimension}, ${row.value}, ${Math.round(row.visitors)}::int,
        ${n(row.newVisitors)}::int, ${n(row.views)}::int, ${n(row.visits)}::int, ${n(row.bounces)}::int, ${n(row.seconds)}::bigint)`,
        );
        await prisma.$executeRaw`
      INSERT INTO "ImportedDay" ("importId", "projectId", "day", "dimension", "value", "visitors", "newVisitors", "views", "visits", "bounces", "seconds")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("importId", "day", "dimension", "value") DO UPDATE SET
        "visitors" = EXCLUDED."visitors", "newVisitors" = EXCLUDED."newVisitors", "views" = EXCLUDED."views",
        "visits" = EXCLUDED."visits", "bounces" = EXCLUDED."bounces", "seconds" = EXCLUDED."seconds"
    `;
    }
    for (let start = 0; start < events.length; start += CHUNK) {
        const values = events
            .slice(start, start + CHUNK)
            .map(
                (row) =>
                    Prisma.sql`(${importId}, ${projectId}, ${row.day}, ${row.name}, ${Math.round(row.count)}::int, ${n(row.visitors)}::int)`,
            );
        await prisma.$executeRaw`
      INSERT INTO "ImportedEvent" ("importId", "projectId", "day", "name", "count", "visitors")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("importId", "day", "name") DO UPDATE SET "count" = EXCLUDED."count", "visitors" = EXCLUDED."visitors"
    `;
    }
}

/**
 * Keeps each day's and dimension's 1,000 values with the most visitors (then
 * views) and folds the rest into one "(other)" row of their sums. The total
 * is one row a day and never folded. Run again, it changes nothing.
 */
export async function foldDays(importId: string, from: Date, to: Date): Promise<void> {
    // One statement, so Postgres runs it whole or not at all.
    await prisma.$executeRaw`
      WITH ranked AS (
        SELECT "day", "dimension", "value",
               ROW_NUMBER() OVER (PARTITION BY "day", "dimension"
                                  ORDER BY "visitors" DESC, COALESCE("views", 0) DESC, "value") AS rn
        FROM "ImportedDay"
        -- "(other)" holds no slot of its own: folding again changes nothing.
        WHERE "importId" = ${importId} AND "day" >= ${from} AND "day" <= ${to} AND "dimension" <> 'total' AND "value" <> '(other)'
      ),
      extra AS (
        DELETE FROM "ImportedDay" i
        USING ranked r
        WHERE i."importId" = ${importId} AND i."day" = r."day" AND i."dimension" = r."dimension" AND i."value" = r."value"
          AND r.rn > ${IMPORT_VALUE_CAP}::int AND i."value" <> '(other)'
        RETURNING i."projectId", i."day", i."dimension", i."visitors", i."newVisitors", i."views", i."visits", i."bounces", i."seconds"
      )
      INSERT INTO "ImportedDay" ("importId", "projectId", "day", "dimension", "value", "visitors", "newVisitors", "views", "visits", "bounces", "seconds")
      SELECT ${importId}, "projectId", "day", "dimension", '(other)', SUM("visitors")::int, SUM("newVisitors")::int, SUM("views")::int,
             SUM("visits")::int, SUM("bounces")::int, SUM("seconds")::bigint
      FROM extra
      GROUP BY "projectId", "day", "dimension"
      ON CONFLICT ("importId", "day", "dimension", "value") DO UPDATE SET
        "visitors" = "ImportedDay"."visitors" + EXCLUDED."visitors",
        "newVisitors" = CASE WHEN "ImportedDay"."newVisitors" IS NULL AND EXCLUDED."newVisitors" IS NULL THEN NULL
                             ELSE COALESCE("ImportedDay"."newVisitors", 0) + COALESCE(EXCLUDED."newVisitors", 0) END,
        "views" = CASE WHEN "ImportedDay"."views" IS NULL AND EXCLUDED."views" IS NULL THEN NULL
                       ELSE COALESCE("ImportedDay"."views", 0) + COALESCE(EXCLUDED."views", 0) END,
        "visits" = CASE WHEN "ImportedDay"."visits" IS NULL AND EXCLUDED."visits" IS NULL THEN NULL
                        ELSE COALESCE("ImportedDay"."visits", 0) + COALESCE(EXCLUDED."visits", 0) END,
        "bounces" = CASE WHEN "ImportedDay"."bounces" IS NULL AND EXCLUDED."bounces" IS NULL THEN NULL
                         ELSE COALESCE("ImportedDay"."bounces", 0) + COALESCE(EXCLUDED."bounces", 0) END,
        "seconds" = CASE WHEN "ImportedDay"."seconds" IS NULL AND EXCLUDED."seconds" IS NULL THEN NULL
                         ELSE COALESCE("ImportedDay"."seconds", 0) + COALESCE(EXCLUDED."seconds", 0) END
  `;
}

/** Another finished or ongoing import of the project whose days overlap these, if any. */
export async function overlapping(
    projectId: string,
    firstDay: Date,
    lastDay: Date,
    except?: string,
): Promise<{ id: string; source: ImportSource } | null> {
    const found = await prisma.historyImport.findFirst({
        where: {
            projectId,
            status: { in: ["queued", "running", "done"] },
            firstDay: { lte: lastDay },
            lastDay: { gte: firstDay },
            ...(except ? { id: { not: except } } : {}),
        },
        select: { id: true, source: true },
        orderBy: { firstDay: "asc" },
    });
    return found ? { id: found.id, source: found.source as ImportSource } : null;
}

/** Which of a window's events a unit writes: all, only some names, or all but some. */
export type EventTargets = { only?: string[]; except?: string[] } | null;

/**
 * Removes an import's rows for some dimensions (and the events a unit writes)
 * over a window, "(other)" included, so a window written again counts once.
 */
export async function clearWindow(
    importId: string,
    from: Date,
    to: Date,
    dimensions: ImportDimension[],
    events: EventTargets,
): Promise<void> {
    if (dimensions.length > 0) {
        await prisma.importedDay.deleteMany({
            where: { importId, day: { gte: from, lte: to }, dimension: { in: dimensions } },
        });
    }
    if (events) {
        const name = events.only
            ? { in: events.only }
            : events.except
              ? { notIn: events.except }
              : undefined;
        await prisma.importedEvent.deleteMany({
            where: { importId, day: { gte: from, lte: to }, ...(name ? { name } : {}) },
        });
    }
}

/** The first and last days an import holds anything for, or null when it holds nothing. */
export async function measuredDays(importId: string): Promise<{ first: Date; last: Date } | null> {
    const [days, events] = await Promise.all([
        prisma.importedDay.aggregate({
            where: { importId },
            _min: { day: true },
            _max: { day: true },
        }),
        prisma.importedEvent.aggregate({
            where: { importId },
            _min: { day: true },
            _max: { day: true },
        }),
    ]);
    const firsts = [days._min.day, events._min.day].filter((day): day is Date => day !== null);
    const lasts = [days._max.day, events._max.day].filter((day): day is Date => day !== null);
    if (firsts.length === 0 || lasts.length === 0) return null;
    return {
        first: new Date(Math.min(...firsts.map(Number))),
        last: new Date(Math.max(...lasts.map(Number))),
    };
}

/** Every other finished or ongoing import of the project whose days overlap these, earliest first. */
export async function overlappingAll(
    projectId: string,
    firstDay: Date,
    lastDay: Date,
    except?: string,
): Promise<{ id: string; source: ImportSource }[]> {
    const found = await prisma.historyImport.findMany({
        where: {
            projectId,
            status: { in: ["queued", "running", "done"] },
            firstDay: { lte: lastDay },
            lastDay: { gte: firstDay },
            ...(except ? { id: { not: except } } : {}),
        },
        select: { id: true, source: true },
        orderBy: { firstDay: "asc" },
    });
    return found.map((each) => ({ id: each.id, source: each.source as ImportSource }));
}

/** Removes an import with its rows and credential (they cascade). */
export async function deleteImport(importId: string): Promise<void> {
    await prisma.historyImport.deleteMany({ where: { id: importId } });
}

// Adds rows that read as the same day, dimension and value.
export class DaySums {
    private rows = new Map<string, DayRow>();
    add(row: DayRow) {
        const key = `${row.day.getTime()}|${row.dimension}|${row.value}`;
        const held = this.rows.get(key);
        if (!held) {
            this.rows.set(key, { ...row });
            return;
        }
        for (const field of [
            "visitors",
            "newVisitors",
            "views",
            "visits",
            "bounces",
            "seconds",
        ] as const) {
            if (row[field] !== undefined) held[field] = (held[field] ?? 0) + row[field];
        }
    }
    all(): DayRow[] {
        return [...this.rows.values()];
    }
}
