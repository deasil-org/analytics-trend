import { prisma } from "../db.ts";
import { openSecret } from "../two-factor/crypto.ts";
import { revokeWebflow, tokenHolds } from "./client.ts";

// The Webflow access we hold, kept to what privacy promise 1.17 allows: a
// token whose script was never added goes after an hour, and one Webflow no
// longer takes (the app uninstalled, or its access revoked) is deleted once
// Webflow says so. Nothing here logs a token, a site or its name.

const UNUSED_MS = 60 * 60_000;
// How often each held token is checked with Webflow.
export const CHECK_EVERY_MS = 24 * 60 * 60_000;

/** Revokes and deletes the access held an hour without our script being added. */
export async function dropUnused(fetchImpl: typeof fetch, now = Date.now()): Promise<number> {
    const stale = await prisma.webflowSite.findMany({
        where: { installed: false, createdAt: { lt: new Date(now - UNUSED_MS) } },
        select: { id: true, sealed: true },
    });
    if (stale.length === 0) return 0;
    await prisma.webflowSite.deleteMany({ where: { id: { in: stale.map((row) => row.id) } } });
    for (const row of stale) await revokeWebflow(openSecret(row.sealed), fetchImpl);
    return stale.length;
}

/**
 * Asks Webflow about each token not checked for a day, and deletes the ones it
 * refuses. A Webflow that doesn't answer leaves the token for the next run.
 */
export async function checkWebflowAccess(
    fetchImpl: typeof fetch = fetch,
    now = Date.now(),
): Promise<{ dropped: number; refused: number; kept: number; unanswered: number }> {
    const dropped = await dropUnused(fetchImpl, now);
    const due = await prisma.webflowSite.findMany({
        where: { installed: true, checkedAt: { lt: new Date(now - CHECK_EVERY_MS) } },
        select: { id: true, sealed: true },
    });
    let refused = 0;
    let kept = 0;
    let unanswered = 0;
    for (const row of due) {
        try {
            if (await tokenHolds(openSecret(row.sealed), fetchImpl)) {
                kept++;
                await prisma.webflowSite.update({
                    where: { id: row.id },
                    data: { checkedAt: new Date(now) },
                });
            } else {
                refused++;
                await prisma.webflowSite.deleteMany({ where: { id: row.id } });
            }
        } catch {
            unanswered++;
        }
    }
    return { dropped, refused, kept, unanswered };
}
