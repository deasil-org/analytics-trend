import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";

// The App kind: any client may send to any project, an App
// project accepts requests from anywhere, and a native app declares the system
// and device type its User-Agent does not name.

const ACCOUNT = "vitest-app-client";
const ANON = "a0a0a0a0-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const CHROME =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36";
const CFNETWORK = "FieldNotes/2.4.0 CFNetwork/1494.0.7 Darwin/23.4.0";

let app: { id: string; writeKey: string };
let site: { id: string; writeKey: string };
const server = buildApp({ sendMail: async () => "sent" as const });

beforeAll(async () => {
    const made = await provisionProject(ACCOUNT, "app-client-app", "app");
    app = { id: made.projectId, writeKey: made.writeKey };
    const web = await provisionProject(ACCOUNT, "app-client-site", "web");
    site = { id: web.projectId, writeKey: web.writeKey };
});

beforeEach(async () => {
    for (const projectId of [app.id, site.id]) {
        await prisma.event.deleteMany({ where: { projectId } });
        await prisma.userDay.deleteMany({ where: { projectId } });
    }
    await prisma.project.update({ where: { id: app.id }, data: { allowedOrigins: [] } });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await server.close();
    await prisma.$disconnect();
});

function send(
    writeKey: string,
    headers: Record<string, string> = {},
    extra: Record<string, unknown> = {},
    events: { name: string; ts?: string }[] = [{ name: "app_opened" }],
) {
    return server.inject({
        method: "POST",
        url: "/v1/collect",
        headers: { "content-type": "application/json", ...headers },
        payload: {
            writeKey,
            client: "app",
            clientVersion: "example-1.0.0",
            appVersion: "2.4.0",
            anonymousId: ANON,
            events: events.map((event) => ({ ts: new Date().toISOString(), ...event })),
            ...extra,
        },
    });
}

describe("POST /v1/collect from an app", () => {
    it("accepts an app with no Origin, and stores the client as app", async () => {
        const response = await send(app.writeKey);
        expect(response.statusCode).toBe(202);
        expect(response.json()).toMatchObject({ accepted: 1 });
        expect((await prisma.event.findFirstOrThrow({ where: { projectId: app.id } })).client).toBe(
            "app",
        );
    });

    it("accepts a Tauri webview's own origin", async () => {
        expect((await send(app.writeKey, { origin: "tauri://localhost" })).json()).toMatchObject({
            accepted: 1,
        });
    });

    // Any client may send to any project kind, and is stored as sent.
    it("accepts the app client on a website project, and stores it as sent", async () => {
        expect((await send(site.writeKey)).json()).toMatchObject({ accepted: 1 });
        expect(
            (await prisma.event.findFirstOrThrow({ where: { projectId: site.id } })).client,
        ).toBe("app");
    });

    // An App project has no origins list; one written to the database anyway
    // must not start filtering its traffic.
    it("ignores an origins list on an App project", async () => {
        await prisma.project.update({
            where: { id: app.id },
            data: { allowedOrigins: ["example.com"] },
        });
        const response = await send(app.writeKey, { origin: "https://elsewhere.example" });
        expect(response.json()).toMatchObject({ accepted: 1 });
    });
});

describe("an app's declared system and device type", () => {
    it("are recorded when the User-Agent names none, with no browser", async () => {
        await send(app.writeKey, { "user-agent": CFNETWORK }, { os: "iOS", deviceType: "mobile" });
        const row = await prisma.userDay.findFirstOrThrow({ where: { projectId: app.id } });
        expect(row).toMatchObject({ browser: null, os: "iOS", device: "mobile" });
    });

    it("give way to a browser's User-Agent", async () => {
        await send(app.writeKey, { "user-agent": CHROME }, { os: "iOS", deviceType: "mobile" });
        const row = await prisma.userDay.findFirstOrThrow({ where: { projectId: app.id } });
        expect(row).toMatchObject({ browser: "Chrome", os: "Windows", device: "desktop" });
    });

    it("record nothing when off the list", async () => {
        const response = await send(
            app.writeKey,
            { "user-agent": CFNETWORK },
            { os: "BeOS 5", deviceType: "phone" },
        );
        expect(response.json()).toMatchObject({ accepted: 1 });
        const row = await prisma.userDay.findFirstOrThrow({ where: { projectId: app.id } });
        expect(row).toMatchObject({ browser: null, os: null, device: null });
    });

    it("record the system alone when no device type is declared", async () => {
        await send(app.writeKey, {}, { os: "Windows" });
        const row = await prisma.userDay.findFirstOrThrow({ where: { projectId: app.id } });
        expect(row).toMatchObject({ browser: null, os: "Windows", device: null });
    });

    it("are not used without a system: a device type alone records nothing", async () => {
        await send(app.writeKey, {}, { deviceType: "desktop" });
        const row = await prisma.userDay.findFirstOrThrow({ where: { projectId: app.id } });
        expect(row).toMatchObject({ browser: null, os: null, device: null });
    });
});

