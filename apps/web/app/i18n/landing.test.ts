import { afterEach, describe, expect, it, vi } from "vitest";
import {
    DOCS_LANDING_SCRIPT,
    LANDING_SCRIPT,
    LANGUAGE_STORAGE_KEY,
    landingTarget,
    storeLanguage,
} from "./landing.ts";
import { LOCALES } from "./locales.ts";

const arriving = {
    pathname: "/pricing",
    search: "?a=1",
    hash: "#faq",
    referrer: "https://www.google.com/",
    origin: "https://analyticstrend.com",
    languages: ["de-DE"],
    stored: null,
};

describe("landingTarget", () => {
    // Once, from outside, with no choice made, to the
    // first language the browser lists that AnalyticsTrend speaks.
    it("sends a German browser arriving from a search to the German page, query and fragment kept", () => {
        expect(landingTarget(arriving)).toBe("/de/pricing?a=1#faq");
    });

    it("sends the home page to the language's home", () => {
        expect(
            landingTarget({
                ...arriving,
                pathname: "/",
                search: "",
                hash: "",
                languages: ["fr-CA"],
            }),
        ).toBe("/fr/");
    });

    it("counts a visit with no referrer as arriving", () => {
        expect(landingTarget({ ...arriving, referrer: "" })).toBe("/de/pricing?a=1#faq");
    });

    // Moving between pages never changes language under the reader.
    it("stays put when the visitor came from another page of the site", () => {
        expect(landingTarget({ ...arriving, referrer: "https://analyticstrend.com/" })).toBeNull();
        expect(
            landingTarget({ ...arriving, referrer: "https://analyticstrend.com/docs/guide/goals" }),
        ).toBeNull();
        // A referrer policy that sends the origin alone sends it without a slash.
        expect(landingTarget({ ...arriving, referrer: "https://analyticstrend.com" })).toBeNull();
    });

    it("treats a look-alike domain as outside the site", () => {
        expect(
            landingTarget({ ...arriving, referrer: "https://analyticstrend.com.example/" }),
        ).toBe("/de/pricing?a=1#faq");
    });

    // A choice made in a switcher, or copied from the signed-in login, is where
    // the browser goes from then on.
    it("goes where the stored choice says, whatever the browser's languages", () => {
        expect(landingTarget({ ...arriving, stored: "fr" })).toBe("/fr/pricing?a=1#faq");
        expect(landingTarget({ ...arriving, stored: "pt", languages: ["en-US"] })).toBe(
            "/pt/pricing?a=1#faq",
        );
    });

    it("stays put once English has been chosen, or when what is stored is not a language", () => {
        expect(landingTarget({ ...arriving, stored: "en" })).toBeNull();
        expect(landingTarget({ ...arriving, stored: "xx" })).toBeNull();
    });

    // A choice holds across the whole site: made in the docs, the demo or a
    // public page, it is the language of the next English page opened from any
    // of them, the browser's own list still guessed only on arrival.
    it("follows a stored choice between the site's own pages too", () => {
        expect(
            landingTarget({ ...arriving, stored: "de", referrer: "https://analyticstrend.com/" }),
        ).toBe("/de/pricing?a=1#faq");
        expect(
            landingTarget({
                ...arriving,
                stored: "fr",
                referrer: "https://analyticstrend.com/docs/fr/guide/goals",
            }),
        ).toBe("/fr/pricing?a=1#faq");
        expect(
            landingTarget({
                ...arriving,
                stored: "en",
                referrer: "https://analyticstrend.com/docs/",
            }),
        ).toBeNull();
    });

    it("takes a choice into the demo's screens", () => {
        const demo = {
            ...arriving,
            pathname: "/projects/demo-web/pages",
            search: "?range=7",
            hash: "",
        };
        expect(
            landingTarget({
                ...demo,
                stored: "es",
                referrer: "https://analyticstrend.com/docs/es/",
            }),
        ).toBe("/es/projects/demo-web/pages?range=7");
    });

    // A French search result is French; nobody is moved off a translation.
    it("never moves anyone off a page that is already translated", () => {
        expect(landingTarget({ ...arriving, pathname: "/fr/pricing" })).toBeNull();
    });

    it("stays in English when English comes first", () => {
        expect(landingTarget({ ...arriving, languages: ["en-US", "fr"] })).toBeNull();
    });

    // The serialised function keeps its own list of languages; this holds it to LOCALES.
    it("knows every language AnalyticsTrend is translated into", () => {
        for (const locale of LOCALES.filter((each) => each !== "en")) {
            expect(landingTarget({ ...arriving, languages: [locale] })).toBe(
                `/${locale}/pricing?a=1#faq`,
            );
        }
    });

    it("stays in English when the browser reads none of the languages", () => {
        expect(landingTarget({ ...arriving, languages: ["ja", "it"] })).toBeNull();
    });
});

