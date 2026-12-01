import type { Locale } from "./locale.ts";

// The public pages an email links to. Each has a page
// in every language on the site, which the web's routes test checks against
// its own list, so a link under /fr always lands somewhere. The dashboard has
// no prefix: it follows the login's language.
export const EMAIL_PUBLIC_PATHS = [
    "/reset-password",
    "/confirm-email",
    "/unsubscribe/",
    "/invitations/",
    "/two-factor-reset/",
    "/login",
] as const;

/** An email's link to path on the app, a public page under the recipient's language. */
export function emailLink(appUrl: string, path: string, locale: Locale): string {
    const base = appUrl.replace(/\/+$/, "");
    const prefixed = locale !== "en" && EMAIL_PUBLIC_PATHS.some((page) => path.startsWith(page));
    return `${base}${prefixed ? `/${locale}` : ""}${path}`;
}

/** The same for a link already made, such as a token's: the address an email gives for it. */
export function localizedLink(link: string, locale: Locale): string {
    if (!URL.canParse(link)) return link;
    const url = new URL(link);
    return emailLink(url.origin, `${url.pathname}${url.search}${url.hash}`, locale);
}
