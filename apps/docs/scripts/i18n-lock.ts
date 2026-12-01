// Records the English the docs theme's translations were made from, once the
// fr, es, pt and de catalogs have been brought up to date with it,
// as the web's own lock does:
//
//   pnpm --filter docs i18n:lock
//
// Run it only after updating the four translations. The catalog test fails on
// every English string that changed since the lock was written.
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { lockEntries } from "../../web/app/i18n/lock.ts";
import { CATALOGS } from "../.vitepress/i18n/index.ts";

const lockFile = fileURLToPath(new URL("../.vitepress/i18n/translated.lock.json", import.meta.url));
const entries = lockEntries({ docs: CATALOGS.en as Record<string, string> });
const sorted = Object.fromEntries(
    Object.entries(entries).sort(([a], [b]) => a.localeCompare(b, "en")),
);
await writeFile(lockFile, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`Locked ${Object.keys(sorted).length} entries.`);
