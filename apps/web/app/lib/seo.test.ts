import { describe, expect, it } from "vitest";
import { DOCS_URL, SITE_URL, canonical, docsUrl, ogImage, pageMeta, privateMeta } from "./seo.ts";

function find(tags: Record<string, string>[], key: string, value: string) {
    return tags.find((tag) => tag[key] === value);
}

describe("canonical", () => {
    it("keeps the root's trailing slash and adds none to a path", () => {
        // https://analyticstrend.com and .../ are the same page to a person and
        // two URLs to a crawler. Picking one and stating it is the entire job.
        expect(canonical("/")).toBe(`${SITE_URL}/`);
        expect(canonical("/pricing")).toBe(`${SITE_URL}/pricing`);
    });
});

describe("DOCS_URL", () => {
    it("ends in a slash, because the proxy only matches /docs/", () => {
        // Caddy routes the docs with handle_path /docs/*, which does not match the
        // bare /docs. A link without the slash reaches this app instead and 404s,
        // which is exactly what shipped once.
        expect(DOCS_URL.endsWith("/docs/")).toBe(true);
    });
});

describe("pageMeta", () => {
    const tags = pageMeta({
        title: "Pricing — AnalyticsTrend",
        description: "Free during the closed beta.",
        path: "/pricing",
        imageAlt: "AnalyticsTrend social card",
        locale: "en",
    });

    it("points the canonical, og:url and the link tag at the same URL", () => {
        // Three places state the page's address and all three have to agree. A
        // canonical that disagrees with og:url is how a share ends up attributed
        // to the wrong page.
        expect(find(tags, "rel", "canonical")?.href).toBe(`${SITE_URL}/pricing`);
        expect(find(tags, "property", "og:url")?.content).toBe(`${SITE_URL}/pricing`);
    });

    it("gives the social image an absolute URL, its size and its alt text", () => {
        const image = find(tags, "property", "og:image");
        expect(image?.content.startsWith("https://")).toBe(true);
        expect(find(tags, "property", "og:image:width")?.content).toBe("1200");
        expect(find(tags, "property", "og:image:alt")?.content).toBeTruthy();
    });

    it("asks for the large card, not the square one", () => {
        // summary crops a 1200x630 image to a square and cuts the headline in
        // half, which is worse than shipping no card at all.
        expect(find(tags, "name", "twitter:card")?.content).toBe("summary_large_image");
    });

    it("never marks a public page noindex", () => {
        expect(find(tags, "name", "robots")).toBeUndefined();
    });
});

describe("pageMeta in another language", () => {
    const tags = pageMeta({
        title: "Tarifs — AnalyticsTrend",
        description: "Gratuit.",
        path: "/pricing",
        imageAlt: "Carte",
        locale: "fr",
    });
    const alternates = tags.filter((tag) => tag.rel === "alternate");

    // A translation's canonical is itself. Pointing it at the English page
    // tells the search engine the French page is a duplicate not to be shown.
    it("names its own address as canonical", () => {
        expect(find(tags, "rel", "canonical")?.href).toBe(`${SITE_URL}/fr/pricing`);
        expect(find(tags, "property", "og:url")?.content).toBe(`${SITE_URL}/fr/pricing`);
    });

    it("names every language's copy, and English as the default", () => {
        expect(alternates.map((tag) => [tag.hrefLang, tag.href])).toEqual([
            ["en", `${SITE_URL}/pricing`],
            ["fr", `${SITE_URL}/fr/pricing`],
            ["es", `${SITE_URL}/es/pricing`],
            ["pt", `${SITE_URL}/pt/pricing`],
            ["de", `${SITE_URL}/de/pricing`],
            ["x-default", `${SITE_URL}/pricing`],
        ]);
    });

    it("says its og:locale and names the others", () => {
        expect(find(tags, "property", "og:locale")?.content).toBe("fr_FR");
        expect(
            tags.filter((tag) => tag.property === "og:locale:alternate").map((tag) => tag.content),
        ).toEqual(["en_US", "es_ES", "pt_BR", "de_DE"]);
    });

    it("shares its own language's image", () => {
        expect(find(tags, "property", "og:image")?.content).toBe(`${SITE_URL}/og.fr.png`);
        expect(find(tags, "name", "twitter:image")?.content).toBe(`${SITE_URL}/og.fr.png`);
        expect(ogImage("en")).toBe(`${SITE_URL}/og.png`);
    });

    // One page, whichever way /fr is typed.
    it("gives the home page its trailing slash", () => {
        const home = pageMeta({
            title: "t",
            description: "d",
            path: "/",
            imageAlt: "a",
            locale: "fr",
        });
        expect(find(home, "rel", "canonical")?.href).toBe(`${SITE_URL}/fr/`);
    });
});

describe("docsUrl", () => {
    // The docs are in all five languages, so a
    // reader is linked to the guides in their own.
    it("links the docs in the reader's language", () => {
        expect(docsUrl("guide/goals", "de")).toBe("https://analyticstrend.com/docs/de/guide/goals");
        expect(docsUrl("guide/install-web", "fr")).toBe(`${DOCS_URL}fr/guide/install-web`);
        expect(docsUrl("", "pt")).toBe(`${DOCS_URL}pt/`);
    });

    it("leaves English at the docs' own root", () => {
        expect(docsUrl("guide/goals", "en")).toBe(`${DOCS_URL}guide/goals`);
        expect(docsUrl("", "en")).toBe(DOCS_URL);
    });
});

describe("privateMeta", () => {
    it("blocks indexing and following", () => {
        // noindex on its own still lets a crawler walk the outbound links, which
        // on the dashboard means walking a customer's project URLs.
        const tags = privateMeta("Settings");
        expect(find(tags, "name", "robots")?.content).toBe("noindex, nofollow");
    });

    it("names the page before the product", () => {
        expect(privateMeta("Settings")[0]?.title).toBe("Settings — AnalyticsTrend");
    });
});
