import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

// A demo project holds only what the server makes up:
// its write key is refused, as an unknown one is.

const ACCOUNT = "vitest-demo-key";
let projectId: string;
let writeKey: string;
const apps: ReturnType<typeof buildApp>[] = [];

beforeEach(async () => {
    ({ projectId, writeKey } = await provisionProject(
        ACCOUNT,
        `demo-key-${Date.now()}`,
        "extension",
    ));
    await prisma.project.update({ where: { id: projectId }, data: { isDemo: true } });
});
afterEach(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
});
afterAll(async () => {
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

describe("a demo project's write key", () => {
    it("is refused by the collector, and nothing is stored", async () => {
        const app = buildApp();
        apps.push(app);
        const response = await app.inject({
            method: "POST",
            url: "/v1/collect",
            payload: {
                writeKey,
                client: "extension",
                clientVersion: "0.5.0",
                anonymousId: "99999999-8888-7777-6666-555555555555",
                events: [{ name: "pretend", ts: new Date().toISOString() }],
            },
        });
        expect(response.statusCode).toBe(401);
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
    });

    it("is ignored by the uninstall link", async () => {
        const app = buildApp();
        apps.push(app);
        const response = await app.inject({
            method: "GET",
            url: `/v1/uninstall?k=${writeKey}&u=99999999-8888-7777-6666-555555555555`,
        });
        expect(response.statusCode).toBe(204);
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
    });
});
