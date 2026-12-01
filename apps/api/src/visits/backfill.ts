import { Prisma } from "@prisma/client";
import { DIMENSION_CAP } from "../analytics/rollup.ts";
import { coverageStart, isoDay, utcDay } from "../analytics/scope.ts";
import { isEntrypoint } from "../cli.ts";
import { prisma } from "../db.ts";
import { rollUpVisits } from "./rollup.ts";

// Fills DailyVisit from the raw events still held, the last 90 days, so the reports open with history. Run once after the release is
// deployed:
//
//   pnpm --filter api backfill-visits
//
// Safe to run again: it recomputes the same days to the same numbers. A
// website older than the window is marked as counted from its first day, so
// a longer range says so; one created inside it was counted from its start.
// A website already counted from before the window, by an earlier run or the
// hourly rollup, is never marked, so running this again months later leaves
// the sites created since alone (visits final review).
//
// One website at a time: each statement reads one site's 90 days, so a large
// install never holds one long transaction, or the rollup's lock, over all of
// them.

const DAY_MS = 86_400_000;

export async function backfillVisits(
    options: { now?: Date; projectIds?: string[] } = {},
): Promise<{ from: string; projects: number }> {
    const now = options.now ?? new Date();
    const from = coverageStart(now);
    const end = new Date(utcDay(now).getTime() + DAY_MS);
    const sites = await prisma.project.findMany({
        where: { kind: "web", ...(options.projectIds ? { id: { in: options.projectIds } } : {}) },
        select: { id: true },
    });
    let marked = 0;
    for (const { id } of sites) {
        await rollUpVisits(from, end, DIMENSION_CAP, [id]);
        marked += await prisma.$executeRaw(Prisma.sql`
      UPDATE "Project" p SET "visitsFrom" = ${from}
      WHERE p."id" = ${id} AND p."visitsFrom" IS NULL AND p."createdAt" < ${from}
        AND NOT EXISTS (SELECT 1 FROM "DailyVisit" dv WHERE dv."projectId" = p."id" AND dv."day" < ${from})
    `);
    }
    return { from: isoDay(from), projects: marked };
}

if (isEntrypoint(import.meta.filename)) {
    const result = await backfillVisits();
    console.log(`Visits counted from ${result.from}; ${result.projects} websites marked.`);
    await prisma.$disconnect();
}
