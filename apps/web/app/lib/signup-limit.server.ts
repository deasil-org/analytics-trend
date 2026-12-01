import { createHmac, randomBytes } from "node:crypto";

// Two successful signups per address per 24 hours. The
// address itself is never held: only an HMAC under a key made when the process
// starts and written nowhere, so this map cannot be turned back into
// addresses. Every address whose day has passed is dropped within a second of
// the next one arriving, and a restart forgets everything, which is acceptable
// for a limit this coarse.
//
// Within a second, not at once: the demo's door (demo-door.server.ts) asks on
// every request, thousands of addresses at a time under a crawl, and going
// through all of them for each one is work a refusal must not cost. An
// address's own places are always judged as of now.
//
// A place is taken before the API is asked, not after it answers: otherwise
// requests sent at once all pass before any of them is counted (review I2).
// A signup that fails gives its place back, so only successes count.
const SWEEP_EVERY_MS = 1_000;

export function createSignupLimit(
    options: { max?: number; windowMs?: number; now?: () => number } = {},
) {
    const max = options.max ?? 2;
    const windowMs = options.windowMs ?? 86_400_000;
    const now = options.now ?? Date.now;
    const secret = randomBytes(32);
    const held = new Map<string, number[]>();

    const keyOf = (address: string) => createHmac("sha256", secret).update(address).digest("hex");

    let swept = Number.NEGATIVE_INFINITY;

    function sweep(at: number): void {
        if (at - swept < SWEEP_EVERY_MS) return;
        swept = at;
        const cutoff = at - windowMs;
        for (const [key, times] of held) {
            const recent = times.filter((time) => time > cutoff);
            if (recent.length) held.set(key, recent);
            else held.delete(key);
        }
    }

    return {
        /** A place for one signup from this address, as a function that gives it back; null when there is none. */
        take(address: string): (() => void) | null {
            const taken = now();
            sweep(taken);
            const key = keyOf(address);
            const times = (held.get(key) ?? []).filter((time) => time > taken - windowMs);
            if (times.length >= max) return null;
            held.set(key, [...times, taken]);

            let givenBack = false;
            return () => {
                if (givenBack) return;
                givenBack = true;
                const remaining = [...(held.get(key) ?? [])];
                const index = remaining.indexOf(taken);
                if (index >= 0) remaining.splice(index, 1);
                if (remaining.length) held.set(key, remaining);
                else held.delete(key);
            };
        },
        heldKeys: () => [...held.keys()],
    };
}

// One per server process: the web app runs as a single container.
export const signupLimit = createSignupLimit();
