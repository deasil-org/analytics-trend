import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// The demo's pass. The door gives a demo screen only to a
// request that carries one, and a person gets one by a press: a crawler
// follows links and presses nothing, so it takes none of the screens people
// share (demo-door.server.ts).
//
// A pass is the time it stops being good and this server's signature on that
// time, and nothing else. The time is the end of the hour after the one it
// was asked in, so everyone asking within the same hour is given the very
// same value: it cannot tell one visitor from another. It is signed, not
// encrypted, because nothing in it is secret. The signature is what stops
// anyone making a pass, or making one last longer.
//
// The browser keeps it in localStorage, never in a cookie: the public pages
// set none.

export type PassVerdict = "good" | "run-out" | "not-genuine";
export type DemoPasses = {
    /** The pass everyone asking now is given. */
    issue(): string;
    /** Good; genuine but past its time, so it may be replaced without a press; or not ours. */
    judge(pass: string | null | undefined): PassVerdict;
};

const HOUR_SECONDS = 3_600;
// How long after it has run out a pass may still be replaced without a press:
// someone who looked at the demo last week is not asked again, and a pass
// from long ago is worth nothing.
const RENEWABLE_MS = 30 * 24 * 3_600_000;
// Seconds, a dot, and 32 bytes in base64url. Anything longer is not read.
const FORM = /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/;
const LONGEST = 120;

export function createDemoPasses({
    key,
    now = Date.now,
    renewableMs = RENEWABLE_MS,
}: {
    key: Buffer;
    now?: () => number;
    renewableMs?: number;
}): DemoPasses {
    const sign = (seconds: number) =>
        createHmac("sha256", key).update(`demo-pass:${seconds}`).digest();
    // The end of the hour after this one: good for one to two hours.
    const latest = () => (Math.floor(now() / 1000 / HOUR_SECONDS) + 2) * HOUR_SECONDS;

    return {
        issue() {
            const seconds = latest();
            return `${seconds}.${sign(seconds).toString("base64url")}`;
        },
        judge(pass) {
            if (!pass || pass.length > LONGEST) return "not-genuine";
            const match = FORM.exec(pass);
            if (!match) return "not-genuine";
            const seconds = Number(match[1]);
            // Later than any pass given so far: only a clock put back, or a key
            // that got out, makes one.
            if (seconds > latest()) return "not-genuine";
            const given = Buffer.from(match[2]!, "base64url");
            const ours = sign(seconds);
            if (given.length !== ours.length || !timingSafeEqual(given, ours)) return "not-genuine";
            const past = now() - seconds * 1000;
            if (past < 0) return "good";
            return past <= renewableMs ? "run-out" : "not-genuine";
        },
    };
}

/**
 * The key passes are signed with: DEMO_PASS_KEY, 32 bytes or more in hex.
 * Unset, this process makes its own, and every pass stops being good when it
 * restarts; people then press once more.
 */
export function demoPassKey(env: Record<string, string | undefined> = process.env): Buffer {
    const hex = env.DEMO_PASS_KEY ?? "";
    return /^(?:[0-9a-f]{2}){32,}$/i.test(hex) ? Buffer.from(hex, "hex") : randomBytes(32);
}
