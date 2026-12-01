import type { Locale } from "./locales.ts";
import type account from "./messages/en/account.ts";
import type analyses from "./messages/en/analyses.ts";
import type auth from "./messages/en/auth.ts";
import type common from "./messages/en/common.ts";
import type connect from "./messages/en/connect.ts";
import type dashboard from "./messages/en/dashboard.ts";
import type links from "./messages/en/links.ts";
import type projects from "./messages/en/projects.ts";
import type reports from "./messages/en/reports.ts";

// The shapes of the translation catalogs. Each
// namespace is one module per language under messages/<locale>/. English is
// the source and is written `as const`; every other language's module is
// written `satisfies Catalog<typeof en>`, so a missing or misspelt key fails
// the type check rather than showing a blank on one language's page.

/** A message that changes with a count, by Intl.PluralRules category. */
export type Plural = {
    zero?: string;
    one?: string;
    two?: string;
    few?: string;
    many?: string;
    other: string;
};
export type Message = string | Plural;

export type Catalog<E> = { [K in keyof E]: E[K] extends string ? string : Plural };

// Type-only, so nothing here pulls a catalog into a bundle. A page receives
// its catalogs from its loader (messages.server.ts), in its own language only.
export type Namespaces = {
    account: typeof account;
    analyses: typeof analyses;
    auth: typeof auth;
    common: typeof common;
    connect: typeof connect;
    dashboard: typeof dashboard;
    links: typeof links;
    projects: typeof projects;
    reports: typeof reports;
};
export type Namespace = keyof Namespaces;
export type Messages = { [N in Namespace]?: Catalog<Namespaces[N]> };

/**
 * Strings that are rightly the same as the English in some languages, by
 * `namespace.key`. The catalog test fails on any other translation identical
 * to its English, because English pasted in to satisfy the type check is the
 * cheapest way to make a catalog look finished.
 */
export const SAME_AS_ENGLISH: Record<string, readonly Locale[]> = {
    "common.menu": ["fr", "pt"],
    "common.articles": ["fr"],
    "common.legal": ["es"],
    "common.dpa": ["fr", "es", "pt"],
    "common.themeSystem": ["de"],
    // Product names, the same in every language.
    "projects.importSourceGa4": ["fr", "es", "pt", "de"],
    "projects.importSourcePlausible": ["fr", "es", "pt", "de"],
    "projects.importSourceFathom": ["fr", "es", "pt", "de"],
    "auth.code": ["fr", "de"],
    "dashboard.accountNotifications": ["fr"],
    "dashboard.documentation": ["fr"],
    "dashboard.roleAdmin": ["fr", "es", "pt", "de"],
    "dashboard.sectionPages": ["fr"],
    "dashboard.sectionSources": ["fr"],
    "dashboard.sectionVersions": ["fr"],
    "dashboard.dayRange": ["fr", "es", "pt", "de"],
    "dashboard.dimensionVersion": ["fr", "de"],
    "dashboard.dimensionSource": ["fr"],
    "dashboard.pagesTitle": ["fr"],
    "dashboard.pagesOne": ["fr"],
    "dashboard.pagesName": ["fr"],
    "dashboard.conversions": ["fr", "de"],
    "dashboard.date": ["fr"],
    "dashboard.points": ["fr", "es"],
    "dashboard.accountGeneral": ["es"],
    "dashboard.demo": ["es", "de"],
    "dashboard.filterLabel": ["es", "pt", "de"],
    "dashboard.tooltipRows": ["es", "pt", "de"],
    "dashboard.accountDomains": ["de"],
    "dashboard.sectionFunnels": ["de"],
    "dashboard.kindWeb": ["de"],
    "dashboard.kindApp": ["de"],
    "dashboard.dimensionRegion": ["de"],
    "dashboard.dimensionBrowser": ["de"],
    "dashboard.dimensionMedium": ["de"],
    "reports.dayUtc": ["fr", "es", "pt", "de"],
    "reports.page": ["fr"],
    "reports.version": ["fr", "de"],
    "reports.wordVersion": ["fr"],
    "reports.sources": ["fr"],
    "reports.wordSource": ["fr"],
    "reports.wordSources": ["fr"],
    "reports.site": ["fr", "pt"],
    "reports.wordSite": ["fr", "pt"],
    "reports.versionShare": ["fr", "es", "pt", "de"],
    "reports.live": ["de"],
    "reports.browser": ["de"],
    "reports.region": ["de"],
    "reports.details": ["de"],
    "analyses.page": ["fr"],
    "analyses.wordConversions": ["fr"],
    "analyses.rulePage": ["fr"],
    "analyses.cohortCell": ["fr", "es", "pt", "de"],
    "analyses.name": ["de"],
    "projects.status": ["pt", "de"],
    "projects.name": ["de"],
    "account.actions": ["fr"],
    "account.pauseMark": ["fr", "de"],
    "account.plan": ["es"],
    "account.name": ["de"],
    "account.tokenPlaceholder": ["de"],
    "account.domain": ["de"],
    "links.invitationTitle": ["fr"],
};
