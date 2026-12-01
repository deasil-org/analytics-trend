import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LOCALES, type Locale } from "../i18n/locale.ts";

// Which docs files search_docs indexes, and the hash that says the index is as
// new as they are. The script that builds the index and the test that holds it
// to the docs both read them here, so they cannot disagree.

export const DOCS = fileURLToPath(new URL("../../../docs", import.meta.url));

/** Every indexed file (the guides and reference, in every language), relative to apps/docs with forward slashes, sorted. */
export function sourceFiles(docs = DOCS): { locale: Locale; page: string; file: string }[] {
    const files: { locale: Locale; page: string; file: string }[] = [];
    for (const locale of LOCALES) {
        for (const dir of ["guide", "reference"]) {
            const folder = locale === "en" ? dir : `${locale}/${dir}`;
            for (const name of readdirSync(path.join(docs, folder)).filter((each) =>
                each.endsWith(".md"),
            )) {
                files.push({ locale, page: `${dir}/${name}`, file: `${folder}/${name}` });
            }
        }
    }
    return files.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}

/** A docs file's text, with line endings unified so a checkout's setting does not change the hash. */
export const readSource = (file: string, docs = DOCS) =>
    readFileSync(path.join(docs, file), "utf8").replace(/\r\n/g, "\n");

/** SHA-256 over every indexed file's path and contents, in sorted order. */
export function sourceHash(docs = DOCS): string {
    const hash = createHash("sha256");
    for (const { file } of sourceFiles(docs)) hash.update(`${file}\n${readSource(file, docs)}\0`);
    return hash.digest("hex");
}
