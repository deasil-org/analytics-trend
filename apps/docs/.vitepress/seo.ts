import type { HeadConfig } from "vitepress";
import { LOCALES, OG_LOCALE } from "../../web/app/i18n/locales.ts";
import { localeOfPath, pagePathIn, type DocsLocale } from "./i18n/index.ts";

// What search engines read about each language's page: every version that exists, named, reciprocal, and English as
// x-default, so a French reader is offered the French page and nobody is
// sent to a page that is not there.

export const DOCS_URL = "https://analyticstrend.com/docs";

/** A page's file in another language: "fr/guide/goals.md" in German is "de/guide/goals.md". */
function fileIn(relativePath: string, locale: DocsLocale): string {
    const own = localeOfPath(relativePath);
    const english = own === "en" ? relativePath : relativePath.slice(own.length + 1);
    return locale === "en" ? english : `${locale}/${english}`;
}

/** Every language a page exists in, by its address, then English as x-default. */
export function alternates(
    relativePath: string,
    exists: (relativePath: string) => boolean,
): { hreflang: string; href: string }[] {
    const versions = LOCALES.filter(
        (locale) => locale === localeOfPath(relativePath) || exists(fileIn(relativePath, locale)),
    ).map((locale) => ({
        hreflang: locale,
        href: `${DOCS_URL}${pagePathIn(relativePath, locale)}`,
    }));
    return [
        ...versions,
        { hreflang: "x-default", href: `${DOCS_URL}${pagePathIn(relativePath, "en")}` },
    ];
}

/** The page's alternates as links, and its language for a shared card. */
export function localeHead(
    relativePath: string,
    exists: (relativePath: string) => boolean,
): HeadConfig[] {
    const own = localeOfPath(relativePath);
    const versions = alternates(relativePath, exists);
    const others = versions
        .map(({ hreflang }) => hreflang)
        .filter((each): each is DocsLocale => each !== own && each !== "x-default");
    return [
        ...versions.map(({ hreflang, href }): HeadConfig => [
            "link",
            { rel: "alternate", hreflang, href },
        ]),
        ["meta", { property: "og:locale", content: OG_LOCALE[own] }],
        ...others.map((each): HeadConfig => [
            "meta",
            { property: "og:locale:alternate", content: OG_LOCALE[each] },
        ]),
    ];
}

/** The language's sharing image, the website's own (apps/web/scripts/brand-images.mjs). */
export function ogImage(locale: DocsLocale): string {
    return `${DOCS_URL}/${locale === "en" ? "og.png" : `og.${locale}.png`}`;
}

/** A sitemap entry's file: "fr/guide/goals" is fr/guide/goals.md, "fr/" and "" are a home. */
function fileOf(url: string): string {
    const path = url.replace(/^\/?(docs\/)?/, "");
    return path === "" || path.endsWith("/") ? `${path}index.md` : `${path}.md`;
}

/** Each sitemap entry with the versions of it that exist, as the sitemap's xhtml:link alternates. */
export function withAlternates<T extends { url: string }>(
    items: T[],
    exists: (relativePath: string) => boolean,
): (T & { links: { lang: string; url: string }[] })[] {
    return items.map((item) => ({
        ...item,
        links: alternates(fileOf(item.url), exists).map(({ hreflang, href }) => ({
            lang: hreflang,
            url: href,
        })),
    }));
}
