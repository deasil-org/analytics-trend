import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { LOCALES } from "../web/app/i18n/locales.ts";
import { localePrefix, type DocsLocale } from "./.vitepress/i18n/index.ts";
import { counterpart, headingIds } from "./.vitepress/translations.ts";

// How the docs' guards read a page: by its English
// path, in any language, so each guard holds every translation to what it
// holds the English to. A heading is found by its anchor, which every
// language shares; wording a guard names is the page's own, per language.

export { LOCALES, localePrefix };

const DOCS = import.meta.dirname;

/** A page in a language, by its English path: readPage("fr", "guide/goals.md") reads fr/guide/goals.md. */
export function readPage(locale: DocsLocale, page: string): string {
    return readFileSync(path.join(DOCS, counterpart(page, locale)), "utf8");
}

/** The English paths of a language's pages in one folder, or of all its pages (the home included) with none named. */
export function pagesOf(locale: DocsLocale, dir?: "guide" | "reference"): string[] {
    if (!dir)
        return [
            "index.md",
            ...(["guide", "reference"] as const).flatMap((each) => pagesOf(locale, each)),
        ];
    return readdirSync(path.join(DOCS, counterpart(dir, locale)))
        .filter((name) => name.endsWith(".md"))
        .sort()
        .map((name) => `${dir}/${name}`);
}

/** Whether a page has a heading with this anchor. */
export function hasHeading(markdown: string, id: string): boolean {
    return headingIds(markdown).includes(id);
}

/** The section under the heading with this anchor, up to the next heading of its level or above; "" when there is none. */
export function section(markdown: string, id: string): string {
    const lines = markdown.split("\n");
    const start = lines.findIndex((line) => /^#{2,6}\s/.test(line) && headingIds(line)[0] === id);
    if (start < 0) return "";
    const level = /^#+/.exec(lines[start]!)![0].length;
    const end = lines.findIndex(
        (line, index) => index > start && new RegExp(`^#{1,${level}}\\s`).test(line),
    );
    return lines.slice(start + 1, end < 0 ? undefined : end).join("\n");
}

/** A phrase as a pattern that lets a page wrap it over lines. */
export function says(phrase: string, flags = ""): RegExp {
    return new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+"), flags);
}

/** A number formatted for a language as Intl writes it, with its no-break spaces as the pages write them: plain. */
export function plain(text: string): string {
    return text.replace(/[\u00a0\u202f]/g, " ");
}
