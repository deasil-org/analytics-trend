import { isEntrypoint } from "../cli.ts";
import { sharedDatasets, type Datasets } from "../collect/datasets.ts";
import { entryPathOf } from "../collect/ingest.ts";
import { pickBest, resolveSource } from "../collect/source.ts";
import { prisma } from "../db.ts";
import { runRollup } from "./rollup.ts";

// Recomputes every web visitor-day's source from the raw events still held,
// under the current rules, then rebuilds the rollup for the same window.
//
// Needed once, for rows written under phase 1's rules: those stored a direct
// visit and an unknown one alike as null, and could keep one visit's source
// beside another's campaign. Kept as a command because it is also how the
// Sources report's history is rebuilt if a rule ever changes again.
// Also how each visitor-day gained its referring site and entry page, its sources the AI Assistants channel, and its link's medium,
// content and term, for the days still held raw. Idempotent: a second run changes nothing.
//
//   pnpm --filter api repair-sources [projectId ...]
//   docker compose exec api node dist/analytics/repair-sources.js [projectId ...]
//
// With no ids it repairs every web project.

// The raw window: the rollup prunes events older than this, so nothing before
// it can be recomputed.
const RAW_RETENTION_DAYS = 90;
const DAY_MS = 86_400_000;

type RepairOptions = {
    now?: Date;
    datasets?: Datasets;
    // Limits the repair to these projects. Extension projects in the list are
    // still skipped: they have no sources to repair.
    projectIds?: string[];
};

export async function repairSources(
    options: RepairOptions = {},
): Promise<{ visitorDays: number; changed: number }> {
    const now = options.now ?? new Date();
    const datasets = options.datasets ?? sharedDatasets();
    const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

    const projects = await prisma.project.findMany({
        where: { kind: "web", ...(options.projectIds ? { id: { in: options.projectIds } } : {}) },
        select: { id: true },
    });

    let visitorDays = 0;
    let changed = 0;

    for (const { id: projectId } of projects) {
        // A day at a time, so memory is bounded by one day's events rather than
        // ninety days of them.
        for (let offset = RAW_RETENTION_DAYS - 1; offset >= 0; offset -= 1) {
            const day = new Date(today - offset * DAY_MS);
            const nextDay = new Date(day.getTime() + DAY_MS);

            const [rows, events] = await Promise.all([
                prisma.userDay.findMany({
                    where: { projectId, day },
                    select: {
                        anonymousId: true,
                        source: true,
                        channel: true,
                        campaign: true,
                        medium: true,
                        content: true,
                        term: true,
                        referrer: true,
                        entryPath: true,
                    },
                }),
                prisma.event.findMany({
                    where: { projectId, ts: { gte: day, lt: nextDay } },
                    orderBy: { ts: "asc" },
                    select: { anonymousId: true, name: true, props: true },
                }),
            ]);

            const byVisitor = new Map<string, { name: string; props: Record<string, unknown> }[]>();
            for (const event of events) {
                const list = byVisitor.get(event.anonymousId) ?? [];
                list.push({
                    name: event.name,
                    props: (event.props ?? {}) as Record<string, unknown>,
                });
                byVisitor.set(event.anonymousId, list);
            }

            for (const row of rows) {
                const ofVisitor = byVisitor.get(row.anonymousId);
                // No raw events left means nothing to recompute from: leave the row as
                // it is rather than overwrite what we know with "unknown".
                if (!ofVisitor) continue;

                visitorDays += 1;
                const resolved = pickBest(
                    ofVisitor.map((each) => resolveSource(each.props, datasets)),
                );
                const entryPath = entryPathOf(ofVisitor);
                if (
                    resolved.source === row.source &&
                    resolved.channel === row.channel &&
                    resolved.campaign === row.campaign &&
                    resolved.medium === row.medium &&
                    resolved.content === row.content &&
                    resolved.term === row.term &&
                    resolved.referrer === row.referrer &&
                    entryPath === row.entryPath
                ) {
                    continue;
                }

                await prisma.userDay.update({
                    where: {
                        projectId_anonymousId_day: { projectId, anonymousId: row.anonymousId, day },
                    },
                    data: { ...resolved, entryPath },
                });
                changed += 1;
            }
        }
    }

    // Rebuilds DailyDimension from the corrected sources for the whole window,
    // not just the rollup's usual few recent days — and only for the projects
    // repaired, so repairing one site recomputes and prunes nobody else's data.
    await runRollup({
        now,
        recomputeDays: RAW_RETENTION_DAYS,
        projectIds: projects.map((project) => project.id),
    });
    return { visitorDays, changed };
}

if (isEntrypoint(import.meta.filename)) {
    const ids = process.argv.slice(2);
    const { visitorDays, changed } = await repairSources(ids.length > 0 ? { projectIds: ids } : {});
    console.log(
        `Recomputed ${visitorDays} visitor-days; ${changed} changed. ` +
            `Rollup rebuilt for the last ${RAW_RETENTION_DAYS} days.`,
    );
    await prisma.$disconnect();
}
