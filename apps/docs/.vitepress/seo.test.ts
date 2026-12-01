import { describe, expect, it } from "vitest";
import type { HeadConfig } from "vitepress";
import { alternates, localeHead, ogImage, withAlternates } from "./seo.ts";

// What search engines read about each language's page: every version that exists, named and reciprocal, English as
// x-default, and each language's own sharing image.

const DOCS = "https://analyticstrend.com/docs";
const everything = () => true;
const onlyFrench = (relativePath: string) => !/^(es|pt|de)\//.test(relativePath);

describe("alternates", () => {
    it("names every version that exists, and English as x-default", () => {
        expect(alternates("fr/guide/goals.md", everything)).toEqual([
            { hreflang: "en", href: `${DOCS}/guide/goals` },
            { hreflang: "fr", href: `${DOCS}/fr/guide/goals` },
            { hreflang: "es", href: `${DOCS}/es/guide/goals` },
            { hreflang: "pt", href: `${DOCS}/pt/guide/goals` },
            { hreflang: "de", href: `${DOCS}/de/guide/goals` },
            { hreflang: "x-default", href: `${DOCS}/guide/goals` },
        ]);
    });

    it("leaves out a version not translated yet", () => {
        expect(alternates("guide/goals.md", onlyFrench).map(({ hreflang }) => hreflang)).toEqual([
            "en",
            "fr",
            "x-default",
        ]);
    });

    it("names the homes by their own addresses", () => {
        expect(alternates("de/index.md", everything)[0]).toEqual({
            hreflang: "en",
            href: `${DOCS}/`,
        });
    });
});

describe("localeHead", () => {
    const head = (relativePath: string) => localeHead(relativePath, everything);
    const metas = (entries: HeadConfig[], property: string) =>
        entries
            .filter(([tag, attrs]) => tag === "meta" && attrs.property === property)
            .map(([, attrs]) => attrs.content);

    it("links every alternate", () => {
        const links = head("guide/goals.md").filter(
            ([tag, attrs]) => tag === "link" && attrs.rel === "alternate",
        );
        expect(links.map(([, attrs]) => attrs.hreflang)).toEqual([
            "en",
            "fr",
            "es",
            "pt",
            "de",
            "x-default",
        ]);
    });

    it("writes og:locale and the other languages as alternates", () => {
        expect(metas(head("fr/guide/goals.md"), "og:locale")).toEqual(["fr_FR"]);
        expect(metas(head("fr/guide/goals.md"), "og:locale:alternate")).toEqual([
            "en_US",
            "es_ES",
            "pt_BR",
            "de_DE",
        ]);
        expect(metas(head("guide/goals.md"), "og:locale")).toEqual(["en_US"]);
    });
});

describe("each language's images", () => {
    it("gives each language its own sharing image", () => {
        expect(ogImage("en")).toBe(`${DOCS}/og.png`);
        expect(ogImage("de")).toBe(`${DOCS}/og.de.png`);
    });
});

describe("withAlternates", () => {
    it("gives each sitemap entry the versions that exist", () => {
        const [goals, home] = withAlternates([{ url: "fr/guide/goals" }, { url: "" }], onlyFrench);
        expect(goals!.links).toEqual([
            { lang: "en", url: `${DOCS}/guide/goals` },
            { lang: "fr", url: `${DOCS}/fr/guide/goals` },
            { lang: "x-default", url: `${DOCS}/guide/goals` },
        ]);
        expect(home!.links!.map(({ url }) => url)).toEqual([`${DOCS}/`, `${DOCS}/fr/`, `${DOCS}/`]);
    });
});
