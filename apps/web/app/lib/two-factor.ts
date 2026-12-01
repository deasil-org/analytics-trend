import type { Locale } from "../i18n/locales.ts";
import type { Translator } from "../i18n/react.tsx";

// A login's two-factor sign-in as the members list and the operator's page
// show it: on, not set up since launch, or a reset that
// waits for its day.
export type TwoFactorState = "on" | "none" | { resetDue: string };

// "November 8": the day a waiting reset falls due, as the emails say it, in
// the page's language ("8 novembre").
export function dueDay(iso: string, timeZone = "UTC", locale: Locale = "en"): string {
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone }).format(
        new Date(iso),
    );
}

export function twoFactorLabel(
    state: TwoFactorState,
    timeZone = "UTC",
    ta?: Translator<"account">,
): string {
    if (!ta) {
        // The operator's pages, which stay English.
        if (state === "on") return "On";
        if (state === "none") return "Not set up yet";
        return `Reset on ${dueDay(state.resetDue, timeZone)}`;
    }
    if (state === "on") return ta("twoFactorOn");
    if (state === "none") return ta("twoFactorNone");
    return ta("twoFactorResetOn", { day: dueDay(state.resetDue, timeZone, ta.locale) });
}
