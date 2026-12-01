import { runRollup } from "../analytics/rollup.ts";
import { demoOn } from "../edition.ts";
import { sharedDatasets } from "../collect/datasets.ts";
import { ingestBatch } from "../collect/ingest.ts";
import { resolveSource } from "../collect/source.ts";
import { prisma } from "../db.ts";
import { hourOfTraffic } from "./traffic.ts";

// Writes the demo projects' made-up traffic, every whole hour since the last
// one written. Through ingestBatch, the collector's own
// storage path, so visitors, installs, sources and devices are counted exactly
// as a customer's are.

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
export const DEMO_HISTORY_DAYS = 90;
// Recorded the way the uninstall link records it (collect/routes.ts).
const UNINSTALL_CLIENT_VERSION = "uninstall-url";

const floorHour = (date: Date) => new Date(Math.floor(date.getTime() / HOUR_MS) * HOUR_MS);

export async function fillDemo(
    input: { now?: Date; projectIds?: string[]; log?: (message: string) => void } = {},
): Promise<void> {
    const now = input.now ?? new Date();
    const lastHour = floorHour(now);
    const projects = await prisma.project.findMany({
        where: { isDemo: true, ...(input.projectIds ? { id: { in: input.projectIds } } : {}) },
        select: { id: true, kind: true, writeKey: true, demoFilledUntil: true },
    });
    const datasets = sharedDatasets();
    let earliest = lastHour;

    for (const project of projects) {
        const kind = project.kind === "extension" || project.kind === "app" ? project.kind : "web";
        let hour =
            project.demoFilledUntil ??
            floorHour(new Date(now.getTime() - DEMO_HISTORY_DAYS * DAY_MS));
        if (hour < earliest) earliest = hour;

        for (; hour < lastHour; hour = new Date(hour.getTime() + HOUR_MS)) {
            const visits = hourOfTraffic({ id: project.id, kind }, hour);
            for (const [visitIndex, visit] of visits.entries()) {
                await ingestBatch(
                    project.id,
                    {
                        writeKey: project.writeKey,
                        client: visit.client,
                        // An app's uninstaller sends an ordinary event; only an extension's
                        // comes from the uninstall link.
                        clientVersion:
                            visit.uninstall && visit.client === "extension"
                                ? UNINSTALL_CLIENT_VERSION
                                : "demo",
                        anonymousId: visit.anonymousId,
                        ...(visit.appVersion ? { appVersion: visit.appVersion } : {}),
                        // Ids from the hour and position, so a repeated run stores nothing
                        // twice: the collector keeps one row per project and event id.
                        events: visit.events.map((event, eventIndex) => ({
                            ...event,
                            id: `demo-${hour.toISOString()}-${visitIndex}-${eventIndex}`,
                        })),
                    },
                    {
                        location: visit.location,
                        device: visit.device,
                        language: visit.language,
                        resolve: (props) => resolveSource(props, datasets),
                        countTowardActivity: !visit.uninstall,
                    },
                );
            }
            await prisma.project.update({
                where: { id: project.id },
                data: { demoFilledUntil: new Date(hour.getTime() + HOUR_MS) },
            });
            if (hour.getUTCHours() === 0)
                input.log?.(`demo ${project.id}: ${hour.toISOString().slice(0, 10)}`);
        }
    }

    // The reports read daily totals, so recompute every day just written.
    if (projects.length > 0 && earliest < lastHour) {
        const days = Math.ceil((now.getTime() - earliest.getTime()) / DAY_MS) + 1;
        await runRollup({
            now,
            projectIds: projects.map((project) => project.id),
            recomputeDays: days,
        });
    }
}

// The hourly run's: the demo's data only where the demo is on (edition.ts).
export async function fillDemoIfOn(input: Parameters<typeof fillDemo>[0] = {}): Promise<void> {
    if (!demoOn()) return;
    await fillDemo(input);
}
