import type { Message, Messages, Namespace } from "./catalog.ts";
import { LOCALES, pagePath, splitLocale, type Locale } from "./locales.ts";
import { createTranslator, type Translator } from "./react.tsx";

// Every catalog, on the server only. A route's loader picks out the namespaces
// its page needs in its page's language, so the browser is sent one language's
// text and never the other four.
const modules = import.meta.glob<{ default: Record<string, Message> }>("./messages/*/*.ts", {
    eager: true,
});

const catalogs = Object.fromEntries(
    LOCALES.map((locale) => [locale, {} as Record<string, Record<string, Message>>]),
) as Record<Locale, Record<string, Record<string, Message>>>;
for (const [path, module] of Object.entries(modules)) {
    const [, locale, ns] = /\.\/messages\/(\w+)\/(\w+)\.ts$/.exec(path)!;
    catalogs[locale as Locale][ns!] = module.default;
}

export function loadMessages(locale: Locale, namespaces: Namespace[]): Messages {
    return Object.fromEntries(namespaces.map((ns) => [ns, catalogs[locale][ns]])) as Messages;
}

/** Every namespace in one language: for tests, which render pages without their loaders. */
export function allMessages(locale: Locale): Messages {
    return { ...catalogs[locale] } as Messages;
}

/** The language of the page a request is for, from its address. */
export function requestLocale(request: Request): Locale {
    return splitLocale(pagePath(request.url)).locale;
}

/** One namespace's translator for a request's page, for what an action or loader writes itself. */
export function requestT<N extends Namespace>(request: Request, ns: N): Translator<N> {
    const locale = requestLocale(request);
    return createTranslator(locale, loadMessages(locale, [ns]), ns);
}
