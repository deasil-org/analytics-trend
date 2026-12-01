// The breakdown's dimensions, shared by the tools that read them and the one that lists them.

// The breakdown's `by`, and the report dimension each reads.
export const BY = {
    pages: null,
    entry_pages: "entry",
    // An app's: its screens report, and its first screens,
    // which share the entry dimension with a website's entry pages.
    screens: null,
    first_screens: "entry",
    channel: "channel",
    source: "source",
    medium: "medium",
    campaign: "campaign",
    content: "content",
    term: "term",
    referrer: "referrer",
    country: "country",
    region: "region",
    browser: "browser",
    os: "os",
    device: "device",
    language: "language",
    version: "version",
} as const;
export type By = keyof typeof BY;
export const WEBSITE_ONLY = new Set<By>([
    "pages",
    "entry_pages",
    "channel",
    "source",
    "medium",
    "campaign",
    "content",
    "term",
    "referrer",
]);
export const APP_ONLY = new Set<By>(["screens", "first_screens"]);
