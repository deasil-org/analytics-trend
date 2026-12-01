import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { touchReceived } from "./received.ts";

// When a project last received events, by the server's clock, so a device
// whose clock is wrong cannot hide a silence.

const ACCOUNT = "vitest-received";
let projectId: string;
let writeKey: string;
const apps: ReturnType<typeof buildApp>[] = [];

beforeEach(async () => {
    ({ projectId, writeKey } = await provisionProject(
        ACCOUNT,
        `received-${Date.now()}`,
        "extension",
    ));
});
afterEach(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
});
afterAll(async () => {
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

const lastReceived = async () =>
    (await prisma.project.findUniqueOrThrow({ where: { id: projectId } })).lastReceivedAt;

describe("touchReceived", () => {
    it("records the time, then leaves it alone for a minute", async () => {
        const t0 = new Date("2026-10-07T12:00:00Z");
        await touchReceived(projectId, t0);
        expect(await lastReceived()).toEqual(t0);
        await touchReceived(projectId, new Date(t0.getTime() + 30_000));
        expect(await lastReceived()).toEqual(t0);
        const later = new Date(t0.getTime() + 61_000);
        await touchReceived(projectId, later);
        expect(await lastReceived()).toEqual(later);
    });
});

describe("the collector", () => {
    it("records when events arrived, not when the device says they happened", async () => {
        const app = buildApp();
        apps.push(app);
        const before = Date.now();
        const response = await app.inject({
            method: "POST",
            url: "/v1/collect",
            payload: {
                writeKey,
                client: "extension",
                clientVersion: "0.5.0",
                anonymousId: "99999999-8888-7777-6666-555555555555",
                events: [
                    { name: "late_batch", ts: new Date(before - 6 * 3_600_000).toISOString() },
                ],
            },
        });
        expect(response.json().accepted).toBe(1);
        const received = await lastReceived();
        expect(received!.getTime()).toBeGreaterThanOrEqual(before - 1000);
    });
});

describe("the collector and page_engagement", () => {
    it("does not count a batch of signals alone as events received", async () => {
        const app = buildApp();
        apps.push(app);
        const response = await app.inject({
            method: "POST",
            url: "/v1/collect",
            payload: {
                writeKey,
                client: "web",
                clientVersion: "0.6.0",
                anonymousId: "99999999-8888-7777-6666-444444444444",
                events: [
                    {
                        name: "page_engagement",
                        ts: new Date().toISOString(),
                        props: { $engaged_ms: 4000, $path: "/" },
                    },
                ],
            },
        });
        expect(response.json().accepted).toBe(1);
        expect(await lastReceived()).toBeNull();
    });
});
