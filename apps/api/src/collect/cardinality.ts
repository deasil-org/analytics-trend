import { LIMITS } from "@analyticstrend/event-schema";
import { RAW_RETENTION_DAYS, ROLLUP_RECOMPUTE_DAYS } from "../analytics/rollup.ts";
import { prisma } from "../db.ts";
import { ENGAGEMENT_EVENT } from "../visits/signal.ts";

// How far back to look in raw events for names the rollup has not yet
// summarised. This window comes from the rollup job itself
// (ROLLUP_RECOMPUTE_DAYS, the number of days runRollup recomputes).
//
// Agreeing with the rollup is necessary but not sufficient, and asserting
// only that was the bug here: the two windows were in sync with each other
// and both wrong against the window that actually matters, which is the one
// validateBatch accepts a timestamp in. A name stamped three to seven days
// back was inside the acceptance window but outside both of these, so it
// appeared in neither DailyEventCount nor this lookback, never counted
// against the budget, and the cap could be bypassed simply by back-dating.
// ROLLUP_RECOMPUTE_DAYS is now derived from LIMITS.MAX_CLOCK_SKEW_MS, so
// this window covers every timestamp the wire contract admits.

// A name counts as known if it has been rolled up (memory that survives the
// 90-day raw pruning) or if it was accepted recently enough that no rollup
// has summarised it yet. Reading only the rollup table would leave the cap
// unenforced in the window between a name's first use and the next rollup,
// which is unbounded in aggregate across requests.
export async function filterByCardinality(
    projectId: string,
    names: string[],
    now: Date = new Date(),
): Promise<{ allowed: string[]; rejected: string[] }> {
    // The SDK's own signal is always allowed and never spends the budget:
    // a site cannot lose its visit durations to a full list.
    const unique = [...new Set(names)].filter((name) => name !== ENGAGEMENT_EVENT);
    const since = new Date(now.getTime() - ROLLUP_RECOMPUTE_DAYS * 86_400_000);

    // groupBy, not findMany + distinct. Prisma does not push `distinct` down
    // into SQL for findMany: it emits a plain SELECT with no DISTINCT and no
    // LIMIT, streams every matching row back to Node and de-duplicates in
    // JavaScript. On this path that meant one row per raw event in the lookback
    // window, plus one row per DailyEventCount row for the project's entire
    // history, on every accepted collect request — and the second term grows
    // without bound, because that table is deliberately never pruned. groupBy
    // compiles to a GROUP BY in Postgres, so only the distinct names cross the
    // wire and the result is bounded by MAX_DISTINCT_EVENT_NAMES by
    // construction. Same ruling as analytics/queries.ts, where the identical
    // shape became a COUNT(DISTINCT).
    //
    // Only names sent in the last RAW_RETENTION_DAYS count, as the naming
    // guide says: a name nobody sends any more frees its place. Counting the
    // whole history let anyone who read a site's public write key fill the
    // list with junk once and refuse every new name the site ever sent.
    const remembered = new Date(now.getTime() - RAW_RETENTION_DAYS * 86_400_000);
    const [rolledUp, recent] = await Promise.all([
        prisma.dailyEventCount.groupBy({
            by: ["name"],
            where: { projectId, day: { gte: remembered } },
        }),
        prisma.event.groupBy({
            by: ["name"],
            where: { projectId, ts: { gte: since } },
        }),
    ]);

    const known = new Set([...rolledUp, ...recent].map((row) => row.name));
    known.delete(ENGAGEMENT_EVENT);

    const allowed: string[] = [];
    const rejected: string[] = [];
    let budget = LIMITS.MAX_DISTINCT_EVENT_NAMES - known.size;

    for (const name of unique) {
        if (known.has(name)) {
            allowed.push(name);
        } else if (budget > 0) {
            allowed.push(name);
            known.add(name);
            budget -= 1;
        } else {
            rejected.push(name);
        }
    }

    return {
        allowed: names.includes(ENGAGEMENT_EVENT) ? [...allowed, ENGAGEMENT_EVENT] : allowed,
        rejected,
    };
}
