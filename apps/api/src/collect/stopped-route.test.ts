import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { loadStopped } from "../billing/stopped.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

// From day 30 of an unpaid account's lifecycle the collector refuses its
// events with an error and stores nothing. The stopped and
// paused lists are injected; the loader is tested against the database.

const ACCOUNT = "vitest-stopped-route";
let projectId = "";
let writeKey = "";
let accountId = "";
let stopped = true;
let paused = false;
const app = buildApp({
    sendMail: async () => "sent",
    stoppedProjects: { has: async (id) => stopped && id === projectId },
    pausedProjects: { has: async (id) => paused && id === projectId },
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

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    ({ accountId, projectId, writeKey } = await provisionProject(ACCOUNT, "stopped", "web"));
});

beforeEach(async () => {
    stopped = true;
    paused = false;
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.account.update({ where: { id: accountId }, data: { refusedAt: null } });
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    await app.close();
    await prisma.$disconnect();
});

describe("a stopped account", () => {
    it("is refused with 402, stores nothing, and is noted", async () => {
        const response = await batch();
        expect(response.statusCode).toBe(402);
        expect(response.json()).toEqual({
            error: "This account has no plan. Choose one at https://analyticstrend.com/account/billing",
        });
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
        expect(
            (await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).refusedAt,
        ).not.toBeNull();
    });

    it("is noted at most once a minute", async () => {
        await batch();
        const first = (await prisma.account.findUniqueOrThrow({ where: { id: accountId } }))
            .refusedAt;
        await batch();
        expect(
            (await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).refusedAt,
        ).toEqual(first);
    });

    it("gets the 402 even when it is also past its usage pause", async () => {
        paused = true;
        expect((await batch()).statusCode).toBe(402);
    });

    it("collects again once it is no longer stopped", async () => {
        stopped = false;
        const response = await batch();
        expect(response.statusCode).toBe(202);
        expect(response.json()).toMatchObject({ accepted: 1 });
    });
});

describe("loadStopped", () => {
    it("lists the projects of accounts 30 days past their trial, and no others", async () => {
        const opened = new Date("2026-11-01T00:00:00Z");
        const now = new Date("2027-03-10T00:00:00Z");
        const lapsed = await prisma.account.create({
            data: { name: `${ACCOUNT}-lapsed`, trialEndsAt: new Date("2027-02-01T00:00:00Z") },
        });
        const lapsedProject = await prisma.project.create({
            data: {
                name: "p",
                kind: "web",
                writeKey: `wk_${ACCOUNT}_lapsed`,
                accountId: lapsed.id,
            },
        });
        const trial = await prisma.account.create({
            data: { name: `${ACCOUNT}-trial`, trialEndsAt: new Date("2027-04-01T00:00:00Z") },
        });
        const trialProject = await prisma.project.create({
            data: { name: "p", kind: "web", writeKey: `wk_${ACCOUNT}_trial`, accountId: trial.id },
        });

        const ids = await loadStopped(now, opened);
        expect(ids).toContain(lapsedProject.id);
        expect(ids).not.toContain(trialProject.id);
        expect(await loadStopped(now, null)).toEqual([]);
    });
});
