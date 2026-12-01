import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

const ACCOUNT = "vitest-collect-auth";
let writeKey: string;

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

beforeAll(async () => {
    ({ writeKey } = await provisionProject(ACCOUNT, "auth-project", "extension"));
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

function batch(overrides: Record<string, unknown> = {}) {
    return {
        writeKey,
        client: "extension",
        clientVersion: "0.1.0",
        anonymousId: "11111111-2222-3333-4444-555555555555",
        events: [{ name: "popup_opened", ts: new Date().toISOString() }],
        ...overrides,
    };
}

describe("POST /v1/collect authentication", () => {
    it("accepts a batch with a valid write key", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch(),
        });
        expect(response.statusCode).toBe(202);
    });

    it("rejects an unknown write key with 401", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch({ writeKey: "wk_does_not_exist" }),
        });
        expect(response.statusCode).toBe(401);
    });

    it("rejects a malformed batch with 400 and a reason", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/v1/collect",
            payload: batch({ events: [] }),
        });
        expect(response.statusCode).toBe(400);
        expect(response.json().error).toContain("events must contain");
    });

    it("answers the health check", async () => {
        const response = await buildTestApp().inject({ method: "GET", url: "/health" });
        expect(response.statusCode).toBe(200);
    });
});
