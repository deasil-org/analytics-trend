import { prisma } from "../db.ts";
import { billingOpenedAt, collectionStopped, stageOf } from "./lifecycle.ts";

// The projects whose account has stopped collecting: day 30 of an unpaid
// account's lifecycle onward. The collector keeps the list
// in memory, loaded once a minute (collect/paused.ts).
export async function loadStopped(now: Date, openedAt?: Date | null): Promise<string[]> {
    const opened = openedAt !== undefined ? openedAt : await billingOpenedAt();
    if (!opened) return [];
    const accounts = await prisma.account.findMany({
        where: {
            projects: { none: { isDemo: true } },
            OR: [
                { trialEndsAt: { lte: now } },
                { billingStatus: "ended" },
                { lapsedAt: { not: null } },
            ],
        },
        select: {
            plan: true,
            billingStatus: true,
            trialEndsAt: true,
            lapsedAt: true,
            dataRemovedAt: true,
            projects: { select: { id: true } },
        },
    });
    return accounts
        .filter((account) => collectionStopped(stageOf(account, opened, now).stage))
        .flatMap((account) => account.projects.map((project) => project.id));
}

const MIN_INTERVAL_MS = 60_000;

// When the collector last refused the account's events, written at most once
// a minute (as received.ts does), for the welcome-back email.
export async function noteRefused(accountId: string, now = new Date()): Promise<void> {
    await prisma.account.updateMany({
        where: {
            id: accountId,
            OR: [
                { refusedAt: null },
                { refusedAt: { lte: new Date(now.getTime() - MIN_INTERVAL_MS) } },
            ],
        },
        data: { refusedAt: now },
    });
}
