import type { Locale } from "../i18n/locales.ts";

// Every date and time on screen goes through here, so a page cannot show one
// in UTC and the next in the account's zone, and
// each is written as the page's language writes it.

function zoneOr(timeZone: string): string {
    try {
        new Intl.DateTimeFormat("en", { timeZone }); // not shown to anyone: it only tests the zone
        return timeZone;
    } catch {
        return "UTC";
    }
}

export function formatDate(iso: string, timeZone: string, locale: Locale): string {
    return new Date(iso).toLocaleDateString(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: zoneOr(timeZone),
    });
}

// With the zone's short name, so a time read on a shared screen is never
// taken for another zone's.
export function formatDateTime(iso: string, timeZone: string, locale: Locale): string {
    return new Date(iso).toLocaleString(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
        timeZone: zoneOr(timeZone),
    });
}

// A UTC day such as a report's: a day, not a moment,
// so it is never shifted into a zone.
export function formatDay(isoDay: string, locale: Locale): string {
    return formatDate(`${isoDay}T00:00:00Z`, "UTC", locale);
}
