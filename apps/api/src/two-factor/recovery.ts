import { createHash, randomInt } from "node:crypto";

// Recovery codes: ten, each xxxx-xxxx of lowercase letters
// and digits. About 40 random bits each, so plain SHA-256 is enough to store
// them, as with the other one-time tokens (promise 1.6).

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const COUNT = 10;

function newCode(): string {
    const chars = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]);
    return `${chars.slice(0, 4).join("")}-${chars.slice(4).join("")}`;
}

export function newRecoveryCodes(): string[] {
    const codes = new Set<string>();
    while (codes.size < COUNT) codes.add(newCode());
    return [...codes];
}

/** Capitals and a missing dash, as people type them; null if it cannot be one. */
export function normaliseRecoveryCode(input: string): string | null {
    const chars = input.toLowerCase().replace(/[\s-]/g, "");
    return /^[a-z0-9]{8}$/.test(chars) ? `${chars.slice(0, 4)}-${chars.slice(4)}` : null;
}

export function hashRecoveryCode(code: string): string {
    return createHash("sha256").update(code).digest("hex");
}
