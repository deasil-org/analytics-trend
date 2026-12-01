import type { Locale } from "./locales.ts";

// Landing in the browser's language, once, and in the chosen one from then on.
// The server
// never redirects on Accept-Language: a crawler bounced between languages
// indexes neither. The browser does it instead, from the head, before the
// first paint, and the choice it then remembers is kept in localStorage, so
// the public pages still set no cookie.

// Shared with the docs, which live on the same origin, so a choice made on
// either holds on both.
export const LANGUAGE_STORAGE_KEY = "analyticstrend.language";

type Arrival = {
    pathname: string;
    search: string;
    hash: string;
    referrer: string;
    origin: string;
    languages: readonly string[];
    stored: string | null;
    // Where the pages sit: "" for the site, "/docs" for the docs, whose
    // languages come after it (/docs/fr/guide/goals).
    base?: string;
};

/**
 * Where to send a visitor opening an English page: the same page in the
 * language they chose, or, arriving with no choice made, in the first
 * language their browser lists that AnalyticsTrend speaks; null to stay. Serialised into LANDING_SCRIPT, so it must not reach for anything
 * outside its own body, which is why the languages are listed again here
 * rather than imported (the test holds the two lists together).
 */
export function landingTarget(input: Arrival): string | null {
    const spoken = ["fr", "es", "pt", "de"];
    const base = input.base || "";
    // Under the base means the base itself or a path after it: /docsearch is not in /docs.
    if (input.pathname.indexOf(base) !== 0) return null;
    const path = input.pathname.slice(base.length) || "/";
    if (path.charAt(0) !== "/") return null;
    // Already translated: a French search result is French, in either direction.
    if (/^\/(fr|es|pt|de)(\/|$)/.test(path)) return null;
    // A choice made in a switcher, or copied from the signed-in login, is where
    // the browser goes; English included, it is never overruled by the
    // browser's own list. It holds on every English page, however it was
    // reached, so a language chosen in the docs is the demo's and the pricing
    // page's too, and the other way round: the docs, the demo and the site link
    // to each other's English addresses.
    if (input.stored !== null)
        return spoken.indexOf(input.stored) !== -1
            ? base + "/" + input.stored + path + input.search + input.hash
            : null;
    // With nothing chosen, moving between the site's own pages never changes
    // the language under the reader: the browser's list is a guess for arrival.
    if (input.referrer === input.origin || input.referrer.indexOf(input.origin + "/") === 0)
        return null;
    for (let i = 0; i < input.languages.length; i++) {
        const primary = String(input.languages[i]).split("-")[0]!.toLowerCase();
        if (primary === "en") return null;
        if (spoken.indexOf(primary) !== -1)
            return base + "/" + primary + path + input.search + input.hash;
    }
    return null;
}

// Inlined into the document head with the request's nonce. The try/catch is
// not optional, as with the theme script: reading localStorage throws outright
// in a blocked frame, and an exception in the head would take the page with
// it. location.replace rather than assign, so Back does not land on the
// English page and bounce forward again.
function landingScript(base: string): string {
    return `
try {
  var stored = null;
  try { stored = localStorage.getItem(${JSON.stringify(LANGUAGE_STORAGE_KEY)}); } catch (e) {}
  var target = (${landingTarget.toString()})({
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
    referrer: document.referrer,
    origin: location.origin,
    languages: navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""],
    stored: stored,
    base: ${JSON.stringify(base)}
  });
  if (target) location.replace(target);
} catch (e) {}
`;
}

export const LANDING_SCRIPT = landingScript("");

/** The same script for the docs, whose languages sit after /docs. */
export const DOCS_LANDING_SCRIPT = landingScript("/docs");

export function storeLanguage(locale: Locale): void {
    try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
    } catch {
        // The choice will not outlast this visit, but the link that was just
        // followed still goes where it was asked to.
    }
}
