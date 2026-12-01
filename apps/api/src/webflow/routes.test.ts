import { Writable } from "node:stream";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { FAKE_TOKEN, fakeWebflow } from "./fake.test-helpers.ts";

// The Webflow app's routes: no AnalyticsTrend
// sign-in, a pasted key, and a token held only until the script is added or
// removed, or for an hour (privacy promise 1.17).

const ACCOUNT = "vitest-webflow-routes";
const KEY = "wk_0123456789abcdef0123456789abcdef";
const APP_KEY = "wk_fedcba9876543210fedcba9876543210";
const env = { id: process.env.WEBFLOW_CLIENT_ID, secret: process.env.WEBFLOW_CLIENT_SECRET };
const apps: ReturnType<typeof buildApp>[] = [];
const logged: string[] = [];

async function clean() {
    await prisma.webflowConnection.deleteMany({});
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeAll(() => {
    process.env.WEBFLOW_CLIENT_ID = "client-1";
    process.env.WEBFLOW_CLIENT_SECRET = "secret-1";
});
beforeEach(async () => {
    await clean();
    logged.length = 0;
});
afterAll(async () => {
    if (env.id === undefined) delete process.env.WEBFLOW_CLIENT_ID;
    else process.env.WEBFLOW_CLIENT_ID = env.id;
    if (env.secret === undefined) delete process.env.WEBFLOW_CLIENT_SECRET;
    else process.env.WEBFLOW_CLIENT_SECRET = env.secret;
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function setUp(webflowOptions: Parameters<typeof fakeWebflow>[0] = {}) {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    await prisma.project.create({
        data: { name: "Bakery", kind: "web", writeKey: KEY, accountId: account.id },
    });
    await prisma.project.create({
        data: { name: "Bakery app", kind: "app", writeKey: APP_KEY, accountId: account.id },
    });
    const webflow = fakeWebflow(webflowOptions);
    const logStream = new Writable({
        write(chunk, _encoding, done) {
            logged.push(String(chunk));
            done();
        },
    });
    const app = buildApp({ webflow: { fetch: webflow.fetch }, logStream });
    apps.push(app);
    const bodies: string[] = [];
    const call = async (
        cookie: string | undefined,
        method: "GET" | "POST",
        url: string,
        payload?: object,
    ) => {
        const response = await app.inject({
            method,
            url,
            headers: {
                ...(cookie ? { cookie } : {}),
                ...(payload ? { "content-type": "application/json" } : {}),
            },
            ...(payload ? { payload } : {}),
        });
        bodies.push(response.body, JSON.stringify(response.headers));
        return response;
    };
    /** Webflow's code handed in: the session cookie that now holds the connection. */
    const connect = async () => {
        const response = await call(undefined, "POST", "/api/webflow/callback", { code: "code-1" });
        expect(response.statusCode).toBe(200);
        return response.headers["set-cookie"] as string;
    };
    return { app, webflow, call, connect, bodies };
}

describe("the Webflow routes", () => {
    it("connects, adds the script, then holds no token", async () => {
        const { webflow, call, connect } = await setUp();
        const cookie = await connect();
        expect(await prisma.webflowConnection.count()).toBe(1);

        const connection = await call(cookie, "GET", "/api/webflow/connection");
        expect(connection.json()).toEqual({
            site: { name: "Acme Bakery" },
            installedKey: null,
            linkEvents: false,
        });

        const installed = await call(cookie, "POST", "/api/webflow/connection/install", {
            writeKey: KEY,
        });
        expect(installed.statusCode).toBe(200);
        expect(webflow.state.applied).toEqual([
            expect.objectContaining({
                id: "analyticstrend",
                location: "header",
                attributes: expect.objectContaining({ "data-write-key": KEY }),
            }),
        ]);
        expect(await prisma.webflowConnection.count()).toBe(0);
        expect(webflow.state.revoked).toEqual([FAKE_TOKEN]);

        // The session no longer points anywhere.
        const after = await call(
            installed.headers["set-cookie"] as string,
            "GET",
            "/api/webflow/connection",
        );
        expect(after.statusCode).toBe(404);
        expect(after.json()).toMatchObject({ code: "webflowExpired" });
    });

    it("trims the key and refuses one that is not a website's", async () => {
        const { webflow, call, connect } = await setUp();
        const cookie = await connect();
        const install = (writeKey: string) =>
            call(cookie, "POST", "/api/webflow/connection/install", { writeKey });

        const malformed = await install("pk_123");
        expect([malformed.statusCode, malformed.json().code]).toEqual([400, "webflowBadKey"]);
        const app = await install(APP_KEY);
        expect([app.statusCode, app.json().code]).toEqual([400, "webflowNotWebsite"]);
        const unknown = await install("wk_00000000000000000000000000000000");
        expect([unknown.statusCode, unknown.json().code]).toEqual([404, "webflowNoProject"]);
        expect(malformed.json().error).toMatch(/wk_/);
        expect(webflow.state.puts).toHaveLength(0);
        expect(await prisma.webflowConnection.count()).toBe(1);

        const trimmed = await install(`  ${KEY}\n `);
        expect(trimmed.statusCode).toBe(200);
        expect(webflow.state.applied[0]?.attributes?.["data-write-key"]).toBe(KEY);
    });

    it("answers refusals in the reader's language", async () => {
        const { app, connect } = await setUp();
        const cookie = await connect();
        const response = await app.inject({
            method: "POST",
            url: "/api/webflow/connection/install",
            headers: { cookie, "content-type": "application/json", "accept-language": "fr" },
            payload: { writeKey: "pk_123" },
        });
        expect(response.json().error).toMatch(/clé d’écriture/);
    });

    it("a connection older than an hour is gone", async () => {
        const { call, connect } = await setUp();
        const cookie = await connect();
        await prisma.webflowConnection.updateMany({
            data: { createdAt: new Date(Date.now() - 61 * 60_000) },
        });

        const response = await call(cookie, "GET", "/api/webflow/connection");
        expect([response.statusCode, response.json().code]).toEqual([404, "webflowExpired"]);
        const install = await call(cookie, "POST", "/api/webflow/connection/install", {
            writeKey: KEY,
        });
        expect([install.statusCode, install.json().code]).toEqual([404, "webflowExpired"]);
        expect(await prisma.webflowConnection.count()).toBe(0);
    });

    it("drops connections older than an hour when another arrives", async () => {
        const { connect } = await setUp();
        await connect();
        await prisma.webflowConnection.updateMany({
            data: { createdAt: new Date(Date.now() - 61 * 60_000) },
        });
        await connect();
        expect(await prisma.webflowConnection.count()).toBe(1);
    });

    it("keeps the connection when Webflow fails, so the person can retry", async () => {
        const { webflow, call, connect } = await setUp({ failPut: 500 });
        const cookie = await connect();
        const response = await call(cookie, "POST", "/api/webflow/connection/install", {
            writeKey: KEY,
        });
        expect([response.statusCode, response.json().code]).toEqual([502, "webflowFailed"]);
        expect(await prisma.webflowConnection.count()).toBe(1);
        expect(webflow.state.revoked).toEqual([]);
    });

    it("adds the script to a site with no code of any app yet", async () => {
        const { webflow, call, connect } = await setUp({
            noCustomCode: true,
            noRegisteredScripts: true,
        });
        const cookie = await connect();
        const response = await call(cookie, "POST", "/api/webflow/connection/install", {
            writeKey: KEY,
        });
        expect(response.statusCode).toBe(200);
        expect(
            webflow.state.applied.map((script) => script.attributes?.["data-write-key"]),
        ).toEqual([KEY]);
    });

    it("offers to add the script on a site with no custom code yet", async () => {
        const { call, connect } = await setUp({ noCustomCode: true });
        const cookie = await connect();
        const response = await call(cookie, "GET", "/api/webflow/connection");
        expect([response.statusCode, response.json()]).toEqual([
            200,
            { site: { name: "Acme Bakery" }, installedKey: null, linkEvents: false },
        ]);
    });

    it("shows the key already installed, for Change and Remove", async () => {
        const { call, connect } = await setUp({
            applied: [
                {
                    id: "analyticstrend",
                    location: "header",
                    version: "0.7.0",
                    attributes: { "data-write-key": KEY },
                },
            ],
        });
        const cookie = await connect();
        expect((await call(cookie, "GET", "/api/webflow/connection")).json()).toEqual({
            site: { name: "Acme Bakery" },
            installedKey: KEY,
            linkEvents: false,
        });
    });

    // Only a literal true turns them on, as the setup form sends it.
    it("adds link clicks and downloads when asked, and shows them on for Change", async () => {
        const { webflow, call, connect } = await setUp();
        const cookie = await connect();
        await call(cookie, "POST", "/api/webflow/connection/install", {
            writeKey: KEY,
            linkEvents: "yes",
        });
        expect(webflow.state.applied[0]?.attributes).toEqual({ "data-write-key": KEY });

        const again = await connect();
        await call(again, "POST", "/api/webflow/connection/install", {
            writeKey: KEY,
            linkEvents: true,
        });
        expect(webflow.state.applied[0]?.attributes).toEqual({
            "data-write-key": KEY,
            "data-outbound-links": "true",
            "data-file-downloads": "true",
        });

        const change = await connect();
        expect((await call(change, "GET", "/api/webflow/connection")).json()).toEqual({
            site: { name: "Acme Bakery" },
            installedKey: KEY,
            linkEvents: true,
        });
    });

    it("remove takes our script off and forgets the token", async () => {
        const other = { id: "cms_slider", location: "footer" as const, version: "1.0.0" };
        const { webflow, call, connect } = await setUp({
            applied: [
                other,
                {
                    id: "analyticstrend",
                    location: "header",
                    version: "0.7.0",
                    attributes: { "data-write-key": KEY },
                },
            ],
        });
        const cookie = await connect();
        const response = await call(cookie, "POST", "/api/webflow/connection/remove");
        expect(response.statusCode).toBe(200);
        expect(webflow.state.applied).toEqual([other]);
        expect(await prisma.webflowConnection.count()).toBe(0);
        expect(webflow.state.revoked).toEqual([FAKE_TOKEN]);
    });

    it("refuses Webflow's refusal, and a consent for several sites, holding nothing", async () => {
        const denied = await setUp();
        const refused = await denied.call(undefined, "POST", "/api/webflow/callback", {
            error: "access_denied",
        });
        expect([refused.statusCode, refused.json().code]).toEqual([400, "webflowRefused"]);
        expect(await prisma.webflowConnection.count()).toBe(0);

        await clean();
        const several = await setUp({ siteIds: ["a", "b"] });
        const response = await several.call(undefined, "POST", "/api/webflow/callback", {
            code: "code-1",
        });
        expect([response.statusCode, response.json().code]).toEqual([400, "webflowOneSite"]);
        expect(await prisma.webflowConnection.count()).toBe(0);
        expect(several.webflow.state.revoked).toEqual([FAKE_TOKEN]);
    });

    // When Webflow fails, the log says what it answered, so the cause can be
    // found; never the token, the site or the address.
    it("logs what Webflow answered when it fails, and nothing more", async () => {
        const several = await setUp({ siteIds: ["a", "b"] });
        await several.call(undefined, "POST", "/api/webflow/callback", { code: "code-1" });
        await clean();
        const failing = await setUp({ failPut: 500 });
        const cookie = await failing.connect();
        await failing.call(cookie, "POST", "/api/webflow/connection/install", { writeKey: KEY });
        const lines = logged.filter((line) => line.includes('"webflow"'));
        expect(lines.map((line) => JSON.parse(line).webflow)).toEqual([
            "webflow sites (introspect 2, listed 2)",
            'webflow other 500 (PUT /sites/:site/custom_code answered validation_error: Validation Error [{"param":"scripts","description":"site :id refuses it"}])',
        ]);
        for (const line of lines) {
            expect(line).not.toContain(FAKE_TOKEN);
            expect(line).not.toContain('"a"');
        }
    });

    it("no response or log line carries the token", async () => {
        const { call, connect, bodies } = await setUp();
        const cookie = await connect();
        await call(cookie, "GET", "/api/webflow/connection");
        await call(cookie, "POST", "/api/webflow/connection/install", { writeKey: "pk_123" });
        await call(cookie, "POST", "/api/webflow/connection/install", { writeKey: KEY });
        expect(logged.length).toBeGreaterThan(0);
        for (const text of [...bodies, ...logged]) expect(text).not.toContain(FAKE_TOKEN);
        const sealed = await prisma.webflowConnection.findMany();
        for (const row of sealed) expect(row.sealed).not.toContain(FAKE_TOKEN);
    });

    it("holds the token sealed while connected", async () => {
        const { connect } = await setUp();
        await connect();
        const [row] = await prisma.webflowConnection.findMany();
        expect(row?.sealed).toBeTruthy();
        expect(row?.sealed).not.toContain(FAKE_TOKEN);
        expect(row).toMatchObject({ siteId: "site-1", siteName: "Acme Bakery" });
    });

    it("answers webflowOff without credentials configured", async () => {
        const { call } = await setUp();
        delete process.env.WEBFLOW_CLIENT_ID;
        try {
            const response = await call(undefined, "POST", "/api/webflow/callback", {
                code: "code-1",
            });
            expect([response.statusCode, response.json().code]).toEqual([503, "webflowOff"]);
        } finally {
            process.env.WEBFLOW_CLIENT_ID = "client-1";
        }
    });
});
