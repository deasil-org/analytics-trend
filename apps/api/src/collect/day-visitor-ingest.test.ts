import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

// The collector follows the project's Storage setting: a website visitor is
// counted by the day's hash unless the project has storage on and the batch
// carries its own ID.

const ACCOUNT = "vitest-day-visitor-ingest";
const STORED = "11111111-2222-3333-4444-555555555555";
const FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";
const DAY_ID = /^d_[A-Za-z0-9_-]{22}$/;

let off: { projectId: string; writeKey: string };
let on: { projectId: string; writeKey: string };
const app = buildApp({ sendMail: async () => "sent" as const });

beforeAll(async () => {
    off = await provisionProject(ACCOUNT, "storage-off", "web");
    on = await provisionProject(ACCOUNT, "storage-on", "web");
    await prisma.project.update({ where: { id: on.projectId }, data: { storage: true } });
});

beforeEach(async () => {
    const ids = [off.projectId, on.projectId];
    await prisma.event.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.userDay.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.project.updateMany({
        where: { id: { in: ids } },
        data: { storedIdSeenAt: null, missingIdSeenAt: null },
    });
});

afterAll(async () => {
    await prisma.userDay.deleteMany({
        where: { projectId: { in: [off.projectId, on.projectId] } },
    });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await app.close();
    await prisma.$disconnect();
});

let sequence = 0;

function collect(
    writeKey: string,
    body: { client?: string; anonymousId?: string } = {},
    from: { ip?: string; userAgent?: string } = {},
) {
    const { client = "web", ...rest } = body;
    return app.inject({
        method: "POST",
        url: "/v1/collect",
        remoteAddress: from.ip ?? "198.51.100.20",
        headers: { "content-type": "application/json", "user-agent": from.userAgent ?? FIREFOX },
        payload: {
            writeKey,
            client,
            clientVersion: client === "app" ? "example-1.0.0" : "0.10.0",
            ...rest,
            events: [
                {
                    id: `day-visitor-${++sequence}`,
                    name: "page_view",
                    ts: new Date().toISOString(),
                    props: { $path: "/" },
                },
            ],
        },
    });
}

async function visitorDays(projectId: string) {
    return prisma.userDay.findMany({ where: { projectId } });
}

describe("the collector and the Storage setting", () => {
    it("a web batch without an ID is counted by the day hash", async () => {
        const response = await collect(off.writeKey);
        expect(response.statusCode).toBe(202);

        const events = await prisma.event.findMany({ where: { projectId: off.projectId } });
        expect(events).toHaveLength(1);
        expect(events[0]!.anonymousId).toMatch(DAY_ID);

        const days = await visitorDays(off.projectId);
        expect(days).toHaveLength(1);
        expect(days[0]!.anonymousId).toBe(events[0]!.anonymousId);
        expect(days[0]!.dayOnly).toBe(true);
        expect(days[0]!.firstSeen).toBe(false);
    });

    it("the same address and browser twice in a day is one visitor", async () => {
        await collect(off.writeKey);
        await collect(off.writeKey);
        await collect(off.writeKey, {}, { ip: "198.51.100.21" });
        await collect(
            off.writeKey,
            {},
            { userAgent: "Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36" },
        );

        const days = await visitorDays(off.projectId);
        expect(days).toHaveLength(3);
    });

    it("a stored ID sent to a project with storage off is replaced, and noted", async () => {
        await collect(off.writeKey, { anonymousId: STORED });

        const events = await prisma.event.findMany({ where: { projectId: off.projectId } });
        expect(events[0]!.anonymousId).toMatch(DAY_ID);
        expect(
            await prisma.userDay.count({
                where: { projectId: off.projectId, anonymousId: STORED },
            }),
        ).toBe(0);

        const project = await prisma.project.findUniqueOrThrow({ where: { id: off.projectId } });
        expect(project.storedIdSeenAt).not.toBeNull();
        expect(project.missingIdSeenAt).toBeNull();
    });

    it("a project with storage on keeps the batch's own ID", async () => {
        await collect(on.writeKey, { anonymousId: STORED });

        const days = await visitorDays(on.projectId);
        expect(days).toHaveLength(1);
        expect(days[0]!.anonymousId).toBe(STORED);
        expect(days[0]!.dayOnly).toBe(false);
        expect(days[0]!.firstSeen).toBe(true);

        // Noted whatever the setting: the install check compares it with it.
        const project = await prisma.project.findUniqueOrThrow({ where: { id: on.projectId } });
        expect(project.storedIdSeenAt).not.toBeNull();
        expect(project.missingIdSeenAt).toBeNull();
    });

    it("storage on but no ID is counted by the day hash, and noted", async () => {
        await collect(on.writeKey);

        const days = await visitorDays(on.projectId);
        expect(days[0]!.anonymousId).toMatch(DAY_ID);
        expect(days[0]!.dayOnly).toBe(true);

        const project = await prisma.project.findUniqueOrThrow({ where: { id: on.projectId } });
        expect(project.missingIdSeenAt).not.toBeNull();
    });

    it("an app batch keeps its own ID", async () => {
        await collect(off.writeKey, { client: "app", anonymousId: STORED });

        const days = await visitorDays(off.projectId);
        expect(days).toHaveLength(1);
        expect(days[0]!.anonymousId).toBe(STORED);
        expect(days[0]!.dayOnly).toBe(false);
    });
});
