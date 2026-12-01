import type { Bucket, Point } from "../charts/states.ts";
import type { MessageKey, Translator } from "../i18n/react.tsx";
import type { Filter } from "./scope.ts";

// What a website's Pages and an app's Screens share, kept
// apart from their routes so the loader in views.server.ts can use it: a
// route module's own exports, other than its loader and action, end up in
// the browser bundle with everything they import.

// What GET /api/projects/:id/pages answers with.
export type PageCounts = {
    // Imported history was left out under a filter.
    importedHidden?: boolean;
    scope: {
        from: string;
        to: string;
        previous: { from: string; to: string } | null;
        filters: Filter[];
    };
    // visitors is null for the rollup's (other), whose pages are not known.
    rows: { path: string; views: number; previousViews: number | null; visitors: number | null }[];
    rest: { rows: number; views: number };
    series: { bucket: Bucket; lines: { value: string; points: Point[] }[] };
    // Under a filter, the first day views are counted from.
    viewsFrom: string | null;
    // The first day visitors are counted from, when the range starts earlier.
    visitorsFrom: string | null;
};

export type PageView = "top" | "entry";

// A website's pages, or an app's screens: the same two
// reports, the most viewed and where each day began, in their own words.
export type ViewSubject = "pages" | "screens";
export const WORDS = {
    pages: {
        section: "pages",
        entryParam: "entry",
        title: "pagesTitle",
        top: "pagesTop",
        entry: "pagesEntry",
        entryOne: "pagesEntryOne",
        entryWord: "pagesEntryWord",
        tabs: "pagesTabs",
        chart: "pagesChart",
        one: "pagesOne",
        name: "pagesName",
        views: "pagesViews",
        unrecorded: "pagesUnrecorded",
    },
    screens: {
        section: "screens",
        entryParam: "first",
        title: "screensTitle",
        top: "screensTop",
        entry: "screensEntry",
        entryOne: "screensEntryOne",
        entryWord: "screensEntryWord",
        tabs: "screensTabs",
        chart: "screensChart",
        one: "screensOne",
        name: "screensName",
        views: "screensViews",
        unrecorded: "screensUnrecorded",
    },
} as const satisfies Record<
    ViewSubject,
    { section: string; entryParam: string } & Record<
        (typeof WORD_KEYS)[number],
        MessageKey<"dashboard">
    >
>;

const WORD_KEYS = [
    "title",
    "top",
    "entry",
    "entryOne",
    "entryWord",
    "tabs",
    "chart",
    "one",
    "name",
    "views",
    "unrecorded",
] as const;

/** A subject's words, translated: what the pages and screens reports say. */
export function wordsOf(subject: ViewSubject, t: Translator<"dashboard">) {
    const words = WORDS[subject];
    return {
        section: words.section,
        entryParam: words.entryParam,
        ...(Object.fromEntries(WORD_KEYS.map((prop) => [prop, t(words[prop])])) as Record<
            (typeof WORD_KEYS)[number],
            string
        >),
    };
}

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function readView(url: URL, subject: ViewSubject): PageView {
    return url.searchParams.get("view") === WORDS[subject].entryParam ? "entry" : "top";
}

// The most viewed is the default, so its links leave `view` out.
export function viewParams(view: PageView, subject: ViewSubject): Record<string, string> {
    return view === "top" ? {} : { view: WORDS[subject].entryParam };
}