// An uninstall is the user leaving: it never makes them active, and never
// makes them an install, whichever endpoint it arrives on.
describe("an uninstall event sent by an app", () => {
    it("is stored and counted, but makes no active day and no install", async () => {
        const response = await send(app.writeKey, {}, { os: "Windows", deviceType: "desktop" }, [
            { name: "uninstall" },
        ]);
        expect(response.json()).toMatchObject({ accepted: 1 });
        expect(await prisma.event.count({ where: { projectId: app.id, name: "uninstall" } })).toBe(
            1,
        );
        expect(await prisma.userDay.count({ where: { projectId: app.id } })).toBe(0);
    });

    it("leaves the rest of its batch counting as usual", async () => {
        const response = await send(app.writeKey, {}, {}, [
            { name: "app_opened" },
            { name: "uninstall" },
        ]);
        expect(response.json()).toMatchObject({ accepted: 2 });
        expect(await prisma.event.count({ where: { projectId: app.id } })).toBe(2);
        expect(await prisma.userDay.count({ where: { projectId: app.id } })).toBe(1);
    });
});

// An app's screen views reach the collector with $screen,
// a reserved property from event-schema 0.7.0.
describe("a screen view sent by an app", () => {
    it("is accepted and stored with its screen", async () => {
        const response = await send(app.writeKey, {}, {}, [{ name: "screen_view" }]);
        expect(response.statusCode).toBe(202);
        const withScreen = await server.inject({
            method: "POST",
            url: "/v1/collect",
            headers: { "content-type": "application/json" },
            payload: {
                writeKey: app.writeKey,
                client: "app",
                clientVersion: "example-1.0.0",
                anonymousId: ANON,
                events: [
                    {
                        name: "screen_view",
                        ts: new Date().toISOString(),
                        props: { $screen: "Note editor" },
                    },
                ],
            },
        });
        expect(withScreen.json()).toMatchObject({ accepted: 1, invalidEvents: [] });
        const stored = await prisma.event.findFirstOrThrow({
            where: {
                projectId: app.id,
                name: "screen_view",
                props: { path: ["$screen"], equals: "Note editor" },
            },
        });
        expect(stored.props).toEqual({ $screen: "Note editor" });
    });
});

// A website's form submissions reach the collector with
// $form, a reserved property from event-schema 0.8.0 (web SDK 0.7.0).
describe("a form submission sent by a website", () => {
    it("is accepted and stored with its form", async () => {
        const response = await server.inject({
            method: "POST",
            url: "/v1/collect",
            headers: { "content-type": "application/json", "user-agent": CHROME },
            payload: {
                writeKey: site.writeKey,
                client: "web",
                clientVersion: "0.7.0",
                anonymousId: ANON,
                events: [
                    {
                        name: "form_submit",
                        ts: new Date().toISOString(),
                        props: { $form: "newsletter", $path: "/" },
                    },
                ],
            },
        });
        expect(response.json()).toMatchObject({ accepted: 1, invalidEvents: [] });
        const stored = await prisma.event.findFirstOrThrow({
            where: { projectId: site.id, name: "form_submit" },
        });
        expect(stored.props).toMatchObject({ $form: "newsletter" });
    });
});
