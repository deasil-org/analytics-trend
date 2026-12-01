import { LOCALES } from "../../../web/app/i18n/locales.ts";
import type { DocsLocale } from "../i18n/index.ts";

// The articles are a build of their own (deasil-org/analytics-trend-web),
// which lists them, newest first in each language, at this address.
export const ARTICLES_URL = "https://analyticstrend.com/docs/articles.json";

export type HomeArticle = { slug: string; title: string; description: string };

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function isArticle(value: unknown): value is HomeArticle {
    if (!value || typeof value !== "object") return false;
    const { slug, title, description } = value as Record<string, unknown>;
    return (
        typeof slug === "string" &&
        SLUG.test(slug) &&
        typeof title === "string" &&
        typeof description === "string"
    );
}

/** Each language's newest three, from the list as published; anything else is left out. */
export function newestArticles(json: unknown): Partial<Record<DocsLocale, HomeArticle[]>> {
    if (!json || typeof json !== "object" || Array.isArray(json)) return {};
    const out: Partial<Record<DocsLocale, HomeArticle[]>> = {};
    for (const locale of LOCALES) {
        const list = (json as Record<string, unknown>)[locale];
        if (!Array.isArray(list)) continue;
        const kept = list
            .filter(isArticle)
            .slice(0, 3)
            .map(({ slug, title, description }) => ({ slug, title, description }));
        if (kept.length) out[locale] = kept;
    }
    return out;
}
