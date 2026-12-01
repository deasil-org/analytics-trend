// Records the English the translations were made from, once the fr, es, pt and
// de catalogs have been brought up to date with it:
//
//   pnpm --filter web i18n:lock
//
// Run it only after updating the four translations. The catalog test fails on
// every English string that changed since the lock was written, and this is
// what tells it those strings have been translated again.
import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lockEntries } from "../app/i18n/lock.ts";

const i18n = fileURLToPath(new URL("../app/i18n/", import.meta.url));
const lockFile = join(i18n, "translated.lock.json");

const english: Record<string, Record<string, string | Record<string, string>>> = {};
for (const file of (await readdir(join(i18n, "messages", "en"))).filter((name) =>
    name.endsWith(".ts"),
)) {
    const module = (await import(pathToFileURL(join(i18n, "messages", "en", file)).href)) as {
        default: Record<string, string>;
    };
    english[file.replace(/\.ts$/, "")] = module.default;
}

const entries = lockEntries(english);
const sorted = Object.fromEntries(
    Object.keys(entries)
        .sort()
        .map((key) => [key, entries[key]]),
);
await writeFile(lockFile, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`Locked ${Object.keys(sorted).length} entries.`);
