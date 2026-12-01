import { apiFetch } from "../lib/api.ts";
import type { Namespace } from "./catalog.ts";
import { loadMessages } from "./messages.server.ts";
import { createTranslator, type Translator } from "./react.tsx";
import { localeOr, pagePath, splitLocale, type Locale } from "./locales.ts";
import { languageSource, type LanguageSource } from "./page-locale.ts";
import { isDemoPath } from "./public-routes.ts";

/**
 * The language a request's page is written in. For a dashboard page that is
 * the signed-in login's, asked of the API. Anything that goes wrong with the
 * asking (no session, a 401, the API down, a value that is not a language)
 * gives English: a page a person can use beats one that fails to render.
 *
 * Signed out, the only project screen that opens is the demo's (a real one
 * sends the visitor to sign in), and nobody's login speaks for it: its
 * address does, as /fr/projects/... does, so its switcher can move it. Only
 * no session or a 401 says nobody is signed in; an API that cannot answer
 * says nothing, and the page stays the login's.
 */
export async function pageLocale(
    request: Request,
): Promise<{ locale: Locale; source: LanguageSource }> {
    const pathname = pagePath(request.url);
    const source = languageSource(pathname);
    if (source === "url") return { locale: splitLocale(pathname).locale, source };
    const nobody = {
        locale: "en" as const,
        source: isDemoPath(pathname) ? ("url" as const) : source,
    };
    if (!request.headers.get("cookie")) return nobody;
    try {
        const response = await apiFetch("/api/me/locale", {}, request);
        if (response.status === 401) return nobody;
        if (!response.ok) return { locale: "en", source };
        const body = (await response.json()) as { locale?: unknown };
        return { locale: localeOr(body.locale), source };
    } catch {
        return { locale: "en", source };
    }
}

/** One namespace's translator in a request's page language, for what an action writes itself. */
export async function pageT<N extends Namespace>(request: Request, ns: N): Promise<Translator<N>> {
    const { locale } = await pageLocale(request);
    return createTranslator(locale, loadMessages(locale, [ns]), ns);
}
