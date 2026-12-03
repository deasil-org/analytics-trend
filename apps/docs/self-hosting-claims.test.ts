import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, localePrefix, pagesOf, readPage } from "./docs-pages.ts";

// From launch day the docs say what the code is: open source under the
// AGPL-3.0 and free to self-host, with the guide and the repository linked.
// Every page that names self-hosting says the same, and none says it is still
// to come.

const REPOSITORY = "https://github.com/deasil-org/analytics-trend";

const SELF_HOSTING: Record<DocsLocale, RegExp> = {
    en: /self-host/i,
    fr: /auto-?héberg/i,
    es: /alojamiento propio|autoaloj/i,
    pt: /auto-?hosped/i,
    de: /self-host|selbst-?hosting|selbst gehostet/i,
};
const FREE: Record<DocsLocale, RegExp> = {
    en: /\bfree\b/i,
    fr: /gratuit/i,
    es: /gratis|gratuit/i,
    pt: /grátis|gratuit/i,
    de: /kostenlos/i,
};
const NOT_YET =
    /not yet|is coming|will be available|pas encore|arrive\b|sera disponible|todavía no|en camino|estará disponible|ainda não|a caminho|estará disponível|noch nicht|kommt\b|verfügbar sein/i;

describe.each(LOCALES)("the docs in %s, about self-hosting", (locale) => {
    it("the capabilities row says it is open source under the AGPL-3.0 and free to self-host", () => {
        const row = readPage(locale, "reference/capabilities.md")
            .split("\n")
            .find((line) => line.startsWith("|") && SELF_HOSTING[locale].test(line));
        expect(row).toBeDefined();
        expect(row).toMatch(FREE[locale]);
        expect(row).toContain("AGPL-3.0");
        expect(row).toContain(`(${localePrefix(locale)}/guide/self-hosting)`);
    });

    it("no page still says it is coming", () => {
        for (const page of pagesOf(locale))
            for (const line of readPage(locale, page)
                .split("\n")
                .filter((row) => SELF_HOSTING[locale].test(row)))
                expect(line, `${locale}/${page}`).not.toMatch(NOT_YET);
    });
});

describe("the docs header", () => {
    it("links the repository, by a translated name", () => {
        const actions = readFileSync(
            path.join(import.meta.dirname, ".vitepress", "theme", "NavActions.vue"),
            "utf8",
        );
        expect(actions).toContain(`href="${REPOSITORY}"`);
        expect(actions).toMatch(/t\(["']sourceCode["']\)/);
    });
});
