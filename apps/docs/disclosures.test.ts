import { describe, expect, it } from "vitest";
import { REGIONS } from "../api/src/collect/regions.ts";
import type { DocsLocale } from "./.vitepress/i18n/index.ts";
import { LOCALES, readPage, says } from "./docs-pages.ts";

// The store-policy table is written to be copied into Chrome Web Store and
// Mozilla disclosures. A kind of data collected but missing from it becomes an
// understated disclosure in every extension that trusted the page, so each
// kind "What it collects" names must be in the table too, in every language.

type Kind =
    | "random identifier"
    | "country"
    | "region"
    | "browser family"
    | "device type"
    | "language"
    | "version of your";

// "version of your": the version of the product, when one is sent.
const KINDS: Record<DocsLocale, Record<Kind, RegExp>> = {
    en: {
        "random identifier": /random identifier/i,
        country: /country/i,
        region: /region/i,
        "browser family": /browser family/i,
        "device type": /device type/i,
        language: /language/i,
        "version of your": /version of your/i,
    },
    fr: {
        "random identifier": /identifiant aléatoire/i,
        country: /pays/i,
        region: /région/i,
        "browser family": /famille d[ue] navigateur/i,
        "device type": /type d’appareil/i,
        language: /langue/i,
        "version of your": /version de votre/i,
    },
    es: {
        "random identifier": /identificador aleatorio/i,
        country: /país/i,
        region: /región/i,
        "browser family": /familia del? navegador/i,
        "device type": /tipo de dispositivo/i,
        language: /idioma/i,
        "version of your": /versión de tu/i,
    },
    pt: {
        "random identifier": /identificador aleatório/i,
        country: /país/i,
        region: /região/i,
        "browser family": /família d[eo] navegador/i,
        "device type": /tipo de dispositivo/i,
        language: /idioma/i,
        "version of your": /versão da sua/i,
    },
    de: {
        "random identifier": /zufällige Kennung/i,
        country: /Land/i,
        region: /Region/i,
        "browser family": /Browserfamilie/i,
        "device type": /Gerätetyp/i,
        language: /Sprache/i,
        "version of your": /Version Ihrer/i,
    },
};

const WORDING: Record<
    DocsLocale,
    { countries: string; neverATown: string; visible: string; neverAField: RegExp }
> = {
    en: {
        countries: "countries",
        neverATown: "Never a town",
        visible: "how long a page was visible",
        neverAField: /never[^.]*\bfield/i,
    },
    fr: {
        countries: "pays",
        neverATown: "Jamais une ville",
        visible: "pendant laquelle une page a été visible",
        neverAField: /jamais[^.]*\bchamp/i,
    },
    es: {
        countries: "países",
        neverATown: "Nunca una ciudad",
        visible: "cuánto tiempo estuvo visible una página",
        neverAField: /nunca[^.]*\bcampo/i,
    },
    pt: {
        countries: "países",
        neverATown: "Nunca uma cidade",
        visible: "quanto tempo uma página ficou visível",
        neverAField: /nunca[^.]*\bcampo/i,
    },
    de: {
        countries: "Ländern",
        neverATown: "Nie eine Stadt",
        visible: "wie lange eine Seite sichtbar war",
        neverAField: /nie[^.]*\bFeld/i,
    },
};

// A country's name as Intl gives it, each word's ending free to change, as
// German declines it after an article: das Vereinigte Königreich.
function declined(name: string): RegExp {
    const words = name
        .split(" ")
        .map(
            (word) =>
                word.replace(/(es|en|er|e)$/u, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
                "\\p{L}*",
        );
    return new RegExp(words.join("\\s+"), "u");
}

describe.each(LOCALES)("in %s", (locale) => {
    const storePolicy = readPage(locale, "guide/store-policy.md");
    const whatItCollects = readPage(locale, "guide/what-is-analyticstrend.md");
    const collectorApi = readPage(locale, "reference/collector-api.md");
    const webSdk = readPage(locale, "reference/web-sdk.md");
    const words = WORDING[locale];

    describe("what is collected", () => {
        it.each(Object.keys(KINDS.en) as Kind[])("names the %s on both pages", (kind) => {
            expect(whatItCollects).toMatch(KINDS[locale][kind]);
            expect(storePolicy).toMatch(KINDS[locale][kind]);
        });
    });

    describe("privacy signals", () => {
        it("says on both pages that Global Privacy Control is honoured", () => {
            expect(whatItCollects).toMatch(says("Global Privacy Control"));
            expect(storePolicy).toMatch(says("Global Privacy Control"));
        });
    });

    describe("location", () => {
        const countries = Object.keys(REGIONS);

        it("says on What it collects that no town is collected", () => {
            // Promise 1.3: a country and a region, nothing finer. privacy.test.ts
            // holds the schema to it, regions.ts the data; this holds the page.
            expect(whatItCollects).toMatch(says(words.neverATown));
        });

        it("names every country whose regions are recorded, and how many there are", () => {
            // regions.ts is the list; a country added there and not here would be a
            // region collected without being disclosed.
            const names = new Intl.DisplayNames([locale], { type: "region" });
            for (const country of countries)
                expect(whatItCollects).toMatch(declined(names.of(country)!));
            expect(whatItCollects).toMatch(says(`${countries.length} ${words.countries}`));
            expect(storePolicy).toMatch(says(`${countries.length} ${words.countries}`));
        });

        // The Chrome form's own English box name, in every language.
        it("tells extension authors how each store counts it", () => {
            expect(storePolicy).toContain("**Location**");
            expect(storePolicy).toContain("locationInfo");
        });
    });

    describe("the collector API page", () => {
        it.each(["country", "region", "browser family", "device type"] as const)(
            "names the %s it works out",
            (kind) => {
                expect(collectorApi).toMatch(KINDS[locale][kind]);
            },
        );
    });

    // Visible time is a website's only: the web SDK sends it,
    // extensions never do, so the store-policy table, which is for extensions,
    // does not list it. What it collects, the collector API page and the web SDK
    // reference must, in the same words.
    describe("visible time", () => {
        it.each([
            ["What it collects", whatItCollects],
            ["the collector API page", collectorApi],
            ["the web SDK reference", webSdk],
        ])("is named on %s", (_, page) => {
            expect(page).toMatch(says(words.visible, "i"));
        });
    });

    // Form submissions are a website's only (web SDK 0.7.0),
    // off until a site turns them on: What it collects, the collector API page and
    // the web SDK reference name them, and that only the form's id or name is kept.
    describe("form submissions", () => {
        it.each([
            ["What it collects", whatItCollects],
            ["the collector API page", collectorApi],
            ["the web SDK reference", webSdk],
        ])("are named on %s, with what is kept of a form", (_, page) => {
            expect(page).toContain("form_submit");
            expect(page).toContain("$form");
            expect(page).toMatch(words.neverAField);
        });
    });
});
