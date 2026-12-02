import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The demo's screens, by the file that loads each one's report. When the API
// says the demo is busy, a screen answers 503 with Retry-After through
// ensureOk (api.ts). On 2026-11-12 each of these turned that 503 into a 500
// with a hand-written `throw new Error(… responded …)`, which tells a crawler
// nothing about when to come back.
const LOADERS = [
    "routes/overview.tsx",
    "routes/sources.tsx",
    "routes/referrals.tsx",
    "routes/goals.tsx",
    "routes/funnels.tsx",
    "routes/journeys.tsx",
    "routes/events.tsx",
    "routes/locations.tsx",
    "routes/devices.tsx",
    "routes/versions.tsx",
    "routes/retention.tsx",
    "lib/views.server.ts",
];

const APP = path.join(import.meta.dirname, "..");

describe("the demo's screens", () => {
    it("no demo screen turns a failed answer into an error by hand", () => {
        const byHand = LOADERS.filter((file) =>
            /throw new Error\(`[^`]*responded/.test(readFileSync(path.join(APP, file), "utf8")),
        );
        expect(byHand).toEqual([]);
    });

    // The demo's limits are asked by the server itself, before React Router
    // matches a route (demo-door.server.ts). The production image holds
    // server.ts and the build and nothing else of app/, so the door comes out
    // of the build, through its entry module; a server that starts without it
    // would render every screen a crawler asks for, and say nothing.
    it("the server asks the door before anything else", () => {
        const server = readFileSync(path.join(APP, "..", "server.ts"), "utf8");
        const entry = readFileSync(path.join(APP, "entry.server.tsx"), "utf8");

        expect(entry).toMatch(
            /export \{ demoDoor, keepDemoPass \} from "\.\/lib\/demo-door\.server\.ts";/,
        );
        expect(server).toMatch(/const \{ demoDoor, keepDemoPass \} = build\.entry\.module as /);
        expect(server).toMatch(
            /if \(typeof demoDoor !== "function" \|\| typeof keepDemoPass !== "function"\) \{?\s*throw new Error\(/,
        );
        expect(server).toMatch(/fastify\.addHook\("onRequest"/);
        // Nothing of app/ beyond what the image copies, and those files import
        // nothing of app/ themselves.
        const dockerfile = readFileSync(path.join(APP, "..", "Dockerfile"), "utf8");
        const imported = [...server.matchAll(/from "\.\/(app\/[^"]+)"/g)].map((match) => match[1]!);
        expect(imported).toContain("app/lib/url.ts");
        for (const file of imported) {
            expect(dockerfile, file).toContain(`/app/apps/web/${file} ./apps/web/${file}`);
            const source = readFileSync(path.join(APP, "..", file), "utf8");
            expect(source, file).not.toMatch(/from "\.{1,2}\//);
        }
    });

    // What the door hands back when it lets a request in with a pass in its
    // address: the app is given the address without the pass,
    // so no loader reads it and no link is drawn with it, and a redirect from
    // one demo address to another is given it back.
    it("the server gives the app the address the door hands back, and keeps the pass on a redirect", () => {
        const server = readFileSync(path.join(APP, "..", "server.ts"), "utf8");
        expect(server).toMatch(/method: request\.method/);
        expect(server).toMatch(/request\.raw\.url = \w+\.url;/);
        expect(server).toMatch(/keepDemoPass\(location, \w+(\.\w+)*\)/);
    });
});
