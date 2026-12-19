// The script our Webflow app registers on a site: the same pinned file and
// integrity hash as the tag Setup and the guides give (script.test.ts holds
// the two together). A release moves both.
const SRC = "https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js";

export const WEBFLOW_SCRIPT = {
    src: SRC,
    integrity: "sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i",
    version: /@analyticstrend\/web@([^/]+)\//.exec(SRC)![1]!,
    // Webflow derives the script's id from this: "analyticstrend".
    displayName: "AnalyticsTrend",
} as const;
