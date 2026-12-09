// Shared by the dashboard's components and its loaders, so nothing here may
// touch the server: the loaders' own helpers live in dashboard.server.ts.

import type { Locale } from "../i18n/locales.ts";
import type { MessageKey, Translator } from "../i18n/react.tsx";
import type { PlanId } from "../../../api/src/plans/plans.ts";
import type { Stage } from "./billing.ts";
import type { LimitState } from "./usage.ts";

export type ProjectKind = "extension" | "web" | "app";

export type Role = "read" | "write" | "admin";

// One of the signed-in person's accounts, with their role in it.
// isOrganization: the account has a verified email domain.
// timeZone: an IANA name; every time on screen is shown in it. Report days stay UTC.
// tokensAllowed: whether they may use access tokens there, an Admin always.
export type AccountRef = {
    id: string;
    name: string;
    role: Role;
    isOrganization: boolean;
    timeZone: string;
    tokensAllowed: boolean;
};

const RANK: Record<Role, number> = { read: 0, write: 1, admin: 2 };

// The same order the API enforces (apps/api accounts/access.ts). The web uses
// it only to hide controls a role cannot use; the API refuses them regardless.
export function atLeast(role: Role, minimum: Role): boolean {
    return RANK[role] >= RANK[minimum];
}

export function roleLabel(role: Role, t: Translator<"dashboard">): string {
    return t(role === "admin" ? "roleAdmin" : role === "write" ? "roleWrite" : "roleRead");
}

// The loaders guarantee `account`: someone in no account at all is sent to
// create one before any dashboard screen renders.
export type Me = {
    userId: string;
    // The login's language, which the dashboard is written in. The demo's is its address's.
    locale: Locale;
    email: string;
    isOperator: boolean;
    account: AccountRef;
    accounts: AccountRef[];
    // How many domain requests wait for review. Operators only; null for
    // everyone else.
    pendingDomains: number | null;
    // Inviting waits for a confirmed address; the shell says so until then.
    emailConfirmed: boolean;
    // Consent to occasional product news.
    productNews?: boolean;
    // The current account's plan and whether it is over or paused this month.
    // Absent on the demo, which has no account.
    usage?: { plan: PlanId; state: LimitState } | null;
    // Where the account stands with billing, for the banner.
    // Absent on the demo, which has no account.
    billing?: { stage: Stage; until: string | null; pastDue: boolean } | null;
    // What each plug-in adds for the account, under its name (lib/plugins.tsx).
    // Absent on the demo, which has no account.
    plugins?: Record<string, unknown>;
};

// One project as the sidebar and the projects home see it: enough to judge its
// health at a glance without opening it.
export type ProjectSummary = {
    id: string;
    name: string;
    kind: ProjectKind;
    createdAt: string;
    // Where its reports may start: its first imported day when that is
    // earlier than the project. Absent, the creation day.
    historyFrom?: string;
    lastEventAt: string | null;
    events7d: number;
    visitors7d: number;
    series: { day: string; count: number }[];
    // Whether the project offers Versions: an app or an
    // extension always, a website once it has sent a version.
    hasVersions: boolean;
};

export type AccountContext = {
    me: Me;
    projects: ProjectSummary[];
    // The moment the loader ran. Every "3 minutes ago" on the page is measured
    // from this rather than from the clock, so the server render and the
    // browser's hydration print the same words.
    now: string;
    // The public demo of made-up data: no account, read
    // only, and its own frame.
    demo?: true;
};

// apiBase: where this project's reports are read, the member routes or the
// public demo's, so every report page works the same for both.
export type ProjectContext = AccountContext & { project: ProjectSummary; apiBase: string };

export type Section =
    | "overview"
    | "pages"
    | "sources"
    | "referrals"
    | "events"
    | "goals"
    | "funnels"
    | "journeys"
    | "locations"
    | "devices"
    | "screens"
    | "versions"
    | "retention"
    | "setup"
    | "settings";

