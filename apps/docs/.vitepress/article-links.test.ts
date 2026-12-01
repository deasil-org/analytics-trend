import { describe, expect, it } from "vitest";
import { articleLinks } from "./article-links.ts";
import { topNav } from "./locales.ts";

// The articles are a VitePress build of their own (deasil-org/analytics-trend-web),
// beside this one under /docs/ on analyticstrend.com. A guide's link to an
// article is that build's page: followed inside this build's router it would
// show this build's 404, so it is written in full with a target, which the
// router leaves to the browser.

type Token = {
    type: string;
    attrs: Record<string, string>;
    attrGet(name: string): string | null;
    attrSet(name: string, value: string): void;
};
const link = (href: string): Token => ({
    type: "link_open",
    attrs: { href },
    attrGet(name) {
        return this.attrs[name] ?? null;
    },
    attrSet(name, value) {
        this.attrs[name] = value;
    },
});

function rendered(href: string): Record<string, string> {
    let rule: ((state: { tokens: { children: Token[] | null }[] }) => void) | undefined;
    articleLinks({ core: { ruler: { push: (_name, fn) => (rule = fn) } } });
    const token = link(href);
    rule!({ tokens: [{ children: [token] }] });
    return token.attrs;
}

describe("articleLinks", () => {
    it("sends an article, or the articles index, to the articles' build", () => {
        expect(rendered("/articles/cookieless-analytics")).toEqual({
            href: "/docs/articles/cookieless-analytics",
            target: "_self",
        });
        expect(rendered("/fr/articles/")).toEqual({ href: "/docs/fr/articles/", target: "_self" });
        expect(rendered("/de/articles/cookieless-analytics#cookies")).toEqual({
            href: "/docs/de/articles/cookieless-analytics#cookies",
            target: "_self",
        });
    });

    it("leaves the guides, the reference and other sites to VitePress", () => {
        expect(rendered("/guide/install-web")).toEqual({ href: "/guide/install-web" });
        expect(rendered("/fr/reference/web-sdk")).toEqual({ href: "/fr/reference/web-sdk" });
        expect(rendered("https://analyticstrend.com/docs/articles/")).toEqual({
            href: "https://analyticstrend.com/docs/articles/",
        });
        expect(rendered("#faq")).toEqual({ href: "#faq" });
    });
});

describe("the top menu's Articles", () => {
    it.each(["en", "fr", "es", "pt", "de"] as const)(
        "loads the articles as a page of their own build (%s)",
        (locale) => {
            const articles = topNav(locale).find((item) => item.link.endsWith("/articles/"));
            expect(articles?.target).toBe("_self");
        },
    );
});
