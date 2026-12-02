import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
    codeBlocks,
    counterpart,
    englishPages,
    frontMatter,
    headingIds,
    internalLinks,
    sourceHash,
} from "./.vitepress/translations.ts";

// Every docs page in French, Spanish, Portuguese and German, each held to its
// English page: the rule that new text is
// always translated, applied to the docs. A changed English page fails until
// its four translations are brought up to date and stamped.

const DOCS = import.meta.dirname;
const LANGUAGES = ["fr", "es", "pt", "de"] as const;
const read = (page: string) => readFileSync(path.join(DOCS, page), "utf8");

/** Pages not yet translated, each with why. The list only shrinks. */
const PENDING: { page: string; why: string }[] = [];

// A title or description that is the same in a language as in English, by
// page and field: English pasted in is otherwise what an unchanged one is.
const SAME_AS_ENGLISH: Record<string, readonly string[]> = {};

const pending = new Set(PENDING.map(({ page }) => page));
const done = englishPages().filter((page) => !pending.has(page));

/** Every page under a language's folder, relative to apps/docs. */
function pagesUnder(locale: string): string[] {
    const root = path.join(DOCS, locale);
    if (!existsSync(root)) return [];
    return (readdirSync(root, { recursive: true }) as string[])
        .filter((name) => name.endsWith(".md"))
        .map((name) => `${locale}/${name.replaceAll("\\", "/")}`);
}

describe.each(LANGUAGES)("the %s docs", (locale) => {
    // A page left behind when its English one is renamed or removed would stay
    // published and indexed in one language only.
    it("translate only pages English has", () => {
        const english = new Set(englishPages().map((page) => counterpart(page, locale)));
        expect(pagesUnder(locale).filter((page) => !english.has(page))).toEqual([]);
    });

    it.each(done)("have %s", (page) => {
        expect(
            existsSync(path.join(DOCS, counterpart(page, locale))),
            `${counterpart(page, locale)} is missing`,
        ).toBe(true);
    });

    describe.each(done.filter((page) => existsSync(path.join(DOCS, counterpart(page, locale)))))(
        "%s",
        (page) => {
            const english = read(page);
            const translation = read(counterpart(page, locale));

            it("was translated from the English as it is now", () => {
                expect(
                    frontMatter(translation).source,
                    `${page} changed since it was translated. Update the fr, es, pt and de pages, then run pnpm --filter docs i18n:stamp ${page}.`,
                ).toBe(sourceHash(path.join(DOCS, page)));
            });

            // Links from the website, the emails and other pages land on these.
            it("keeps the English page's heading anchors", () => {
                expect(headingIds(translation)).toEqual(headingIds(english));
            });

            // A reader copies these; a translated comment or a changed value is a bug.
            it("keeps the English page's code exactly", () => {
                expect(codeBlocks(translation)).toEqual(codeBlocks(english));
            });

            it("links within its own language", () => {
                const own = internalLinks(translation);
                expect(own.filter((link) => !link.startsWith(`/${locale}/`))).toEqual([]);
                expect(own.map((link) => link.slice(locale.length + 1))).toEqual(
                    internalLinks(english),
                );
            });

            it("keeps the English dates and layout, and translates the title and description", () => {
                const [ours, theirs] = [frontMatter(translation), frontMatter(english)];
                for (const field of ["published", "updated", "layout"])
                    expect(ours[field], field).toBe(theirs[field]);
                for (const field of ["title", "description"]) {
                    if (theirs[field] && !SAME_AS_ENGLISH[`${page} ${field}`]?.includes(locale))
                        expect(ours[field], field).not.toBe(theirs[field]);
                }
            });
        },
    );
});

describe("what is pending", () => {
    // Release 3 is every page in every language; a new page ships translated.
    it("has nothing left to translate", () => {
        expect(PENDING).toEqual([]);
    });

    it("lists only pages not yet translated", () => {
        const finished = PENDING.filter(({ page }) =>
            LANGUAGES.every((locale) => {
                const file = path.join(DOCS, counterpart(page, locale));
                return (
                    existsSync(file) &&
                    frontMatter(readFileSync(file, "utf8")).source ===
                        sourceHash(path.join(DOCS, page))
                );
            }),
        );
        expect(
            finished.map(({ page }) => page),
            "Translated in all four languages: take these off PENDING.",
        ).toEqual([]);
    });
});

describe("the guard's own reading", () => {
    it("reads a heading's own anchor, or the one VitePress gives it", () => {
        expect(
            headingIds(
                "## Ce qu’il collecte {#what-it-collects}\n### Sources\n```md\n## not a heading\n```\n## What it *collects*: the [events](/x)",
            ),
        ).toEqual(["what-it-collects", "sources", "what-it-collects-the-events"]);
    });

    it("reads links to docs pages, not to other sites or inside code", () => {
        expect(
            internalLinks(
                "[a](/fr/guide/goals#x) [b](https://x.com) [c](./naming.md)\n```\n[d](/guide/y)\n```",
            ),
        ).toEqual(["/fr/guide/goals#x"]);
    });

    it("reads code blocks whole, fences included", () => {
        expect(codeBlocks("text\n```ts\nconst a = 1;\n```\nmore")).toEqual([
            "```ts\nconst a = 1;\n```",
        ]);
        // Inside a list item, a block is indented with its item.
        expect(codeBlocks("- iOS:\n\n  ```swift\n  let a = 1\n  ```\n\n  // not code\n")).toEqual([
            "  ```swift\n  let a = 1\n  ```",
        ]);
        expect(headingIds("- item\n\n  ```md\n  ## not a heading\n  ```\n")).toEqual([]);
    });

    it("lists every English page", () => {
        expect(englishPages()).toContain("index.md");
        expect(englishPages()).toContain("guide/goals.md");
        expect(englishPages()).toHaveLength(35);
    });
});
