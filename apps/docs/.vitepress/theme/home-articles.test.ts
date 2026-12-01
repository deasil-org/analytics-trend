import { describe, expect, it } from "vitest";
import { ARTICLES_URL, newestArticles } from "./home-articles.ts";

// The docs home shows the newest three articles, listed by the articles'
// own build (deasil-org/analytics-trend-web) at /docs/articles.json and read
// when the docs are built.

const article = (slug: string) => ({
    slug,
    title: `Title ${slug}`,
    description: `About ${slug}`,
    published: "2026-11-01",
});

describe("newestArticles", () => {
    it("keeps each language's first three, as listed", () => {
        const list = { en: ["a", "b", "c", "d"].map(article), fr: [article("e")] };
        expect(newestArticles(list)).toEqual({
            en: [
                { slug: "a", title: "Title a", description: "About a" },
                { slug: "b", title: "Title b", description: "About b" },
                { slug: "c", title: "Title c", description: "About c" },
            ],
            fr: [{ slug: "e", title: "Title e", description: "About e" }],
        });
    });

    it("drops what is not an article, and any language it does not know", () => {
        expect(
            newestArticles({
                en: [
                    { slug: "../x", title: "t", description: "d" },
                    { title: "no slug" },
                    article("ok"),
                ],
                xx: [article("z")],
            }),
        ).toEqual({
            en: [{ slug: "ok", title: "Title ok", description: "About ok" }],
        });
    });

    it("is empty for anything else, so the home shows no cards rather than failing", () => {
        for (const json of [null, "text", [], 42]) expect(newestArticles(json)).toEqual({});
    });

    it("reads the list from analyticstrend.com", () => {
        expect(ARTICLES_URL).toBe("https://analyticstrend.com/docs/articles.json");
    });
});
