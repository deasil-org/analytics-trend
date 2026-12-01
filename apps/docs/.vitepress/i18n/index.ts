import type { Catalog, Message, Plural } from "../../../web/app/i18n/catalog.ts";
import { isLocale, type Locale } from "../../../web/app/i18n/locales.ts";
import de from "./messages/de.ts";
import en from "./messages/en.ts";
import es from "./messages/es.ts";
import fr from "./messages/fr.ts";
import pt from "./messages/pt.ts";

// The docs in the website's five languages, from the
// website's own list, so the two can never disagree on what is spoken.
export type DocsLocale = Locale;
export type DocsCatalog = Catalog<typeof en>;
export type DocsKey = keyof typeof en;

export const CATALOGS: Record<DocsLocale, DocsCatalog> = { en, fr, es, pt, de };

/**
 * Words that are the same in a language as in English, by key. The catalog
 * test fails on any other translation identical to its English, because
 * English pasted in to satisfy the type check is the cheapest way to make a
 * catalog look finished.
 */
export const SAME_AS_ENGLISH: Partial<Record<DocsKey, readonly DocsLocale[]>> = {
    navArticles: ["fr"],
    groupArticles: ["fr"],
    groupIntroduction: ["fr"],
    pageVersions: ["fr"],
    pageFunnels: ["de"],
    menu: ["fr", "pt"],
    searchSelectKey: ["pt"],
    searchCloseKey: ["es"],
    docsChip: ["fr", "es", "pt", "de"],
    legal: ["es"],
    eyebrowGuide: ["fr"],
};

/**
 * Where a sentence holds a link or a component ("owned by Deasil."): passed
 * as the placeholder's value, then split on, so each language puts the link
 * where its sentence needs it and the template draws it there.
 */
export const SLOT = "\u0000";

/** A sentence's text before and after its one SLOT. */
export function around(text: string): [string, string] {
    const [before = "", after = ""] = text.split(SLOT);
    return [before, after];
}

const plurals = new Map<DocsLocale, Intl.PluralRules>();
const numbers = new Map<DocsLocale, Intl.NumberFormat>();

function pick(
    locale: DocsLocale,
    message: Message,
    params: Record<string, string | number>,
): string {
    if (typeof message === "string") return message;
    if (typeof params.count !== "number")
        throw new Error("A plural message needs a numeric {count}.");
    let rules = plurals.get(locale);
    if (!rules) plurals.set(locale, (rules = new Intl.PluralRules(locale)));
    return (message as Plural)[rules.select(params.count)] ?? message.other;
}

/**
 * The docs' words in one language: placeholders filled, numbers written by
 * Intl as the language writes them, plurals chosen by the language's own
 * rules (French counts zero as singular, English does not).
 */
export function docsT(
    locale: DocsLocale,
): (key: DocsKey, params?: Record<string, string | number>) => string {
    const catalog = CATALOGS[locale] as Record<string, Message>;
    return (key, params = {}) =>
        pick(locale, catalog[key]!, params).replace(/\{(\w+)\}/g, (_, name: string) => {
            const value = params[name];
            if (value === undefined) throw new Error(`No value was given for {${name}} in ${key}.`);
            if (typeof value === "string") return value;
            let format = numbers.get(locale);
            if (!format) numbers.set(locale, (format = new Intl.NumberFormat(locale)));
            return format.format(value);
        });
}

/** A page's language from its path under apps/docs: "fr/guide/goals.md" is French; the rest is English. */
export function localeOfPath(relativePath: string): DocsLocale {
    const first = relativePath.split("/")[0]!;
    return first !== "en" && isLocale(first) ? first : "en";
}

/** The prefix a language's pages sit under: nothing for English, "/fr" for French. */
export function localePrefix(locale: DocsLocale): string {
    return locale === "en" ? "" : `/${locale}`;
}

/** A page's address in another language, before withBase: "fr/guide/goals.md" in German is "/de/guide/goals". */
export function pagePathIn(relativePath: string, locale: DocsLocale): string {
    const own = localeOfPath(relativePath);
    const path = (own === "en" ? relativePath : relativePath.slice(own.length + 1))
        .replace(/(^|\/)index\.md$/, "$1")
        .replace(/\.md$/, "");
    return `${localePrefix(locale)}/${path}`;
}

/**
 * Where the language switcher sends a reader of this page, before withBase.
 * The 404 page is built once, in English, and VitePress names it after the
 * address asked for, so each language's docs home is the nearest page there is.
 */
export function languageHref(
    page: { relativePath: string; isNotFound?: boolean },
    locale: DocsLocale,
): string {
    return page.isNotFound ? `${localePrefix(locale)}/` : pagePathIn(page.relativePath, locale);
}
