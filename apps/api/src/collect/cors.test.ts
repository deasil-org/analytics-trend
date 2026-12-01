// These run against buildApp() rather than a hand-rolled Fastify instance on
// purpose. The bug they exist to catch was invisible to every other test in
// this suite precisely because nothing exercised the assembled app the way a
// browser does: in-process calls and curl both ignore CORS entirely, so a
// collector that no browser could reach passed 134 green tests.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

const ACCOUNT = "vitest-collect-cors";
const ORIGIN = "https://www.example.com";
let writeKey: string;

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

beforeAll(async () => {
    ({ writeKey } = await provisionProject(ACCOUNT, "cors-project", "web"));
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

function batch(overrides: Record<string, unknown> = {}) {
    return {
        writeKey,
        client: "web",
        clientVersion: "0.1.0",
        anonymousId: "99999999-8888-7777-6666-555555555555",
        events: [{ name: "page_view", ts: new Date().toISOString() }],
        ...overrides,
    };
}

describe("CORS on the collect endpoint", () => {
    it("answers the preflight a browser sends before a JSON batch", async () => {
        const response = await buildTestApp().inject({
            method: "OPTIONS",
            url: "/v1/collect",
            headers: {
                origin: ORIGIN,
                "access-control-request-method": "POST",
                "access-control-request-headers": "content-type",
            },
        });

        // Without the plugin this route does not exist and Fastify answers 404,
        // which a browser treats as a failed preflight and never sends the POST.
        expect(response.statusCode).toBeLessThan(300);
        expect(response.headers["access-control-allow-origin"]).toBe(ORIGIN);
        expect(String(response.headers["access-control-allow-headers"]).toLowerCase()).toContain(
            "content-type",
        );
        expect(String(response.headers["access-control-allow-methods"])).toContain("POST");
    });

    it("caches the preflight so every batch does not pay an extra round trip", async () => {
        const response = await buildTestApp().inject({
            method: "OPTIONS",
            url: "/v1/collect",
            headers: { origin: ORIGIN, "access-control-request-method": "POST" },
        });

        expect(Number(response.headers["access-control-max-age"])).toBeGreaterThan(0);
    });

    it("varies on Origin, since the allow-origin header reflects the caller", async () => {
        const response = await buildTestApp().inject({
            method: "OPTIONS",
            url: "/v1/collect",
            headers: { origin: ORIGIN, "access-control-request-method": "POST" },
        });

        // A shared cache that ignored this would hand one customer's site the
        // allow-origin header minted for another's, and the browser would reject it.
        expect(String(response.headers.vary)).toContain("Origin");
    });

    it("puts the allow-origin header on a successful cross-origin POST", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            headers: { origin: ORIGIN, "content-type": "application/json" },
            payload: batch(),
        });

        expect(response.statusCode).toBe(202);
        // Its absence is the exact reason a browser discards an otherwise
        // successful response: the request is made, the events land, and the page
        // still sees a network error.
        expect(response.headers["access-control-allow-origin"]).toBe(ORIGIN);
    });

    it("keeps CORS headers on a 401 so the reason is readable cross-origin", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            headers: { origin: ORIGIN, "content-type": "application/json" },
            payload: batch({ writeKey: "wk_does_not_exist" }),
        });

        expect(response.statusCode).toBe(401);
        // Without this a customer integrating the SDK sees an opaque network
        // failure instead of "Unknown write key", and has nothing to debug with.
        expect(response.headers["access-control-allow-origin"]).toBe(ORIGIN);
        expect(response.json()).toEqual({ error: "Unknown write key" });
    });

    it("keeps CORS headers on a 400 so a malformed batch reports its reason", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            headers: { origin: ORIGIN, "content-type": "application/json" },
            payload: batch({ events: [] }),
        });

        expect(response.statusCode).toBe(400);
        expect(response.headers["access-control-allow-origin"]).toBe(ORIGIN);
    });

    it("never claims to allow credentials", async () => {
        const [preflight, post] = await Promise.all([
            buildTestApp().inject({
                method: "OPTIONS",
                url: "/v1/collect",
                headers: { origin: ORIGIN, "access-control-request-method": "POST" },
            }),
            buildTestApp().inject({
                method: "POST",
                url: "/v1/collect",
                headers: { origin: ORIGIN, "content-type": "application/json" },
                payload: batch(),
            }),
        ]);

        // The collector has no cookies or sessions to send, and the header is
        // invalid alongside an any-origin policy. Setting it would be a bug, not a
        // convenience.
        expect(preflight.headers["access-control-allow-credentials"]).toBeUndefined();
        expect(post.headers["access-control-allow-credentials"]).toBeUndefined();
    });
});
