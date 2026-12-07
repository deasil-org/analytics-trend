import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import type { Refusal } from "./types.ts";
import { testPlugin } from "./test-plugin.ts";

// A plug-in can refuse a batch of events, with its own status and body, and
// nothing is stored. It can never refuse one by failing: a plug-in that throws
// counts as no refusal, so a broken plug-in never stops the collector.

const ACCOUNT = "vitest-plugin-collection";
let projectId = "";
let writeKey = "";
let accountId = "";
let answer: () => Promise<Refusal | null> = async () => null;
const asked: string[] = [];
const app = buildApp({
    sendMail: async () => "sent",
    plugins: [
        testPlugin(
            {},
            {
                collection: async (id) => {
                    asked.push(id);
                    return answer();
                },
            },
        ),
    ],
});

const batch = () =>
    app.inject({
        method: "POST",
        url: "/v1/collect",
        headers: { "content-type": "application/json" },
        payload: {
            writeKey,
            client: "web",
            clientVersion: "0.6.1",
            anonymousId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            events: [{ name: "signup", ts: new Date().toISOString() }],
        },
    });
const uninstall = () =>
    app.inject({
        method: "GET",
        url: `/v1/uninstall?k=${writeKey}&u=99998888-7777-6666-5555-444433332222`,
    });

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    ({ accountId, projectId, writeKey } = await provisionProject(ACCOUNT, "collection", "web"));
});

beforeEach(async () => {
    answer = async () => null;
    asked.length = 0;
    await prisma.event.deleteMany({ where: { projectId } });
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    await app.close();
    await prisma.$disconnect();
});

describe("a plug-in's refusal", () => {
    it("is answered with its status and body, and nothing is stored", async () => {
        answer = async () => ({ status: 402, body: { error: "example" } });
        const response = await batch();
        expect(response.statusCode).toBe(402);
        expect(response.json()).toEqual({ error: "example" });
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
    });

    it("may be a quiet 202", async () => {
        answer = async () => ({ status: 202, body: { accepted: 0, filtered: "example" } });
        const response = await batch();
        expect(response.statusCode).toBe(202);
        expect(response.json()).toEqual({ accepted: 0, filtered: "example" });
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
    });

    it("keeps an uninstall out too, answered as the route always answers", async () => {
        answer = async () => ({ status: 402, body: { error: "example" } });
        expect((await uninstall()).statusCode).toBe(204);
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
    });

    it("is asked about the project's account", async () => {
        await batch();
        expect(asked).toEqual([accountId]);
    });
});

describe("a plug-in that fails", () => {
    it("refuses nothing: the batch is stored", async () => {
        answer = async () => {
            throw new Error("boom");
        };
        const response = await batch();
        expect(response.statusCode).toBe(202);
        expect(response.json()).toMatchObject({ accepted: 1 });
        expect(await prisma.event.count({ where: { projectId } })).toBe(1);
    });
});