export const SECTIONS: {
    section: Section;
    label: MessageKey<"dashboard">;
    webOnly?: true;
    appOnly?: true;
    needsVersions?: true;
}[] = [
    { section: "overview", label: "sectionOverview" },
    // An app's, where a website has Pages.
    { section: "screens", label: "sectionScreens", appOnly: true },
    // Websites only: an extension has no referrer and no landing page.
    { section: "pages", label: "sectionPages", webOnly: true },
    { section: "sources", label: "sectionSources", webOnly: true },
    { section: "referrals", label: "sectionReferrals", webOnly: true },
    { section: "events", label: "sectionEvents" },
    { section: "goals", label: "sectionGoals" },
    { section: "funnels", label: "sectionFunnels" },
    { section: "journeys", label: "sectionJourneys" },
    { section: "locations", label: "sectionLocations" },
    { section: "devices", label: "sectionDevices" },
    // Only where versions are sent: no empty report for a site without one.
    { section: "versions", label: "sectionVersions", needsVersions: true },
    { section: "retention", label: "sectionRetention" },
    { section: "setup", label: "sectionSetup" },
    { section: "settings", label: "sectionSettings" },
];

/** Where a project's reports may start: its first imported day, or when it was created. */
export function historyStart(project: { createdAt: string; historyFrom?: string }): string {
    return project.historyFrom && project.historyFrom < project.createdAt
        ? project.historyFrom
        : project.createdAt;
}

export function projectHref(projectId: string, section: Section = "overview"): string {
    return section === "overview" ? `/projects/${projectId}` : `/projects/${projectId}/${section}`;
}

// "Visitors" for a website and "users" for an extension: the same number, in
// the word each kind of customer actually uses for the people behind it.
// The kind as the dashboard names it everywhere: badges, settings, setup.
export function kindLabel(kind: ProjectKind, t: Translator<"dashboard">): string {
    return t(kind === "web" ? "kindWeb" : kind === "extension" ? "kindExtension" : "kindApp");
}

export function peopleWord(
    kind: ProjectKind,
    t: Translator<"dashboard">,
    capitalised = false,
): string {
    if (kind === "web") return t(capitalised ? "visitorsTitle" : "visitors");
    return t(capitalised ? "usersTitle" : "users");
}

export type Health = { state: "live" | "quiet" | "waiting"; label: string };

// Three states, because "no events yet" and "no events lately" call for
// different actions: the first means finish the install, the second means
// something that worked has stopped.
export function projectHealth(
    project: Pick<ProjectSummary, "lastEventAt">,
    now: string,
    t: Translator<"dashboard">,
): Health {
    if (!project.lastEventAt) return { state: "waiting", label: t("healthWaiting") };

    const age = Date.parse(now) - Date.parse(project.lastEventAt);
    return age <= 24 * 3_600_000
        ? { state: "live", label: t("healthLive", { ago: timeAgo(project.lastEventAt, now, t) }) }
        : {
              state: "quiet",
              label: t("healthQuiet", { ago: timeAgo(project.lastEventAt, now, t) }),
          };
}

export function timeAgo(iso: string, now: string, t: Translator<"dashboard">): string {
    const seconds = Math.max(0, Math.round((Date.parse(now) - Date.parse(iso)) / 1000));
    if (seconds < 45) return t("justNow");

    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return t("minutesAgo", { count: minutes });

    const hours = Math.round(minutes / 60);
    if (hours < 24) return t("hoursAgo", { count: hours });

    const days = Math.round(hours / 24);
    return days === 1 ? t("yesterday") : t("daysAgo", { count: days });
}

// A language's name in the page's language, or its code when there is none to give.
export function languageName(code: string, locale: Locale): string {
    try {
        const name = new Intl.DisplayNames([locale], { type: "language" }).of(code);
        return name && name !== code ? name : code;
    } catch {
        return code;
    }
}

export function countryName(code: string, locale: Locale): string {
    try {
        return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
    } catch {
        return code;
    }
}

export function formatNumber(value: number, locale: Locale): string {
    return value.toLocaleString(locale);
}
