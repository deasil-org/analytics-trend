import type { Message } from "./catalog.ts";
import { MESSAGES, type ApiNamespace, type ApiNamespaces, type ErrorKey } from "./messages.ts";

// The languages AnalyticsTrend is written in, as the
// web app lists them in app/i18n/locales.ts. The two apps share no package,
// so the list is repeated, and the web's test of its own list is what the
// order follows.
export const LOCALES = ["en", "fr", "es", "pt", "de"] as const;
export type Locale = (typeof LOCALES)[number];

export function isLocale(value: unknown): value is Locale {
    return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** A language AnalyticsTrend speaks, or English: as timeZoneOr gives UTC for a zone it does not know. */
export function localeOr(value: unknown): Locale {
    return isLocale(value) ? value : "en";
}

/**
 * The language to answer a request in. Signed in, it is the login's, which the
 * session guard reads (one setting wins). Otherwise the
 * web server passes its page's language as Accept-Language on every call
 * (app/lib/api.ts), and a browser's own list is read the same way, its first
 * language AnalyticsTrend speaks.
 */
export function requestLocale(request: {
    headers: Record<string, string | string[] | undefined>;
    loginLocale?: Locale | null;
}): Locale {
    if (request.loginLocale) return request.loginLocale;
    const header = request.headers["accept-language"];
    const value = Array.isArray(header) ? header.join(",") : (header ?? "");
    for (const part of value.split(",")) {
        const primary = part.split(";")[0]!.trim().split("-")[0]!.toLowerCase();
        if (isLocale(primary)) return primary;
    }
    return "en";
}

export type Params = Record<string, string | number>;

function fill(locale: Locale, text: string, key: string, params: Params): string {
    return text.replace(/\{(\w+)\}/g, (_, name: string) => {
        const value = params[name];
        if (value === undefined) throw new Error(`No value was given for {${name}} in ${key}.`);
        return typeof value === "number" ? new Intl.NumberFormat(locale).format(value) : value;
    });
}

/**
 * One namespace's messages in one language. A plural picks its form by the
 * language's own rules from params.count: French counts zero as singular and
 * English does not, so a form is never chosen by count === 1.
 */
export function translator<N extends ApiNamespace>(
    locale: Locale,
    ns: N,
): (key: keyof ApiNamespaces[N] & string, params?: Params) => string {
    const catalog = MESSAGES[locale][ns] as unknown as Record<string, Message>;
    return (key, params = {}) => {
        const message = catalog[key];
        if (message === undefined) throw new Error(`There is no message "${ns}.${key}".`);
        if (typeof message === "string") return fill(locale, message, key, params);
        if (typeof params.count !== "number")
            throw new Error(`${ns}.${key} is a plural and needs a numeric count.`);
        return fill(
            locale,
            message[new Intl.PluralRules(locale).select(params.count)] ?? message.other,
            key,
            params,
        );
    };
}

export function t(locale: Locale, key: ErrorKey, params: Params = {}): string {
    return translator(locale, "errors")(key, params);
}

/** Why a helper refused, having no request to read a language from: its message's key, and the values the message needs. */
export type Refused = { error: ErrorKey; params?: Params };

/** An error a helper returned by its key, in the request's language. */
export function translateError(locale: Locale, result: Refused): string {
    return t(locale, result.error, result.params);
}

/** Items joined as the language joins them, through Intl: "a, b, and c", "a, b et c". */
export function listOf(locale: Locale, items: string[]): string {
    return new Intl.ListFormat(locale, { type: "conjunction" }).format(items);
}

/** A share (0.42) as the language writes a percentage: 42% in English, 42 % in French. */
export function formatPercent(locale: Locale, share: number): string {
    return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(
        share,
    );
}
