import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, pagesOf, readPage } from "./docs-pages.ts";

// Self-hosting is not offered until launch day, when this repository becomes
// public and these checks give way to ones that say so. Until then a page may
// say it is coming, in a line that says it is not available yet; none offers it today,
// has a guide for it, or tells readers to clone the repository. German says
// Self-Hosting, since "selbst hosten" is also how the web guide says to serve
// the script file from your own site.
const SELF_HOSTING: Record<DocsLocale, RegExp> = {
    en: /self-host/i,
    fr: /auto-?héberg/i,
    es: /alojamiento propio|autoaloj/i,
    pt: /auto-?hosped/i,
    de: /self-host|selbst-?hosting/i,
};
const NOT_YET =
    /not yet|will be available|pas encore|sera disponible|todavía no|estará disponible|ainda não|estará disponível|noch nicht|verfügbar sein/i;

describe.each(LOCALES)("the public docs in %s", (locale) => {
    it.each(pagesOf(locale))("%s does not offer self-hosting", (page) => {
        const text = readPage(locale, page);
        for (const line of text.split("\n").filter((row) => SELF_HOSTING[locale].test(row))) {
            expect(line).toMatch(NOT_YET);
        }
        expect(text).not.toContain("/guide/self-hosting");
        expect(text).not.toContain("/guide/operating");
        expect(text).not.toContain("deasil-org/analytics-trend.git");
    });

    it("have no self-hosting or operating page", () => {
        expect(pagesOf(locale)).not.toContain("guide/self-hosting.md");
        expect(pagesOf(locale)).not.toContain("guide/operating.md");
    });

    it("say on the capabilities page that self-hosting is not offered yet", () => {
        const row = readPage(locale, "reference/capabilities.md")
            .split("\n")
            .find((line) => SELF_HOSTING[locale].test(line));
        expect(row).toMatch(NOT_YET);
    });
});

describe("the sidebar", () => {
    it("has no section for running your own", () => {
        expect(
            readFileSync(path.join(import.meta.dirname, ".vitepress", "config.ts"), "utf8"),
        ).not.toContain("Running your own");
    });
});

// Until launch the source repository is private: a link to it is a 404 for
// every reader.
// The public integrations repository and the Tag Manager template's own
// repository, which the gallery requires to be public,
// are the GitHub links that work.
const PRIVATE_REPOSITORY = /github\.com\/deasil-org\/analytics-trend(?!-integrations|-gtm)/;

describe("links to GitHub", () => {
    it("never point at the private repository, from the header or any page", () => {
        const config = readFileSync(
            path.join(import.meta.dirname, ".vitepress", "config.ts"),
            "utf8",
        );
        expect(config).not.toMatch(PRIVATE_REPOSITORY);
        for (const locale of LOCALES)
            for (const page of pagesOf(locale))
                expect(readPage(locale, page), `${locale}/${page}`).not.toMatch(PRIVATE_REPOSITORY);
    });
});

// Self-hosting is coming free, as open source, not as the paid Docker package
// once planned. Until launch day the capabilities row says only that it is
// coming, with no word of price or packaging. (The FAQ that says the same is
// the marketing site's, in deasil-org/analytics-trend-web.)
const PAID = /paid|payant|de pago|pag[ao]|kostenpflichtig|Docker/i;

describe.each(LOCALES)("what %s says about self-hosting before launch", (locale) => {
    it("on the capabilities page, says it is coming, and nothing about price", () => {
        const row = readPage(locale, "reference/capabilities.md")
            .split("\n")
            .find((line) => SELF_HOSTING[locale].test(line))!;
        expect(row).toMatch(NOT_YET);
        expect(row).not.toMatch(PAID);
    });
});
