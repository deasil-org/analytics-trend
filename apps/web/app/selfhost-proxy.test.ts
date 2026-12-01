import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import routes from "./routes.ts";

// The self-hosted copy's Caddy sends some paths to the API and the rest here
// (deploy/selfhost/Caddyfile). None of the dashboard's pages may be among the
// API's: /oauth/authorize, for one, is a page here beside the API's /oauth
// routes. The API's own test checks that each of its routes reaches it.

const CADDYFILE = readFileSync(
    join(import.meta.dirname, "../../../deploy/selfhost/Caddyfile"),
    "utf8",
);

function apiPatterns(caddyfile: string): string[] {
    const line = caddyfile.split("\n").find((each) => each.trim().startsWith("@api path "));
    if (!line) throw new Error("The Caddyfile has no @api path matcher");
    return line.trim().split(/\s+/).slice(2);
}

const matches = (pattern: string, path: string) =>
    pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern;

describe("the self-hosted proxy", () => {
    it("sends none of the dashboard's pages to the API", () => {
        const paths = routes.flatMap((route) =>
            route.path === undefined ? ["/"] : [`/${route.path}`],
        );
        expect(paths).toContain("/oauth/authorize");
        const patterns = apiPatterns(CADDYFILE);
        expect(paths.filter((path) => patterns.some((pattern) => matches(pattern, path)))).toEqual(
            [],
        );
    });
});
