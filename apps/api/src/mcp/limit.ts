// A sliding window of calls per key (60 a minute per token).
// In memory, as the API's other limits are: there is one API process.
//
// Some keys are anyone's choosing, such as a made-up code sent to the token
// endpoint, so the work a call does must not grow with the keys held. A take
// looks only at its own key; keys whose window has emptied are swept at most
// once a window; and a limiter holds at most `maxKeys` keys, letting go of the
// oldest when a new one would pass that. Letting go of a key only forgets its
// count, so a flood of new keys can make a limit more lenient for a moment,
// never refuse someone who has not reached it.
export function createLimiter({
    limit,
    windowMs,
    maxKeys = 50_000,
}: {
    limit: number;
    windowMs: number;
    maxKeys?: number;
}) {
    // A Map iterates in insertion order, so the first key is the oldest held.
    const calls = new Map<string, number[]>();
    let sweptAt = Number.NEGATIVE_INFINITY;
    let looked = 0;

    /** The key's calls still in the window; the key is forgotten when none are. */
    function recent(key: string, now: number): number[] {
        const times = calls.get(key);
        if (!times) return [];
        const kept = times.filter((time) => time > now - windowMs);
        if (kept.length === 0) calls.delete(key);
        else if (kept.length !== times.length) calls.set(key, kept);
        return kept;
    }

    function sweep(now: number) {
        if (now - sweptAt < windowMs) return;
        sweptAt = now;
        // Deleting the key in hand while iterating a Map is safe.
        for (const key of calls.keys()) {
            looked += 1;
            recent(key, now);
        }
    }

    return {
        take(key: string, now: number): { ok: true } | { ok: false; retryAfterSeconds: number } {
            sweep(now);
            const times = recent(key, now);
            if (times.length >= limit) {
                return {
                    ok: false,
                    retryAfterSeconds: Math.max(1, Math.ceil((times[0]! + windowMs - now) / 1000)),
                };
            }
            if (times.length === 0) {
                while (calls.size >= maxKeys) calls.delete(calls.keys().next().value!);
                calls.set(key, [now]);
            } else {
                times.push(now);
                calls.set(key, times);
            }
            return { ok: true };
        },
        /** Whether the next take would be refused, without taking one. */
        blocked(key: string, now: number): boolean {
            return recent(key, now).length >= limit;
        },
        /** How many keys are held, for the test that they are forgotten. */
        size: () => calls.size,
        /** The keys held, for the test that a limit keeps nothing it should not. */
        keys: () => [...calls.keys()],
        /** How many keys the sweeps have looked at, for the test that a take does not walk them all. */
        keysLooked: () => looked,
    };
}
