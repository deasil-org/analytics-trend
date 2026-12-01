// Where each tool's numbers are on the dashboard: every answer
// carries a link to the page showing the same, in the state asked for, so the
// reader can check. Every query name here is one the web route reads.

export type Section =
    | ""
    | "pages"
    | "sources"
    | "referrals"
    | "goals"
    | "funnels"
    | "journeys"
    | "events"
    | "locations"
    | "devices"
    | "versions"
    | "screens"
    | "retention"
    | "setup";

type Params = Record<string, string | string[] | undefined>;

export function dashboardLink(
    appUrl: string,
    projectId: string,
    section: Section,
    params: Params = {},
): string {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value === undefined) continue;
        for (const each of Array.isArray(value) ? value : [value]) query.append(key, each);
    }
    const text = query.toString();
    return `${appUrl}/projects/${projectId}${section ? `/${section}` : ""}${text ? `?${text}` : ""}`;
}

export const projectsLink = (appUrl: string) => `${appUrl}/projects`;

export type ScopeLinkArgs = {
    projectId: string;
    range?: string;
    from?: string;
    to?: string;
    filters?: string[];
};

/** The scope a page reads: range, from, to and filter. */
export function scopeParams(args: Omit<ScopeLinkArgs, "projectId">): Params {
    return {
        range: args.range,
        from: args.from,
        to: args.to,
        filter: args.filters?.length ? args.filters : undefined,
    };
}

// The page, and the query that opens it on the same dimension, for each `by`.
// An app's first screens are the Screens page's entry tab: view=first.
const BY_PAGE: Record<string, { section: Section; params?: Record<string, string> }> = {
    pages: { section: "pages" },
    entry_pages: { section: "pages", params: { view: "entry" } },
    screens: { section: "screens" },
    first_screens: { section: "screens", params: { view: "first" } },
    channel: { section: "sources", params: { dimension: "channel" } },
    source: { section: "sources", params: { dimension: "source" } },
    medium: { section: "sources", params: { dimension: "medium" } },
    campaign: { section: "sources", params: { dimension: "campaign" } },
    content: { section: "sources", params: { dimension: "content" } },
    term: { section: "sources", params: { dimension: "term" } },
    referrer: { section: "referrals" },
    country: { section: "locations" },
    region: { section: "locations" },
    language: { section: "locations", params: { view: "language" } },
    browser: { section: "devices", params: { view: "browser" } },
    os: { section: "devices", params: { view: "os" } },
    device: { section: "devices", params: { view: "device" } },
    version: { section: "versions" },
};

export function breakdownLink(
    appUrl: string,
    args: ScopeLinkArgs & { by: string; goalId?: string },
): string {
    const page = BY_PAGE[args.by] ?? { section: "" as Section };
    return dashboardLink(appUrl, args.projectId, page.section, {
        ...page.params,
        ...scopeParams(args),
        goal: args.goalId,
    });
}

export function journeysLink(
    appUrl: string,
    args: ScopeLinkArgs & {
        mode?: string;
        step?: string;
        goalId?: string;
        through?: string[];
        depth?: number;
        rows?: number;
        hide?: string[];
        pagesOnly?: boolean;
        screensOnly?: boolean;
    },
): string {
    return dashboardLink(appUrl, args.projectId, "journeys", {
        ...scopeParams(args),
        mode: args.mode,
        step: args.step || undefined,
        goal: args.goalId,
        through: args.through?.length ? args.through : undefined,
        depth: args.depth === undefined ? undefined : String(args.depth),
        rows: args.rows === undefined ? undefined : String(args.rows),
        hide: args.hide?.length ? args.hide : undefined,
        pages: args.pagesOnly || args.screensOnly ? "1" : undefined,
    });
}

/** Tools 10 and 12 link here: describe_project to the events it describes, check_install to the install page. */
export const describeProjectLink = (appUrl: string, projectId: string) =>
    dashboardLink(appUrl, projectId, "events");
export const checkInstallLink = (appUrl: string, projectId: string) =>
    dashboardLink(appUrl, projectId, "setup");
