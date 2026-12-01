import { createHash } from "node:crypto";
import type { Message } from "./catalog.ts";

// What translated.lock.json records: a hash of each English string as it was
// when the four translations were last brought up to date. Shared by the catalog test, which compares, and scripts/i18n-lock.ts,
// which writes. The same hashes the web's app/i18n/lock.ts writes.

export function textHash(text: string): string {
    return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

export function lockEntries(
    english: Record<string, Record<string, Message> | undefined>,
): Record<string, string> {
    const entries: Record<string, string> = {};
    for (const [ns, messages] of Object.entries(english)) {
        for (const [key, message] of Object.entries(messages ?? {}))
            entries[`${ns}.${key}`] = textHash(JSON.stringify(message));
    }
    return entries;
}
