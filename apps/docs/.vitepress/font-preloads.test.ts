import { describe, expect, it } from "vitest";
import { fontPreloads } from "./font-preloads.ts";

describe("fontPreloads", () => {
    const assets = [
        "/docs/assets/app.B1x2.js",
        "/docs/assets/plus-jakarta-sans-latin-400-normal.Dhut76fR.woff2",
        "/docs/assets/plus-jakarta-sans-latin-400-normal.BDKaGhyp.woff",
        "/docs/assets/plus-jakarta-sans-latin-ext-400-normal.D127hM_v.woff2",
        "/docs/assets/plus-jakarta-sans-latin-600-normal.DLTa1BUW.woff2",
        "/docs/assets/ibm-plex-mono-latin-400-normal.DMJ8VG8y.woff2",
        "/docs/assets/inter-roman-latin.Di8DUHzh.woff2",
    ];

    // Only the interface face's Latin WOFF2 files: the ones every page draws
    // its text in, and the ones a browser that preloads would choose.
    it("preloads the interface face's Latin files and nothing else", () => {
        expect(fontPreloads(assets)).toEqual([
            [
                "link",
                {
                    rel: "preload",
                    href: "/docs/assets/plus-jakarta-sans-latin-400-normal.Dhut76fR.woff2",
                    as: "font",
                    type: "font/woff2",
                    crossorigin: "",
                },
            ],
            [
                "link",
                {
                    rel: "preload",
                    href: "/docs/assets/plus-jakarta-sans-latin-600-normal.DLTa1BUW.woff2",
                    as: "font",
                    type: "font/woff2",
                    crossorigin: "",
                },
            ],
        ]);
    });
});
