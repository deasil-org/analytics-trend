import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES } from "../../../web/app/i18n/locales.ts";
import { docsT } from "../i18n/index.ts";
import { POPULAR_PAGES, START_CARDS } from "./home-links.ts";

// The docs home's search panel and "Start here" cards lead to pages that exist, and the home's slots show them.
const DOCS = join(import.meta.dirname, "..", "..");
const theme = readFileSync(join(import.meta.dirname, "index.ts"), "utf8");

describe("the docs home's own sections", () => {
    it.each([...POPULAR_PAGES, ...START_CARDS].map((item) => [item.link] as const))(
        "%s is a page",
        (link) => {
            expect(existsSync(join(DOCS, `${link}.md`))).toBe(true);
        },
    );

    it("offers three popular pages and three ways to install", () => {
        expect(POPULAR_PAGES).toHaveLength(3);
        expect(START_CARDS.map((card) => card.link)).toEqual([
            "/guide/install-web",
            "/guide/install-chrome",
            "/guide/install-app",
        ]);
    });

    it.each(LOCALES)("names mobile only beside the App guide, in %s", (locale) => {
        const t = docsT(locale);
        const mobile = /\b(mobile|mobiles|móviles|móveis)\b/i;
        const naming = START_CARDS.filter((card) => mobile.test(t(card.details)));
        expect(naming.map((card) => card.link)).toEqual(["/guide/install-app"]);
    });

    it("fills the home's hero and feature slots", () => {
        for (const slot of ["home-hero-image", "home-features-before", "home-features-after"])
            expect(theme).toContain(`"${slot}"`);
    });

    it("opens the site's own search from the panel, rather than a search of its own", () => {
        const panel = readFileSync(join(import.meta.dirname, "HomeSearch.vue"), "utf8");
        expect(panel).toContain("#local-search");
        expect(panel).not.toMatch(/fetch\(|https?:\/\//);
    });
});
