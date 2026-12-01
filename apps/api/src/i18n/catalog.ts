import type { Locale } from "./locale.ts";

// The shapes of the API's catalogs, as the web's
// app/i18n/catalog.ts has them for its own. Each namespace is one module per
// language under messages/<locale>/. English is written `as const`; every
// other language's module is written `satisfies Catalog<typeof en>`, so a
// missing or misspelt key fails the type check.

/** A message that changes with a count, by Intl.PluralRules category. */
export type Plural = {
    zero?: string;
    one?: string;
    two?: string;
    few?: string;
    many?: string;
    other: string;
};
export type Message = string | Plural;

export type Catalog<E> = { [K in keyof E]: E[K] extends string ? string : Plural };

/**
 * Strings that are rightly the same as the English in some languages, by
 * `namespace.key`. The catalog test fails on any other translation identical
 * to its English, because English pasted in to satisfy the type check is the
 * cheapest way to make a catalog look finished.
 */
export const SAME_AS_ENGLISH: Record<string, readonly Locale[]> = {
    "mail.kind.web": ["de"],
    "mail.kind.app": ["de"],
    "mail.weekly.direct": ["fr"],
    // Product names, the same in every language.
    "mail.import.source.ga4": ["fr", "es", "pt", "de"],
    "mail.import.source.plausible": ["fr", "es", "pt", "de"],
    "mail.import.source.fathom": ["fr", "es", "pt", "de"],
};