describe("LANDING_SCRIPT", () => {
    const run = () => new Function(LANDING_SCRIPT)();

    afterEach(() => {
        vi.restoreAllMocks();
        localStorage.clear();
    });

    // Reading storage throws outright in a blocked frame, and an exception in
    // the head would take the page with it.
    it("does not throw when storage cannot be read", () => {
        vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("blocked");
        });
        expect(run).not.toThrow();
    });

    it("does nothing in a browser that reads English", () => {
        const replace = vi.fn();
        vi.stubGlobal("location", {
            ...window.location,
            pathname: "/pricing",
            search: "",
            hash: "",
            origin: "https://analyticstrend.com",
            replace,
        });
        vi.spyOn(navigator, "languages", "get").mockReturnValue(["en-US"]);
        run();
        expect(replace).not.toHaveBeenCalled();
        vi.unstubAllGlobals();
    });

    it("replaces the address, so Back does not bounce, for a browser that reads Spanish", () => {
        const replace = vi.fn();
        vi.stubGlobal("location", {
            ...window.location,
            pathname: "/pricing",
            search: "",
            hash: "",
            origin: "https://analyticstrend.com",
            replace,
        });
        vi.spyOn(navigator, "languages", "get").mockReturnValue(["es-MX", "en"]);
        run();
        expect(replace).toHaveBeenCalledWith("/es/pricing");
        vi.unstubAllGlobals();
    });
});

describe("storeLanguage", () => {
    it("keeps the choice in storage, not a cookie", () => {
        storeLanguage("pt");
        expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("pt");
        expect(document.cookie).toBe("");
    });

    it("does not throw when storage cannot be written", () => {
        vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("full");
        });
        expect(() => storeLanguage("de")).not.toThrow();
        vi.restoreAllMocks();
    });
});

// The docs carry the same script, on the same origin and with the same
// stored choice, under their own prefix: their
// languages sit after /docs, not before it.
describe("landingTarget under the docs' prefix", () => {
    const docs = {
        ...arriving,
        base: "/docs",
        pathname: "/docs/guide/goals",
        search: "",
        hash: "#steps",
    };

    it("moves a docs page to the same page in the stored language, under /docs", () => {
        expect(landingTarget({ ...docs, stored: "fr" })).toBe("/docs/fr/guide/goals#steps");
    });

    it("moves the docs home to the language's docs home, by the browser's languages", () => {
        expect(landingTarget({ ...docs, pathname: "/docs/", hash: "", languages: ["de-DE"] })).toBe(
            "/docs/de/",
        );
    });

    it("never moves a docs page that is already translated", () => {
        expect(
            landingTarget({ ...docs, pathname: "/docs/fr/guide/goals", stored: "de" }),
        ).toBeNull();
    });

    // A choice made on the site holds in the docs, however they were reached;
    // with none made, a reader coming from the site stays where the link went.
    it("takes a choice made on the site into the docs", () => {
        expect(
            landingTarget({
                ...docs,
                referrer: "https://analyticstrend.com/pt/pricing",
                stored: "pt",
            }),
        ).toBe("/docs/pt/guide/goals#steps");
        expect(
            landingTarget({
                ...docs,
                referrer: "https://analyticstrend.com/pricing",
                stored: null,
            }),
        ).toBeNull();
    });

    it("leaves a path that only begins with the prefix's letters, which is not under it", () => {
        expect(landingTarget({ ...docs, pathname: "/docsearch", stored: "fr" })).toBeNull();
        expect(landingTarget({ ...docs, pathname: "/docs", hash: "", stored: "fr" })).toBe(
            "/docs/fr/",
        );
    });
});

describe("DOCS_LANDING_SCRIPT", () => {
    it("is the site's script with the docs' prefix", () => {
        expect(DOCS_LANDING_SCRIPT).toContain('base: "/docs"');
        expect(DOCS_LANDING_SCRIPT).toContain(landingTarget.toString());
    });
});
