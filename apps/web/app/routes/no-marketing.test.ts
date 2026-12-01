// @vitest-environment node
import { describe, expect, it } from "vitest";
import routes from "../routes.ts";
import * as home from "./home.tsx";

// The marketing site is deasil-org/analytics-trend-web's now, and on
// analyticstrend.com the droplet's proxy sends these addresses there. A copy
// left here would be a second, drifting version of each page, reachable on a
// self-hosted copy as the business's own marketing.
const MARKETING = [
    "pricing",
    "terms",
    "privacy",
    "dpa",
    "refunds",
    "tools/store-disclosure",
    "sitemap.xml",
    "llms.txt",
];
const PREFIXES = ["", "fr/", "es/", "pt/", "de/"];

describe("the dashboard", () => {
    it("has no marketing page", () => {
        const paths = new Set(routes.map((entry) => entry.path));
        for (const prefix of PREFIXES)
            for (const page of MARKETING)
                expect(paths.has(`${prefix}${page}`), `${prefix}${page}`).toBe(false);
        expect(
            routes.some((entry) =>
                /routes\/(legal\/|pricing|terms|privacy|dpa|refunds|store-disclosure|sitemap|llms)/.test(
                    entry.file,
                ),
            ),
        ).toBe(false);
    });

    it("answers its home with a redirect, never a page", () => {
        expect("default" in home).toBe(false);
    });
});
