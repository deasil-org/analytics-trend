// How much of the database the public demo may use at once. The cache answers
// a repeated request, but every filter, range and setting is in the address,
// so a crawler following the demo's links asks for something new each time.
// On 2026-10-16 one did, two pages a second for hours; each answer scanned raw
// events, nothing bounded how many ran together, and they held every database
// connection until the whole dashboard stopped answering.
//
// So: identical requests share one run, only `running` run at once, and only
// `waiting` more may queue. Anything past that is turned away at once with
// DemoBusy, which costs the database nothing.
//
// On 2026-11-12 another, from more addresses than any limit per address could
// catch, kept two places full for hours: two 8-second queries at a time held
// both of the droplet's cores. So one runs at a time, and only
// `startsPerMinute` new runs start in any minute, whoever asks. A request
// answered from the cache, or sharing a run already going, starts nothing.
//
// On 2026-11-13 that still left the one place always full: thirty starts a
// minute of a query that takes 8 seconds is a query running all the time, and
// Postgres held most of a core for as long as the crawl lasted. So the gate
// also counts how long the demo's runs take: once they have run for `busyMs`
// in any `busyWindowMs` (a minute in any five), new work is turned away, and
// so is work that was waiting. A person opening a few screens nobody has
// asked for lately spends seconds of that; a crawl is held to a fifth of one
// core.
//
// Not everything is counted. The list of the demo's projects is a few rows,
// and every screen asks for it before anything else: held to these limits,
// it could not be read again once a crawl had used them up, and every screen
// would close, the cached ones too. Work run with `counted: false` still
// waits its turn for a place, and is neither refused for the starts or the
// time used nor added to them.

export class DemoBusy extends Error {
    constructor() {
        super("The demo is busy");
    }
}

export type DemoGate = {
    run<T>(key: string, work: () => Promise<T>, options?: { counted?: boolean }): Promise<T>;
};

const MINUTE_MS = 60_000;

export function createDemoGate({
    running = 1,
    waiting = 8,
    startsPerMinute = 30,
    busyMs = 60_000,
    busyWindowMs = 300_000,
    now = Date.now,
}: {
    running?: number;
    waiting?: number;
    startsPerMinute?: number;
    busyMs?: number;
    busyWindowMs?: number;
    now?: () => number;
} = {}): DemoGate {
    const inFlight = new Map<string, Promise<unknown>>();
    // Each is told that its turn has come (true), or that the time ran out.
    const queue: { counted: boolean; turn: (go: boolean) => void }[] = [];
    let active = 0;
    // When each of the last minute's runs was let in, oldest first.
    let starts: number[] = [];
    // When each run now going began, and when each finished one ended and how
    // long it took.
    const going: number[] = [];
    let finished: { end: number; ms: number }[] = [];

    // How long the demo's runs have taken inside the window, the ones still
    // going included.
    function spent(at: number): number {
        finished = finished.filter((run) => run.end > at - busyWindowMs);
        let total = 0;
        for (const run of finished) total += run.ms;
        for (const began of going) total += at - began;
        return total;
    }

    function place(counted: boolean): Promise<void> | null {
        const at = now();
        starts = starts.filter((start) => start > at - MINUTE_MS);
        if (counted && (starts.length >= startsPerMinute || spent(at) >= busyMs)) return null;
        if (active < running) {
            if (counted) starts.push(at);
            active += 1;
            return Promise.resolve();
        }
        if (queue.length >= waiting) return null;
        if (counted) starts.push(at);
        return new Promise((resolve, reject) =>
            queue.push({
                counted,
                turn: (go) => {
                    if (!go) return reject(new DemoBusy());
                    active += 1;
                    resolve();
                },
            }),
        );
    }

    function release(): void {
        active -= 1;
        // A run that used the last of the time leaves nothing for whoever waited
        // through it: they are turned away, as anyone arriving now would be.
        if (spent(now()) >= busyMs) {
            const waited = queue.splice(0);
            for (const each of waited) {
                if (each.counted) each.turn(false);
                else queue.push(each);
            }
        }
        queue.shift()?.turn(true);
    }

    async function timed<T>(work: () => Promise<T>, counted: boolean): Promise<T> {
        const began = now();
        if (counted) going.push(began);
        try {
            return await work();
        } finally {
            if (counted) {
                going.splice(going.indexOf(began), 1);
                const end = now();
                finished.push({ end, ms: end - began });
            }
            release();
        }
    }

    return {
        run<T>(
            key: string,
            work: () => Promise<T>,
            { counted = true }: { counted?: boolean } = {},
        ): Promise<T> {
            const shared = inFlight.get(key);
            if (shared) return shared as Promise<T>;

            const ready = place(counted);
            if (!ready) return Promise.reject(new DemoBusy());

            // Forgotten once settled, a failure included: the cache keeps answers,
            // and a failed run must not be handed to whoever asks next.
            const result = ready
                .then(() => timed(work, counted))
                .finally(() => inFlight.delete(key));
            inFlight.set(key, result);
            return result;
        },
    };
}
