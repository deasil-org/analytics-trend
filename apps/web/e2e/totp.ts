import { createHmac } from "node:crypto";

// An authenticator, for the tests: RFC 6238 with every app's defaults (SHA-1,
// six digits, 30 seconds), as apps/api/src/two-factor/totp.ts checks them.

const PERIOD_MS = 30_000;
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function decodeBase32(text: string): Buffer {
    let bits = "";
    for (const char of text.replace(/[\s=]/g, "").toUpperCase()) {
        const value = BASE32.indexOf(char);
        if (value < 0) throw new Error(`not base32: ${char}`);
        bits += value.toString(2).padStart(5, "0");
    }
    return Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
}

/** The code an authenticator shows for this key at this moment. */
export function codeAt(key: string, ms: number): string {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(Math.floor(ms / PERIOD_MS)));
    const hash = createHmac("sha1", decodeBase32(key)).update(counter).digest();
    const offset = hash[hash.length - 1]! & 0x0f;
    return String((hash.readUInt32BE(offset) & 0x7f_ff_ff_ff) % 1_000_000).padStart(6, "0");
}

/**
 * A code from a step no earlier call has used, waiting for the next step when
 * it must. The API refuses a code from a step it has already seen, so a person signing in twice within 30 seconds waits too.
 */
export function authenticator(key: string): () => Promise<string> {
    let lastStep = 0;
    return async () => {
        for (;;) {
            const now = Date.now();
            const step = Math.floor(now / PERIOD_MS);
            if (step > lastStep) {
                lastStep = step;
                return codeAt(key, now);
            }
            await new Promise((resolve) => setTimeout(resolve, (step + 1) * PERIOD_MS - now + 50));
        }
    };
}
