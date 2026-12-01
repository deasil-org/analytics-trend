// The script our Webflow app registers on a site: the same pinned file and
// integrity hash as the tag Setup and the guides give (script.test.ts holds
// the two together). A release moves both.
const SRC = "https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.9.0/dist/script.js";

export const WEBFLOW_SCRIPT = {
    src: SRC,
    integrity: "sha384-IHJD1pTVx0egmy3kUmvYCynQK4QwU/095nmWv4UZrnroN07OF0hnlRNk2ITpEE74",
    version: /@analyticstrend\/web@([^/]+)\//.exec(SRC)![1]!,
    // Webflow derives the script's id from this: "analyticstrend".
    displayName: "AnalyticsTrend",
} as const;
