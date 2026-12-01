import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

const ACCOUNT = "vitest-dedupe";
const ANON = "dddddddd-bbbb-cccc-dddd-eeeeeeeeeeee";

let projectId: string;
let writeKey: string;
const app = buildApp({ sendMail: async () => "sent" as const });

beforeAll(async () => {
    ({ projectId, writeKey } = await provisionProject(ACCOUNT, "dedupe-project", "web"));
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

function collect(events: Record<string, unknown>[]) {
    return app.inject({
        method: "POST",
        url: "/v1/collect",
        headers: { "content-type": "application/json" },
        payload: { writeKey, client: "web", clientVersion: "0.1.2", anonymousId: ANON, events },
    });
}

function stored() {
    return prisma.event.count({ where: { projectId } });
}

describe("duplicate deliveries", () => {
    const ts = () => new Date().toISOString();

    it("stores a resent batch once", async () => {
        // What a page does when it unloads before the collector answers: the
        // queue survives and the same batch arrives again, sometimes twice more.
        const batch = [
            { id: "evt-1", name: "page_view", ts: ts() },
            { id: "evt-2", name: "affiliate_click", ts: ts() },
        ];

        for (let i = 0; i < 3; i += 1) {
            expect((await collect(batch)).statusCode).toBe(202);
        }

        expect(await stored()).toBe(2);
    });

    it("stores the new events of a batch that overlaps an earlier one", async () => {
        await collect([{ id: "evt-1", name: "page_view", ts: ts() }]);
        await collect([
            { id: "evt-1", name: "page_view", ts: ts() },
            { id: "evt-3", name: "page_view", ts: ts() },
        ]);

        expect(await stored()).toBe(2);
    });

    it("keeps every event that carries no id, as SDKs before 0.1.2 send them", async () => {
        // Without an id there is nothing to recognise a repeat by, and dropping
        // look-alike events would lose real ones: two page views in the same
        // millisecond are two page views.
        const event = { name: "page_view", ts: ts() };

        await collect([event, event]);

        expect(await stored()).toBe(2);
    });
});
