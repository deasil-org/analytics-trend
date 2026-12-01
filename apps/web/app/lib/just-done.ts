import { useEffect } from "react";
import { useLocation } from "react-router";
import type { SiteTracker } from "./analytics.ts";

// Signing up, signing in and making a project finish in server actions that
// answer with a redirect, so the browser never sees the moment they worked. The action
// says so in this cookie, for one minute; the page the redirect lands on
// reads it, clears it and sends the event. Set only
// with a session, so the public pages still set no cookie. Not HttpOnly: the
// browser has to read it, and it holds nothing but one of these values.
export const JUST_DONE_COOKIE = "at_just";
const VALUES = [
    "signed_up",
    "signed_in",
    "project_created:web",
    "project_created:extension",
    "project_created:app",
] as const;
export type JustDone = (typeof VALUES)[number];

export function justDoneCookie(value: JustDone, secure: boolean): string {
    return `${JUST_DONE_COOKIE}=${value}; Max-Age=60; Path=/; SameSite=Lax${secure ? "; Secure" : ""}`;
}

// Cleared whenever it is there, known or not, so a value nobody wrote can
// neither linger nor reach an event. Cleared before anything is sent, so a
// reload inside the minute does not count the same signup twice.
export function takeJustDone(doc: { cookie: string }): JustDone | null {
    const pair = doc.cookie.split("; ").find((part) => part.startsWith(`${JUST_DONE_COOKIE}=`));
    if (!pair) return null;
    doc.cookie = `${JUST_DONE_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
    const value = pair.slice(JUST_DONE_COOKIE.length + 1);
    return (VALUES as readonly string[]).includes(value) ? (value as JustDone) : null;
}

// From the root layout, on every navigation: the flag is read where the
// redirect lands, whichever page that is.
export function useJustDone(track: SiteTracker, doc?: { cookie: string }): void {
    const { pathname } = useLocation();
    useEffect(() => {
        const done = takeJustDone(doc ?? document);
        if (done === "signed_up") track("signed_up");
        else if (done === "signed_in") track("signed_in");
        else if (done)
            track("project_created", {
                kind: done.slice("project_created:".length) as "web" | "extension" | "app",
            });
    }, [pathname, track, doc]);
}
