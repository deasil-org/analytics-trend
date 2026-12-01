// Records in each translation the English page it was translated from,
// once its French, Spanish, Portuguese and German
// pages have been brought up to date with the English:
//
//   pnpm --filter docs i18n:stamp guide/goals.md [articles/cookieless-analytics.md …]
//
// Run it only after updating the four translations: translations.test.ts
// fails on every page whose English changed since its stamp, and this is what
// tells it the translations have been made again.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { counterpart, sourceHash } from "../.vitepress/translations.ts";

const DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const pages = process.argv.slice(2);
if (pages.length === 0) throw new Error("Name the English pages to stamp, such as guide/goals.md.");

for (const page of pages) {
    const english = path.join(DOCS, page);
    if (!existsSync(english)) throw new Error(`There is no English page ${page}.`);
    const hash = sourceHash(english);
    const files = (["fr", "es", "pt", "de"] as const).map((locale) =>
        path.join(DOCS, counterpart(page, locale)),
    );
    const missing = files.filter((file) => !existsSync(file));
    if (missing.length)
        throw new Error(
            `${page} is not translated into every language yet: ${missing.map((file) => path.relative(DOCS, file)).join(", ")}.`,
        );
    for (const file of files) {
        const text = readFileSync(file, "utf8");
        const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
        let stamped: string;
        if (!block) stamped = `---\nsource: ${hash}\n---\n\n${text}`;
        else if (/^source:.*$/m.test(block[1]!))
            stamped = text.replace(block[0], block[0].replace(/^source:.*$/m, `source: ${hash}`));
        else stamped = text.replace(block[0], `---\n${block[1]}\nsource: ${hash}\n---`);
        writeFileSync(file, stamped);
    }
    console.log(`Stamped ${page} (${hash}) in fr, es, pt and de.`);
}
