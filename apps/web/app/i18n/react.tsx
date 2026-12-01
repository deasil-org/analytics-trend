import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { Message, Messages, Namespace, Namespaces } from "./catalog.ts";
import { format, formatRich, type Params, type Tags } from "./format.ts";
import { DEFAULT_LOCALE, localizePath, type Locale } from "./locales.ts";
import type { LanguageSource } from "./page-locale.ts";
import { hasAlternates, isDemoPath } from "./public-routes.ts";

type Keys<N extends Namespace> = keyof Namespaces[N] & string;
/** A key of one namespace, for data that names its labels by key rather than by text. */
export type MessageKey<N extends Namespace> = Keys<N>;

export type Translator<N extends Namespace> = {
    (key: Keys<N>, params?: Params): string;
    rich(key: Keys<N>, params: Params, tags: Tags): ReactNode;
    /** The language it writes, for the numbers and dates written beside its words. */
    locale: Locale;
};

type Context = { locale: Locale; messages: Messages; source: LanguageSource };
const MessagesContext = createContext<Context | null>(null);

export function MessagesProvider({
    locale,
    messages,
    source = "url",
    children,
}: Omit<Context, "source"> & { source?: LanguageSource; children: ReactNode }) {
    const value = useMemo(() => ({ locale, messages, source }), [locale, messages, source]);
    return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

/** A translator outside React: for meta(), resource routes and the English text llms.txt is written from. */
export function createTranslator<N extends Namespace>(
    locale: Locale,
    messages: Messages,
    ns: N,
): Translator<N> {
    const catalog = messages[ns] as Record<string, Message> | undefined;
    // Loud rather than blank: a namespace missing here is a loader that forgot
    // to send it, and an empty string on one page in one language goes unseen.
    if (!catalog)
        throw new Error(
            `The "${ns}" messages were not loaded. Add "${ns}" to the route's loadMessages call.`,
        );
    const message = (key: string) => {
        const found = catalog[key];
        if (found === undefined) throw new Error(`There is no message "${ns}.${key}".`);
        return found;
    };
    const t = ((key: string, params?: Params) =>
        format(locale, message(key), params)) as unknown as Translator<N>;
    t.rich = (key, params, tags) => formatRich(locale, message(key), params, tags);
    t.locale = locale;
    return t;
}

function useMessages(): Context {
    const context = useContext(MessagesContext);
    if (!context) throw new Error("A translated component was rendered outside MessagesProvider.");
    return context;
}

/**
 * The page's language. Outside MessagesProvider it is English rather than an
 * error, unlike useT: a chart or table rendered alone (in its own test, or a
 * story) still formats its numbers, and text, which needs a catalog, still
 * fails loudly.
 */
export function useLocale(): Locale {
    return useContext(MessagesContext)?.locale ?? DEFAULT_LOCALE;
}

/** Where the page's language comes from: its address, or the signed-in login (page-locale.ts). */
export function useLanguageSource(): LanguageSource {
    return useMessages().source;
}

export function useT<N extends Namespace>(ns: N): Translator<N> {
    const { locale, messages } = useMessages();
    return useMemo(() => createTranslator(locale, messages, ns), [locale, messages, ns]);
}

/**
 * A site path in the page's language, for every internal link. A public page
 * every language has is always moved. A demo screen is moved only when the
 * page's address carries the language, as the demo's does: a signed-in
 * dashboard's screens follow the login, and keep their addresses.
 */
export function useLocalePath(): (path: string) => string {
    const { locale, source } = useMessages();
    return useCallback(
        (path: string) =>
            hasAlternates(path) || (source === "url" && isDemoPath(path))
                ? localizePath(path, locale)
                : path,
        [locale, source],
    );
}

type Match = { loaderData?: unknown } | undefined;

/** Every match's `messages`, merged: the root's shared namespaces and the page's own. */
export function mergeMessages(matches: readonly Match[]): Messages {
    const merged: Messages = {};
    for (const match of matches)
        Object.assign(merged, (match?.loaderData as { messages?: Messages } | undefined)?.messages);
    return merged;
}

/** The page's language, from the root loader's data. */
export function matchesLocale(matches: readonly Match[]): Locale {
    return (matches[0]?.loaderData as { locale?: Locale } | undefined)?.locale ?? DEFAULT_LOCALE;
}

/** The translator for a route's `meta()`, which runs outside React and reads loader data from its matches. */
export function metaT<N extends Namespace>(
    matches: readonly Match[],
    ns: N,
): { t: Translator<N>; locale: Locale } {
    const locale = matchesLocale(matches);
    return { t: createTranslator(locale, mergeMessages(matches), ns), locale };
}

/** What a route's `meta()` is given that the translations need. Optional, so a test can call `meta()` bare for English. */
export type MetaArgs = { matches?: readonly Match[] };
