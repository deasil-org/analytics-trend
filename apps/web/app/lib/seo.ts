// Every page's head tags come from here rather than being hand-written per
// route. Three of them — canonical, og:url and twitter's copy of the title —
// are the ones that silently rot when each route builds its own list, and a
// wrong canonical is worse than a missing one because it points a crawler at
// somebody else's page.

import { LOCALES, OG_LOCALE, localizePath, type Locale } from "../i18n/locales.ts";

export const SITE_URL = "https://analyticstrend.com";
export const SITE_NAME = "AnalyticsTrend";

// Absolute, because a social crawler fetching the card does not resolve
// relative URLs against the page it found them on.
export const OG_IMAGE = `${SITE_URL}/og.png`;

/** The sharing image with the headline in the page's own language. */
export function ogImage(locale: Locale): string {
    return locale === "en" ? OG_IMAGE : `${SITE_URL}/og.${locale}.png`;
}

// The trailing slash is load-bearing. The docs are a separate container behind
// `handle_path /docs/*`, which matches only paths that already have it — a
// link to /docs without one falls through to this app and 404s.
//
// A local copy can point its links at the local docs with VITE_DOCS_URL, so
// someone reviewing it does not land on the live site without noticing; a
// build without it, as every deployed one is, links the live docs.
export const DOCS_URL: string = import.meta.env?.VITE_DOCS_URL ?? `${SITE_URL}/docs/`;

// The languages the docs are written in: all five (release 3), so a reader
// is linked to the guides in their own.
export const DOCS_LOCALES: readonly Locale[] = LOCALES;

export function docsUrl(path: string, locale: Locale): string {
    return DOCS_LOCALES.includes(locale) && locale !== "en"
        ? `${DOCS_URL}${locale}/${path}`
        : `${DOCS_URL}${path}`;
}

export type MetaTag = Record<string, string>;

export function canonical(path: string): string {
    return path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}

/**
 * Head tags for a public, indexable page, in one of its languages. `path` is
 * the English path; the canonical is the page's own language's address, and
 * every language's copy is named beside it with English as the default,
 * so a search engine shows each reader their own.
 *
 * `imageAlt` is not optional on purpose. A social card with no alt text is a
 * picture of the headline that a screen reader reads as nothing at all, and
 * every platform that renders the card also renders the alt.
 */
export function pageMeta({
    title,
    description,
    path,
    imageAlt,
    locale,
}: {
    title: string;
    description: string;
    path: string;
    imageAlt: string;
    locale: Locale;
}): MetaTag[] {
    const url = canonical(localizePath(path, locale));
    const image = ogImage(locale);

    return [
        { title },
        { name: "description", content: description },
        { tagName: "link", rel: "canonical", href: url },
        ...LOCALES.map((each) => ({
            tagName: "link",
            rel: "alternate",
            hrefLang: each,
            href: canonical(localizePath(path, each)),
        })),
        { tagName: "link", rel: "alternate", hrefLang: "x-default", href: canonical(path) },

        { property: "og:type", content: "website" },
        { property: "og:site_name", content: SITE_NAME },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:image", content: image },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: imageAlt },
        { property: "og:locale", content: OG_LOCALE[locale] },
        ...LOCALES.filter((each) => each !== locale).map((each) => ({
            property: "og:locale:alternate",
            content: OG_LOCALE[each],
        })),

        // summary_large_image rather than summary: the card is 1200x630 and the
        // small variant crops it to a square, which cuts the headline in half.
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
        { name: "twitter:image:alt", content: imageAlt },
    ];
}

/**
 * Head tags for a page that must never be indexed: the dashboard, which a
 * crawler only ever sees as a redirect to sign-in, and the auth screens
 * themselves. `noindex` alone still lets a crawler follow and index the
 * outbound links, so `nofollow` goes with it.
 */
export function privateMeta(title: string): MetaTag[] {
    return [{ title: `${title} — ${SITE_NAME}` }, { name: "robots", content: "noindex, nofollow" }];
}
