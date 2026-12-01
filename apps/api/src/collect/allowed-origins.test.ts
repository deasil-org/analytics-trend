// Through buildApp(), as a browser would send it, like cors.test.ts: the
// check reads the Origin header the assembled app receives.

import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

const ACCOUNT = "vitest-allowed-origins";
let writeKey: string;
let projectId: string;
let sequence = 0;

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

beforeEach(async () => {
    ({ writeKey, projectId } = await provisionProject(ACCOUNT, `origins-${++sequence}`, "web"));
});
afterEach(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
});
afterAll(async () => {
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

// Each event a second apart, so none is taken for a duplicate.
function send(app: ReturnType<typeof buildApp>, origin?: string, events = 1) {
    const now = Date.now();
    return app.inject({
        method: "POST",
        url: "/v1/collect",
        headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
        payload: {
            writeKey,
            client: "web",
            clientVersion: "0.1.0",
            anonymousId: "99999999-8888-7777-6666-555555555555",
            events: Array.from({ length: events }, (_, index) => ({
                name: "page_view",
                ts: new Date(now - (sequence * 100 + index) * 1000).toISOString(),
            })),
        },
    });
}

const counted = (origin: string) =>
    prisma.projectOrigin.findUnique({ where: { projectId_origin: { projectId, origin } } });

describe("allowed origins at the collector", () => {
    it("accepts any origin with no list, and counts where events came from", async () => {
        const app = buildTestApp();
        await send(app, "https://a.test", 2);
        await send(app, "https://b.test");
        const rows = await prisma.projectOrigin.findMany({
            where: { projectId },
            orderBy: { origin: "asc" },
        });
        expect(rows.map((row) => [row.origin, row.accepted, row.refused])).toEqual([
            ["a.test", 2, 0],
            ["b.test", 1, 0],
        ]);
    });

    it("refuses an off-list origin without storing anything, and counts it", async () => {
        await prisma.project.update({
            where: { id: projectId },
            data: { allowedOrigins: ["a.test"] },
        });
        const app = buildTestApp();
        const refused = await send(app, "https://evil.test", 3);
        expect(refused.statusCode).toBe(202);
        expect(refused.json()).toEqual({
            accepted: 0,
            rejectedNames: [],
            invalidEvents: [],
            filtered: "origin",
        });
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
        expect(await counted("evil.test")).toMatchObject({ accepted: 0, refused: 3 });
        expect((await send(app, "https://a.test")).json().accepted).toBe(1);
    });

    it("refuses a request with no Origin only when there is a list", async () => {
        const app = buildTestApp();
        expect((await send(app)).json().accepted).toBe(1);
        await prisma.project.update({
            where: { id: projectId },
            data: { allowedOrigins: ["a.test"] },
        });
        expect((await send(app)).json().filtered).toBe("origin");
        expect(await counted("(none)")).toMatchObject({ accepted: 1, refused: 1 });
    });

    it("counts the 51st origin as (other)", async () => {
        await prisma.projectOrigin.createMany({
            data: Array.from({ length: 50 }, (_, index) => ({
                projectId,
                origin: `site-${index}.test`,
            })),
        });
        await send(buildTestApp(), "https://one-too-many.test");
        expect(await counted("(other)")).toMatchObject({ accepted: 1 });
        expect(await counted("one-too-many.test")).toBeNull();
    });

    it("leaves the uninstall link unchecked", async () => {
        await prisma.project.update({
            where: { id: projectId },
            data: { allowedOrigins: ["a.test"] },
        });
        await buildTestApp().inject({
            method: "GET",
            url: `/v1/uninstall?k=${writeKey}&u=99999999-8888-7777-6666-555555555555`,
        });
        expect(await prisma.event.count({ where: { projectId, name: "uninstall" } })).toBe(1);
    });
});
