// The languages AnalyticsTrend is written in. English is
// the source, and the only one without a prefix: every English address stays
// where it was before there were translations, so no ranking or inbound link
// moves.
export const LOCALES = ["en", "fr", "es", "pt", "de"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export function isLocale(value: string): value is Locale {
    return (LOCALES as readonly string[]).includes(value);
}

/** A language AnalyticsTrend speaks, or English for anything else, as the API's localeOr does. */
export function localeOr(value: unknown): Locale {
    return typeof value === "string" && isLocale(value) ? value : DEFAULT_LOCALE;
}

// Each written in its own language, because the person looking for French in
// a menu reads French, not the word for it in whatever the page is in.
export const LOCALE_NAMES: Record<Locale, string> = {
    en: "English",
    fr: "Français",
    es: "Español",
    pt: "Português",
    de: "Deutsch",
};

// Portuguese is written as Brazil writes it, and Spanish as neutral Spanish,
// but both are tagged by language alone so they are offered to every reader of
// it. Only the social card's og:locale needs a region, and it names
// the one each is written for.
export const OG_LOCALE: Record<Locale, string> = {
    en: "en_US",
    fr: "fr_FR",
    es: "es_ES",
    pt: "pt_BR",
    de: "de_DE",
};

/**
 * The page a request is for. A revalidation asks for a page's data at its
 * address plus ".data", and "/_root.data" for an index page, so a loader that
 * reads its language or its words from the address reads the page's own.
 */
export function pagePath(url: string): string {
    const { pathname } = new URL(url);
    if (!pathname.endsWith(".data")) return pathname;
    return pathname.replace(/\/_root\.data$/, "/").replace(/\.data$/, "") || "/";
}

export function splitLocale(pathname: string): { locale: Locale; path: string } {
    const match = /^\/([a-z]{2})(\/.*)?$/.exec(pathname);
    if (match && match[1] !== DEFAULT_LOCALE && isLocale(match[1])) {
        return { locale: match[1], path: match[2] && match[2] !== "" ? match[2] : "/" };
    }
    return { locale: DEFAULT_LOCALE, path: pathname };
}

/** The same address in another language, with its query and fragment kept. */
export function localizePath(path: string, locale: Locale): string {
    if (locale === DEFAULT_LOCALE) return path;
    return `/${locale}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * The language to move a browser to: the first of its languages that
 * AnalyticsTrend speaks, by primary subtag, so fr-CA is French and pt-PT is
 * Portuguese. None when that is English, which is where the browser already is.
 */
export function matchBrowserLanguage(languages: readonly string[]): Locale | null {
    for (const tag of languages) {
        const primary = tag.split("-")[0]!.toLowerCase();
        if (isLocale(primary)) return primary === DEFAULT_LOCALE ? null : primary;
    }
    return null;
}
