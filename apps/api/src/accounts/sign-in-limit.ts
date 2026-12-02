import { createHmac, randomBytes } from "node:crypto";
import { createLimiter } from "../mcp/limit.ts";

// Failed sign-ins allowed in a window, per email and per address: enough for a
// person who mistypes, far too few to guess with, and few enough that a flood
// of guesses never reaches bcrypt, whose quarter-second each would be spent in
// the process that also collects every customer's events.
export const SIGN_IN_WINDOW_MS = 15 * 60 * 1000;
const FAILED_PER_EMAIL = 10;
const FAILED_PER_ADDRESS = 30;

/**
 * The failed sign-ins of the last 15 minutes, in memory only. Neither the email
 * nor the address is held: each is a keyed hash under a key made at start and
 * never written down, as the signup and demo limits keep theirs.
 */
export function createSignInLimit() {
    const secret = randomBytes(32);
    const keyOf = (value: string) => createHmac("sha256", secret).update(value).digest("hex");
    const byEmail = createLimiter({ limit: FAILED_PER_EMAIL, windowMs: SIGN_IN_WINDOW_MS });
    const byAddress = createLimiter({ limit: FAILED_PER_ADDRESS, windowMs: SIGN_IN_WINDOW_MS });
    return {
        blocked(email: string, address: string, now: number): boolean {
            return byAddress.blocked(keyOf(address), now) || byEmail.blocked(keyOf(email), now);
        },
        fail(email: string, address: string, now: number): void {
            byAddress.take(keyOf(address), now);
            byEmail.take(keyOf(email), now);
        },
        keyOf,
        /** The keys held, for the test that no email or address is among them. */
        keysHeld: () => [...byEmail.keys(), ...byAddress.keys()],
    };
}
