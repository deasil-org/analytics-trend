import type { Locale } from "../i18n/locales.ts";

// How the Usage page and the operator write counts and months: through Intl,
// in the reader's language.

export const count = (value: number, locale: Locale) => value.toLocaleString(locale);

// "2026-10" as "October 2026".
export function monthLabel(key: string, locale: Locale): string {
    return new Date(`${key}-01T00:00:00Z`).toLocaleDateString(locale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    });
}
