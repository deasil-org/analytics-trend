// A time zone as Intl names it. Any IANA name or alias is accepted, in any
// case, and stored as the name Intl resolves it to: browsers disagree on
// aliases (one reports Asia/Kolkata, another Asia/Calcutta), and the resolved
// name is the one the General tab's list offers, so the saved zone is always
// shown as chosen there.
export function canonicalTimeZone(name: unknown): string | null {
    if (typeof name !== "string" || name.trim() === "") return null;
    try {
        const format = new Intl.DateTimeFormat("en-US", { timeZone: name.trim() }); // not shown to anyone
        return format.resolvedOptions().timeZone;
    } catch {
        return null;
    }
}

export function isTimeZone(name: unknown): name is string {
    return canonicalTimeZone(name) !== null;
}

// For first values that arrive from a hidden form field: a browser without
// JavaScript sends nothing, and that is not worth refusing a signup over.
export function timeZoneOr(name: unknown, fallback = "UTC"): string {
    return canonicalTimeZone(name) ?? fallback;
}
