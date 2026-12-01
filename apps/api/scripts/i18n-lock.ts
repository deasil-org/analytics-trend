// Records the English the API's translations were made from, once the fr, es,
// pt and de catalogs have been brought up to date with it, as the web's scripts/i18n-lock.ts does for its own:
//
//   pnpm --filter api i18n:lock
//
// Run it only after updating the four translations. The catalog test fails on
// every English string that changed since the lock was written.
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Message } from "../src/i18n/catalog.ts";
import { lockEntries } from "../src/i18n/lock.ts";
import { MESSAGES } from "../src/i18n/messages.ts";

const entries = lockEntries(MESSAGES.en as unknown as Record<string, Record<string, Message>>);
const sorted = Object.fromEntries(
    Object.keys(entries)
        .sort()
        .map((key) => [key, entries[key]]),
);
await writeFile(
    fileURLToPath(new URL("../src/i18n/translated.lock.json", import.meta.url)),
    `${JSON.stringify(sorted, null, 2)}\n`,
);
console.log(`Locked ${Object.keys(sorted).length} entries.`);
