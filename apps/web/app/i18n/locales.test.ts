import { describe, expect, it } from "vitest";
import {
    LOCALES,
    LOCALE_NAMES,
    OG_LOCALE,
    isLocale,
    localizePath,
    matchBrowserLanguage,
    splitLocale,
} from "./locales.ts";

describe("the locales", () => {
    it("are English first, then French, Spanish, Portuguese and German", () => {
        expect(LOCALES).toEqual(["en", "fr", "es", "pt", "de"]);
    });

    it("are named in their own language", () => {
        expect(LOCALE_NAMES).toEqual({
            en: "English",
            fr: "Français",
            es: "Español",
            pt: "Português",
            de: "Deutsch",
        });
    });

    it("each have the og:locale a social card names", () => {
        expect(OG_LOCALE).toEqual({
            en: "en_US",
            fr: "fr_FR",
            es: "es_ES",
            pt: "pt_BR",
            de: "de_DE",
        });
    });

    it("recognise only the five codes", () => {
        expect(isLocale("fr")).toBe(true);
        expect(isLocale("it")).toBe(false);
        expect(isLocale("FR")).toBe(false);
    });
});

describe("splitLocale", () => {
    it("takes the language off the front of a path", () => {
        expect(splitLocale("/fr/pricing")).toEqual({ locale: "fr", path: "/pricing" });
        expect(splitLocale("/de/login/code")).toEqual({ locale: "de", path: "/login/code" });
    });

    // One page, whichever way it is typed.
    it("reads /fr and /fr/ as the French home", () => {
        expect(splitLocale("/fr")).toEqual({ locale: "fr", path: "/" });
        expect(splitLocale("/fr/")).toEqual({ locale: "fr", path: "/" });
    });

    it("reads an unprefixed path as English", () => {
        expect(splitLocale("/pricing")).toEqual({ locale: "en", path: "/pricing" });
        expect(splitLocale("/")).toEqual({ locale: "en", path: "/" });
    });

    // An unknown code is not a language AnalyticsTrend speaks, so the path is
    // left whole and answers as whatever it is (a 404).
    it("leaves a code it does not speak in the path", () => {
        expect(splitLocale("/it/pricing")).toEqual({ locale: "en", path: "/it/pricing" });
        expect(splitLocale("/french")).toEqual({ locale: "en", path: "/french" });
    });
});

describe("localizePath", () => {
    it("puts the language in front of a path", () => {
        expect(localizePath("/pricing", "fr")).toBe("/fr/pricing");
        expect(localizePath("/", "fr")).toBe("/fr/");
    });

    it("leaves English paths as they are", () => {
        expect(localizePath("/pricing", "en")).toBe("/pricing");
        expect(localizePath("/", "en")).toBe("/");
    });

    // A campaign link that changes language must still be the same campaign.
    it("keeps the query and the fragment", () => {
        expect(localizePath("/pricing?a=1#x", "de")).toBe("/de/pricing?a=1#x");
        expect(localizePath("/?utm_source=x", "pt")).toBe("/pt/?utm_source=x");
        expect(localizePath("/#faq", "es")).toBe("/es/#faq");
    });
});

describe("matchBrowserLanguage", () => {
    it("takes the first language AnalyticsTrend speaks", () => {
        expect(matchBrowserLanguage(["zh-CN", "de"])).toBe("de");
    });

    it("gives none when English comes first", () => {
        expect(matchBrowserLanguage(["en-GB", "fr"])).toBeNull();
    });

    it("ignores case and region", () => {
        expect(matchBrowserLanguage(["FR-ca"])).toBe("fr");
        expect(matchBrowserLanguage(["pt-PT"])).toBe("pt");
        expect(matchBrowserLanguage(["es-419"])).toBe("es");
    });

    it("gives none for an empty list or only languages it does not speak", () => {
        expect(matchBrowserLanguage([])).toBeNull();
        expect(matchBrowserLanguage(["it", "ja"])).toBeNull();
    });
});
