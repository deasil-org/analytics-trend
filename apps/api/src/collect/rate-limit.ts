// A token bucket per project: it refills at
// perSecond up to burst, and a batch takes one token per event. Kept in the
// API process, which is one process today. A bucket back at full is the same
// as no bucket, so a sweep each minute forgets those: memory holds only the
// projects sending right now.

export type RateLimiter = {
    // 0 when the events may go in; otherwise the whole seconds to wait.
    take(key: string, count: number): number;
};

export const COLLECT_RATE = { perSecond: 50, burst: 500 };

const SWEEP_MS = 60_000;

export function createRateLimiter(options: {
    perSecond: number;
    burst: number;
    now?: () => number;
}): RateLimiter {
    const now = options.now ?? Date.now;
    const buckets = new Map<string, { tokens: number; at: number }>();
    let sweptAt = now();
    const level = (bucket: { tokens: number; at: number }, at: number) =>
        Math.min(options.burst, bucket.tokens + ((at - bucket.at) / 1000) * options.perSecond);

    return {
        take(key, count) {
            const at = now();
            if (at - sweptAt >= SWEEP_MS) {
                for (const [each, bucket] of buckets)
                    if (level(bucket, at) >= options.burst) buckets.delete(each);
                sweptAt = at;
            }
            const bucket = buckets.get(key);
            const tokens = bucket ? level(bucket, at) : options.burst;
            if (tokens < count) {
                buckets.set(key, { tokens, at });
                return Math.max(1, Math.ceil((count - tokens) / options.perSecond));
            }
            buckets.set(key, { tokens: tokens - count, at });
            return 0;
        },
    };
}
