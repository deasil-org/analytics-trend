import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Message } from "../../../web/app/i18n/catalog.ts";
import { lockEntries } from "../../../web/app/i18n/lock.ts";
import {
    CATALOGS,
    SAME_AS_ENGLISH,
    docsT,
    languageHref,
    localeOfPath,
    localePrefix,
    pagePathIn,
    type DocsLocale,
} from "./index.ts";

// The docs theme's words, held as the web's catalogs are: the type check refuses a missing or misspelt key; these catch what a
// type cannot see.

const english = CATALOGS.en as Record<string, Message>;
const others = ["fr", "es", "pt", "de"] as const;
const forms = (message: Message): string[] =>
    typeof message === "string" ? [message] : Object.values(message);
const tokens = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[0]).sort();

describe.each(others)("the %s catalog", (locale) => {
    const translated = CATALOGS[locale] as Record<string, Message>;

    it("has every key the English has, and no other", () => {
        expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
    });

    it("keeps every placeholder the English uses", () => {
        for (const [key, message] of Object.entries(english)) {
            const want = tokens(forms(message).at(-1)!);
            for (const form of forms(translated[key]!)) expect(tokens(form), key).toEqual(want);
        }
    });

    it("gives every plural the forms the language needs", () => {
        const needed = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
        for (const [key, message] of Object.entries(translated)) {
            if (typeof message === "string") continue;
            for (const category of needed)
                expect(message, `${key} needs "${category}"`).toHaveProperty(category);
        }
    });

    it("translates every string, unless it is the same in that language", () => {
        const untranslated = Object.keys(english).filter(
            (key) =>
                JSON.stringify(translated[key]) === JSON.stringify(english[key]) &&
                !SAME_AS_ENGLISH[key]?.includes(locale),
        );
        expect(untranslated).toEqual([]);
    });
});

describe("the docs' translation lock", () => {
    // A changed English string is a stale translation in four languages.
    it("matches the English as it is now", () => {
        const locked = JSON.parse(
            readFileSync(join(import.meta.dirname, "translated.lock.json"), "utf8"),
        ) as Record<string, string>;
        const current = lockEntries({ docs: english });
        const stale = Object.keys(current).filter((key) => locked[key] !== current[key]);
        expect(
            stale,
            "These English strings changed since they were translated. Update the fr, es, pt and de catalogs, then run `pnpm --filter docs i18n:lock`.",
        ).toEqual([]);
    });
});

describe("docsT", () => {
    it("fills placeholders, writes numbers as the language does, and picks plural forms by the language's rules", () => {
        const t = (locale: DocsLocale) => docsT(locale);
        expect(t("en")("readingMinutes", { count: 1 })).toBe("1 min read");
        expect(t("fr")("readingMinutes", { count: 0 })).toBe("0 min de lecture");
        expect(t("de")("readingMinutes", { count: 12 })).toBe("12 Min. Lesezeit");
    });

    it("gives a page's address in another language", () => {
        expect(pagePathIn("guide/goals.md", "fr")).toBe("/fr/guide/goals");
        expect(pagePathIn("de/guide/goals.md", "en")).toBe("/guide/goals");
        expect(pagePathIn("pt/index.md", "es")).toBe("/es/");
        expect(pagePathIn("articles/index.md", "de")).toBe("/de/articles/");
        expect(pagePathIn("index.md", "en")).toBe("/");
    });

    // The 404 page is built once, in English, and VitePress names it after the
    // address asked for (with the base in it), so there is no French 404 to go
    // to: each language's docs home is the nearest page that exists.
    it("sends the 404 page to each language's docs home, whatever address it answers", () => {
        expect(languageHref({ relativePath: "docs/no-such-page.md", isNotFound: true }, "fr")).toBe(
            "/fr/",
        );
        expect(languageHref({ relativePath: "404.md", isNotFound: true }, "en")).toBe("/");
        expect(languageHref({ relativePath: "guide/goals.md" }, "de")).toBe("/de/guide/goals");
    });

    it("reads a page's language from its path", () => {
        expect(localeOfPath("fr/guide/goals.md")).toBe("fr");
        expect(localeOfPath("guide/goals.md")).toBe("en");
        expect(localeOfPath("france/notes.md")).toBe("en");
        expect(localePrefix("en")).toBe("");
        expect(localePrefix("pt")).toBe("/pt");
    });
});
