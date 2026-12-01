import { describe, expect, it } from "vitest";
import { docsT, type DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, localePrefix, readPage, says } from "./docs-pages.ts";

// The docs say what the home page says: product analytics for websites,
// browser extensions, and mobile, desktop and server apps, with no one kind of client
// as the product's identity. Search engines and AI assistants summarise the
// site description, the docs home and the "What is" page first, in every
// language.
const WORDING: Record<
    DocsLocale,
    { lead: string; appsButton: string; surfaces: string[]; mobile: RegExp }
> = {
    en: {
        lead: "Privacy-first product analytics for websites, browser extensions, and mobile, desktop and server apps",
        appsButton: "Mobile, desktop and server apps",
        surfaces: ["websites", "browser extensions", "HTTP"],
        mobile: /\bmobile\b/i,
    },
    fr: {
        lead: "Analyse produit respectueuse de la vie privée pour les sites web, les extensions de navigateur et les applications mobiles, de bureau et serveur",
        appsButton: "Applications mobiles, de bureau et serveur",
        surfaces: ["sites web", "extensions de navigateur", "HTTP"],
        mobile: /\bmobiles?\b/i,
    },
    es: {
        lead: "Analítica de producto centrada en la privacidad para sitios web, extensiones de navegador y aplicaciones móviles, de escritorio y de servidor",
        appsButton: "Aplicaciones móviles, de escritorio y de servidor",
        surfaces: ["sitios web", "extensiones de navegador", "HTTP"],
        mobile: /móvil(es)?/i,
    },
    pt: {
        lead: "Análise de produto focada em privacidade para sites, extensões de navegador e aplicativos móveis, de desktop e de servidor",
        appsButton: "Aplicativos móveis, de desktop e de servidor",
        surfaces: ["sites", "extensões de navegador", "HTTP"],
        mobile: /móve(l|is)/i,
    },
    de: {
        lead: "Datenschutzfreundliche Produktanalyse für Websites, Browsererweiterungen sowie mobile, Desktop- und Server-Apps",
        appsButton: "Mobile, Desktop- und Server-Apps",
        surfaces: ["Websites", "Browsererweiterung", "HTTP"],
        mobile: /\bmobile\b/i,
    },
};

describe.each(LOCALES)("the docs' positioning in %s", (locale) => {
    const words = WORDING[locale];
    const p = localePrefix(locale);
    const hero = readPage(locale, "index.md").split("features:")[0]!;
    const opening = readPage(locale, "guide/what-is-analyticstrend.md").split("\n## ")[0]!;

    it("describes the site as product analytics for websites and apps", () => {
        expect(docsT(locale)("siteDescription")).toMatch(says(words.lead));
    });

    it("leads the docs home with product analytics, not with one kind of client", () => {
        expect(hero).not.toMatch(/store rejection/i);
        expect(hero).toMatch(new RegExp(`tagline: >\\n\\s+${says(words.lead).source}`));
        const links = [...hero.matchAll(/link: (\S+)/g)].map(([, link]) => link);
        expect(links.slice(0, 4)).toEqual([
            `${p}/guide/what-is-analyticstrend`,
            `${p}/guide/install-web`,
            `${p}/guide/install-chrome`,
            `${p}/guide/install-app`,
        ]);
        expect(hero).toMatch(
            new RegExp(`text: ${says(words.appsButton).source}\\n\\s+link: ${p}/guide/install-app`),
        );
    });

    it("opens What is AnalyticsTrend with every way in", () => {
        for (const surface of words.surfaces) expect(opening).toMatch(says(surface));
        expect(opening).not.toMatch(/^Product analytics for browser extensions and for websites/m);
    });

    // Mobile is named only where the App guide is a click away, so nobody is
    // told of a platform without being shown how to measure it.
    it("names mobile only alongside the App guide", () => {
        for (const text of [hero, opening]) {
            expect(text).toMatch(words.mobile);
            expect(text).toContain(`${p}/guide/install-app`);
        }
    });
});
