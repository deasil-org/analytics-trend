import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { testPlugin } from "../plugins/test-plugin.ts";
import { ingestBatch } from "./ingest.ts";

const ACCOUNT = "vitest-uninstall";
let writeKey: string;
let projectId: string;

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

beforeAll(async () => {
    ({ writeKey, projectId } = await provisionProject(ACCOUNT, "uninstall-project", "extension"));
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

describe("GET /v1/uninstall", () => {
    it("records an uninstall event and returns 204", async () => {
        const response = await buildTestApp().inject({
            method: "GET",
            url: `/v1/uninstall?k=${writeKey}&u=99998888-7777-6666-5555-444433332222`,
        });

        expect(response.statusCode).toBe(204);
        const stored = await prisma.event.count({ where: { projectId, name: "uninstall" } });
        expect(stored).toBe(1);
    });

    // An uninstall is the user leaving. Routing it through ingestBatch wrote a
    // UserDay row, which counted the user toward daily actives and — with no
    // earlier row for that user — set firstSeen, the definition of an install.
    // A brand new anonymous id is used here precisely so that, without the fix,
    // the row created would be the firstSeen one.
    it("does not count the uninstalling user toward daily actives", async () => {
        const anonymousId = "11112222-3333-4444-5555-666677778888";

        const response = await buildTestApp().inject({
            method: "GET",
            url: `/v1/uninstall?k=${writeKey}&u=${anonymousId}`,
        });

        expect(response.statusCode).toBe(204);
        expect(
            await prisma.event.count({ where: { projectId, anonymousId, name: "uninstall" } }),
        ).toBe(1);
        expect(await prisma.userDay.count({ where: { projectId, anonymousId } })).toBe(0);
    });

    // The other half: an uninstall must not promote an existing user either. It
    // neither creates a day nor touches the firstSeen flag already placed.
    it("leaves an existing user's activity rows exactly as they were", async () => {
        const anonymousId = "22223333-4444-5555-6666-777788889999";
        await ingestBatch(projectId, {
            writeKey,
            client: "extension",
            clientVersion: "0.1.0",
            anonymousId,
            events: [{ name: "popup_opened", ts: "2026-09-08T10:00:00.000Z" }],
        });

        const before = await prisma.userDay.findMany({
            where: { projectId, anonymousId },
            orderBy: { day: "asc" },
        });

        await buildTestApp().inject({
            method: "GET",
            url: `/v1/uninstall?k=${writeKey}&u=${anonymousId}`,
        });

        const after = await prisma.userDay.findMany({
            where: { projectId, anonymousId },
            orderBy: { day: "asc" },
        });
        expect(after).toEqual(before);
        expect(before).toHaveLength(1);
    });

    it("returns 204 for an unknown key without recording anything", async () => {
        const before = await prisma.event.count({ where: { projectId, name: "uninstall" } });
        const response = await buildTestApp().inject({
            method: "GET",
            url: "/v1/uninstall?k=wk_nope&u=99998888-7777-6666-5555-444433332222",
        });

        expect(response.statusCode).toBe(204);
        const after = await prisma.event.count({ where: { projectId, name: "uninstall" } });
        expect(after).toBe(before);
    });

    it("ignores an over-long anonymous id rather than writing it to a key column", async () => {
        const before = await prisma.event.count({ where: { projectId, name: "uninstall" } });

        const response = await buildTestApp().inject({
            method: "GET",
            url: `/v1/uninstall?k=${writeKey}&u=${"x".repeat(200)}`,
        });

        expect(response.statusCode).toBe(204);
        expect(await prisma.event.count({ where: { projectId, name: "uninstall" } })).toBe(before);
    });

    it("answers 204 rather than 500 when a query parameter is repeated", async () => {
        const response = await buildTestApp().inject({
            method: "GET",
            url: `/v1/uninstall?k=${writeKey}&k=other&u=99998888-7777-6666-5555-444433332222`,
        });

        expect(response.statusCode).toBe(204);
    });

    it("answers 204 when the parameters are missing entirely", async () => {
        const response = await buildTestApp().inject({ method: "GET", url: "/v1/uninstall" });

        expect(response.statusCode).toBe(204);
    });
});

// A project may name a page to open after the uninstall: the person lands there,
// with nothing of theirs in the address.
describe("GET /v1/uninstall with an uninstall page", () => {
    const PAGE =
        "https://deasil.space/extensions/audio-mixer?utm_source=deasil-audio-mixer&utm_medium=extension&utm_campaign=uninstall#feedback";
    const ANON = "77776666-5555-4444-3333-222211110000";
    let pageKey: string;
    let pageProjectId: string;

    beforeAll(async () => {
        ({ writeKey: pageKey, projectId: pageProjectId } = await provisionProject(
            ACCOUNT,
            "uninstall-page-project",
            "extension",
        ));
        await prisma.project.update({
            where: { id: pageProjectId },
            data: { uninstallPage: PAGE },
        });
    });

    it("counts the uninstall, then sends the browser to the page exactly as saved", async () => {
        const response = await buildTestApp().inject({
            method: "GET",
            url: `/v1/uninstall?k=${pageKey}&u=${ANON}&l=0`,
        });

        expect(response.statusCode).toBe(302);
        expect(response.headers.location).toBe(PAGE);
        expect(response.headers["referrer-policy"]).toBe("no-referrer");
        expect(response.headers["cache-control"]).toBe("no-store");
        expect(
            await prisma.event.count({ where: { projectId: pageProjectId, name: "uninstall" } }),
        ).toBe(1);
    });

    it("never carries the write key or the anonymous id along", async () => {
        const response = await buildTestApp().inject({
            method: "GET",
            url: `/v1/uninstall?k=${pageKey}&u=${ANON}`,
        });

        const location = String(response.headers.location);
        expect(location).not.toContain(pageKey);
        expect(location).not.toContain(ANON);
    });

    it("still sends the browser to the page when the uninstall is not stored", async () => {
        const app = buildApp({
            plugins: [
                testPlugin(
                    {},
                    { collection: async () => ({ status: 402, body: { error: "refused" } }) },
                ),
            ],
        });
        apps.push(app);
        const before = await prisma.event.count({ where: { projectId: pageProjectId } });

        const response = await app.inject({
            method: "GET",
            url: `/v1/uninstall?k=${pageKey}&u=${ANON}`,
        });

        expect(response.statusCode).toBe(302);
        expect(response.headers.location).toBe(PAGE);
        expect(await prisma.event.count({ where: { projectId: pageProjectId } })).toBe(before);
    });
});
