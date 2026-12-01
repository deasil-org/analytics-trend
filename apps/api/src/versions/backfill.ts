import { Prisma } from "@prisma/client";
import { isEntrypoint } from "../cli.ts";
import { prisma } from "../db.ts";

// Fills each user-day's version from the raw events still held, the last 90
// days, so the Versions report opens with history. Run once
// after the release is deployed:
//
//   pnpm --filter api backfill-versions
//
// Safe to run again: a day is written only when its events say something later
// than what it holds, so a second run writes nothing.

const DAY_MS = 86_400_000;
// As the hourly rollup: a version's time is kept only for days a batch could
// still change.
const VERSION_TIME_DAYS = 8;

export async function backfillVersions(
    options: { projectIds?: string[] } = {},
): Promise<{ days: number; projects: number }> {
    const projects = await prisma.project.findMany({
        where: options.projectIds ? { id: { in: options.projectIds } } : {},
        select: { id: true },
    });
    const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
    const settled = new Date(today - VERSION_TIME_DAYS * DAY_MS);

    let days = 0;
    let marked = 0;
    for (const { id } of projects) {
        // One project per statement, so a large account never holds one long
        // transaction over everybody's events.
        days += await prisma.$executeRaw(Prisma.sql`
      WITH latest AS (
        SELECT DISTINCT ON (e."anonymousId", date_trunc('day', e."ts"))
               e."anonymousId", date_trunc('day', e."ts") AS day, e."appVersion", e."ts"
        FROM "Event" e
        WHERE e."projectId" = ${id} AND e."appVersion" IS NOT NULL
        ORDER BY e."anonymousId", date_trunc('day', e."ts"), e."ts" DESC
      )
      UPDATE "UserDay" u
      SET "appVersion" = latest."appVersion",
          "appVersionAt" = CASE WHEN latest.day >= ${settled} THEN latest."ts" ELSE NULL END
      FROM latest
      WHERE u."projectId" = ${id} AND u."anonymousId" = latest."anonymousId" AND u."day" = latest.day
        AND (u."appVersion" IS NULL OR (u."appVersionAt" IS NOT NULL AND latest."ts" > u."appVersionAt"))
    `);
        marked += await prisma.$executeRaw(Prisma.sql`
      UPDATE "Project" p
      SET "versionsSeenAt" = first.ts
      FROM (SELECT MIN("ts") AS ts FROM "Event" WHERE "projectId" = ${id} AND "appVersion" IS NOT NULL) first
      WHERE p."id" = ${id} AND p."versionsSeenAt" IS NULL AND first.ts IS NOT NULL
    `);
    }
    return { days, projects: marked };
}

if (isEntrypoint(import.meta.filename)) {
    const result = await backfillVersions();
    console.log(
        `Versions filled on ${result.days} user-days; ${result.projects} projects marked as having versions.`,
    );
    await prisma.$disconnect();
}
