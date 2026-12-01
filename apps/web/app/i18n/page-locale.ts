import { DEFAULT_LOCALE, splitLocale } from "./locales.ts";
import { hasAlternates } from "./public-routes.ts";

// Where a page's language comes from. The public
// pages, the demo and the files carry it in their address. The dashboard's
// addresses carry none: it is written in the signed-in login's language, the
// one setting that wins. The operator's pages and the docs answer to their
// address too, which for now is always English. languageSource reads the
// address alone; a project screen with nobody signed in, which can only be
// the demo's, is the address's too (pageLocale).
export type LanguageSource = "url" | "login";

const ADDRESSED = /^\/(demo|docs|admin|logout|language|sitemap\.xml|llms\.txt)(\/|$)|\.csv$/;

export function languageSource(pathname: string): LanguageSource {
    const { locale, path } = splitLocale(pathname);
    if (locale !== DEFAULT_LOCALE || hasAlternates(path) || ADDRESSED.test(path)) return "url";
    return "login";
}
