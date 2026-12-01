import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, pagesOf, readPage } from "./docs-pages.ts";

// There is no founding-member offer : the free
// trial is what every new account gets, and nothing is promised about later
// prices. So no public page, and no page of the site or the dashboard, makes
// one, in any language.
const FOUNDING: Record<DocsLocale, RegExp> = {
    en: /founding/i,
    fr: /fondat(eur|rice)/i,
    es: /fundador/i,
    pt: /fundador/i,
    de: /gründungs/i,
};

const WEB = path.join(import.meta.dirname, "..", "web", "app");
const screens: Array<readonly [string, string]> = ["routes", "components", "lib"].flatMap((dir) =>
    readdirSync(path.join(WEB, dir))
        .filter((name) => /\.tsx?$/.test(name) && !/\.(test|stories)\.tsx?$/.test(name))
        .map(
            (name) =>
                [
                    `web/app/${dir}/${name}`,
                    readFileSync(path.join(WEB, dir, name), "utf8"),
                ] as const,
        ),
);

describe.each(LOCALES)("the founding-member offer, in %s", (locale) => {
    it.each(pagesOf(locale))("is not made in %s", (page) => {
        expect(readPage(locale, page)).not.toMatch(FOUNDING[locale]);
    });
});

describe("the founding-member offer", () => {
    it.each(screens)("is not made in %s", (_, text) => {
        expect(text).not.toMatch(/founding/i);
    });
});
