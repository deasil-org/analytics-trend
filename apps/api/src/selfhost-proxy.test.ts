import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";

// The self-hosted copy's Caddy sends some paths to the API and the rest to the
// dashboard (deploy/selfhost/Caddyfile). Every route the API registers must
// reach it; the dashboard's own test checks that none of its pages does.

const CADDYFILE = readFileSync(
    new URL("../../../deploy/selfhost/Caddyfile", import.meta.url),
    "utf8",
);

// The patterns of the Caddyfile's `@api path` line: an exact path, or one
// ending in * for everything under it, which is all Caddy's path matcher is
// given there.
function apiPatterns(caddyfile: string): string[] {
    const line = caddyfile.split("\n").find((each) => each.trim().startsWith("@api path "));
    if (!line) throw new Error("The Caddyfile has no @api path matcher");
    return line.trim().split(/\s+/).slice(2);
}

const matches = (pattern: string, path: string) =>
    pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern;

describe("the self-hosted proxy", () => {
    it("every API route reaches the API", async () => {
        const app = buildApp({ sendMail: async () => "sent" });
        // The plugins register their routes when the app gets ready, so this sees
        // them all; /health is registered at once, before it, and is added by hand.
        const paths = ["/health"];
        app.addHook("onRoute", (route) => {
            paths.push(route.url);
        });
        await app.ready();
        await app.close();
        expect(paths.length).toBeGreaterThan(50);
        const patterns = apiPatterns(CADDYFILE);
        // "*" is the catch-all the CORS plugin registers for preflights, not an address of its own.
        const real = paths.filter((path) => path !== "*");
        expect(real.filter((path) => !patterns.some((pattern) => matches(pattern, path)))).toEqual(
            [],
        );
    });

    // Without HSTS, someone on the network can strip HTTPS from a first visit
    // and relay the password and the code. Without a size limit, one huge form
    // post fills the dashboard's memory (the largest real upload is a 50 MB
    // import).
    it("keeps browsers on HTTPS, and refuses bodies over 55 MB", () => {
        expect(CADDYFILE).toMatch(/header \{[^}]*Strict-Transport-Security "max-age=31536000"/s);
        expect(CADDYFILE).toMatch(/header \{[^}]*X-Content-Type-Options "nosniff"/s);
        expect(CADDYFILE).toMatch(
            /header \{[^}]*Referrer-Policy "strict-origin-when-cross-origin"/s,
        );
        expect(CADDYFILE).toMatch(/request_body \{\s*max_size 55MB\s*\}/);
    });
});
