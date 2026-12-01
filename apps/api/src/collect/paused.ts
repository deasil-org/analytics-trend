import { prisma } from "../db.ts";
import { monthStart } from "../plans/usage.ts";

// The projects whose account paused collection this month, kept in memory and loaded again once a minute, so the collector
// answers a batch without a query of its own. A load that fails keeps the
// list it had: the pause must never turn into a collector that answers 500.

export type PausedProjects = { has(projectId: string): Promise<boolean> };

// A self-hosted copy's: nothing is ever paused or stopped.
export const NEVER_PAUSED: PausedProjects = { has: async () => false };

const REFRESH_MS = 60_000;

export async function loadPaused(month: Date): Promise<string[]> {
    const projects = await prisma.project.findMany({
        where: { account: { pausedFor: month } },
        select: { id: true },
    });
    return projects.map((project) => project.id);
}

export function createPausedProjects(
    options: {
        now?: () => Date;
        load?: (month: Date) => Promise<string[]>;
        onError?: (error: unknown) => void;
    } = {},
): PausedProjects {
    const now = options.now ?? (() => new Date());
    const load = options.load ?? loadPaused;
    let ids = new Set<string>();
    let loadedAt = Number.NEGATIVE_INFINITY;
    let loading: Promise<void> | null = null;

    async function refresh(): Promise<void> {
        const at = now();
        try {
            ids = new Set(await load(monthStart(at)));
        } catch (error) {
            options.onError?.(error);
        }
        loadedAt = at.getTime();
    }

    return {
        async has(projectId) {
            if (now().getTime() - loadedAt >= REFRESH_MS) {
                loading ??= refresh().finally(() => {
                    loading = null;
                });
                await loading;
            }
            return ids.has(projectId);
        },
    };
}
