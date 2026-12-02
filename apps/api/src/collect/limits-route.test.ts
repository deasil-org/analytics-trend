import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { monthStart } from "../plans/usage.ts";
import { provisionProject } from "../provision.ts";
import { createRateLimiter } from "./rate-limit.ts";

// The collector's two refusals: a paused account's
// events are answered 202 and not stored; a project past its rate is told to
// wait with a 429 the SDKs retry.

const ACCOUNT = "vitest-limits-route";
let projectId = "";
let writeKey = "";
let accountId = "";
const app = buildApp({
    sendMail: async () => "sent",
    collectLimiter: createRateLimiter({ perSecond: 1, burst: 3 }),
});

function batch(target: ReturnType<typeof buildApp>, events: number) {
    return target.inject({
        method: "POST",
        url: "/v1/collect",
        headers: { "content-type": "application/json" },
        payload: {
            writeKey,
            client: "web",
            clientVersion: "0.6.1",
            anonymousId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            events: Array.from({ length: events }, () => ({
                name: "signup",
                ts: new Date().toISOString(),
            })),
        },
    });
}

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ accountId, projectId, writeKey } = await provisionProject(ACCOUNT, "limits", "web"));
});

beforeEach(async () => {
    await prisma.event.deleteMany({ where: { projectId } });
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await app.close();
    await prisma.$disconnect();
});

describe("the rate limit", () => {
    it("accepts a burst, then answers 429 with Retry-After", async () => {
        expect((await batch(app, 3)).statusCode).toBe(202);
        const refused = await batch(app, 1);
        expect(refused.statusCode).toBe(429);
        expect(refused.headers["retry-after"]).toBe("1");
    });

    // The uninstall link is a plain GET anyone can repeat: it takes from the
    // same rate as a batch, so a loop cannot write events without end.
    it("counts uninstall pings against the project's rate", async () => {
        const limited = buildApp({
            sendMail: async () => "sent",
            collectLimiter: createRateLimiter({ perSecond: 1, burst: 3 }),
        });
        try {
            for (let i = 0; i < 5; i += 1) {
                const response = await limited.inject({
                    method: "GET",
                    url: `/v1/uninstall?k=${writeKey}&u=loop-${i}`,
                });
                expect(response.statusCode).toBe(204);
            }
            expect(await prisma.event.count({ where: { projectId, name: "uninstall" } })).toBe(3);
        } finally {
            await limited.close();
        }
    });

    // The project's rate is shared by every visitor of the site, so one sender
    // that spends it would turn the real visitors away. Each address has a
    // share of its own, held in memory only, and is refused first.
    it("refuses one sender past its share without spending the others'", async () => {
        const shared = buildApp({
            sendMail: async () => "sent",
            collectLimiter: createRateLimiter({ perSecond: 1, burst: 100 }),
            senderLimiter: createRateLimiter({ perSecond: 1, burst: 3 }),
        });
        const from = (remoteAddress: string, events: number) =>
            shared.inject({ ...batchRequest(events), remoteAddress });
        try {
            expect((await from("203.0.113.7", 3)).statusCode).toBe(202);
            expect((await from("203.0.113.7", 1)).statusCode).toBe(429);
            expect((await from("198.51.100.4", 1)).statusCode).toBe(202);
        } finally {
            await shared.close();
        }
    });
});

function batchRequest(events: number) {
    return {
        method: "POST" as const,
        url: "/v1/collect",
        headers: { "content-type": "application/json" },
        payload: {
            writeKey,
            client: "web",
            clientVersion: "0.6.1",
            anonymousId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            events: Array.from({ length: events }, () => ({
                name: "signup",
                ts: new Date().toISOString(),
            })),
        },
    };
}

describe("a paused account", () => {
    it("is answered 202, filtered as paused, with nothing stored", async () => {
        await prisma.account.update({
            where: { id: accountId },
            data: { pausedFor: monthStart(new Date()) },
        });
        const paused = buildApp({ sendMail: async () => "sent" });
        try {
            const response = await batch(paused, 1);
            expect(response.statusCode).toBe(202);
            expect(response.json()).toEqual({
                accepted: 0,
                rejectedNames: [],
                invalidEvents: [],
                filtered: "paused",
            });
            expect(await prisma.event.count({ where: { projectId } })).toBe(0);

            const uninstall = await paused.inject({
                method: "GET",
                url: `/v1/uninstall?k=${writeKey}&u=someone`,
            });
            expect(uninstall.statusCode).toBe(204);
            expect(await prisma.event.count({ where: { projectId } })).toBe(0);
        } finally {
            await prisma.account.update({ where: { id: accountId }, data: { pausedFor: null } });
            await paused.close();
        }
    });
});
