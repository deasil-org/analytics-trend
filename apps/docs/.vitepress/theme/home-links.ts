// What the docs home offers beside and under its hero: the pages most readers come for, beside the search panel, and the
// three ways to install. Kept here, as data, so home-links.test.ts can hold
// every link to a page that exists.

import type { DocsKey } from "../i18n/index.ts";

// Words by their catalog key (i18n/messages), so the home reads in its own
// language; links as English writes them, the language's prefix added where
// they are drawn.
export type HomeLink = { text: DocsKey; link: string };
export type StartCard = { title: DocsKey; details: DocsKey; link: string };

export const POPULAR_PAGES: HomeLink[] = [
    { text: "pageInstallWeb", link: "/guide/install-web" },
    { text: "pageEvents", link: "/guide/events" },
    { text: "pageCollectorApi", link: "/reference/collector-api" },
];

// Mobile is named in the third card only, beside the App guide it links to
// (positioning.test.ts holds the same rule for the hero).
export const START_CARDS: StartCard[] = [
    { title: "pageInstallWeb", details: "startWebDetails", link: "/guide/install-web" },
    {
        title: "startExtensionTitle",
        details: "startExtensionDetails",
        link: "/guide/install-chrome",
    },
    { title: "pageInstallApp", details: "startAppDetails", link: "/guide/install-app" },
];
