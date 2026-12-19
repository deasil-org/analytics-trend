import { Writable } from "node:stream";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { FAKE_TOKEN, fakeWebflow } from "./fake.test-helpers.ts";
import { checkWebflowAccess, CHECK_EVERY_MS } from "./sweep.ts";

// The Webflow app's routes: no AnalyticsTrend sign-in, a pasted key, and a
// token held sealed while our script is on the site, so uninstalling the app
// takes it off; deleted on Remove, once Webflow refuses it, or after an hour
// if the script was never added (privacy promise 1.17).

const HOUR_AND_A_MINUTE = 61 * 60_000;
/** Moves the clock the routes read forward, as if that long had passed. */
const later = (ms: number) => {
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(now + ms);
};
afterEach(() => vi.restoreAllMocks());

const ACCOUNT = "vitest-webflow-routes";
const KEY = "wk_0123456789abcdef0123456789abcdef";
const APP_KEY = "wk_fedcba9876543210fedcba9876543210";
const env = { id: process.env.WEBFLOW_CLIENT_ID, secret: process.env.WEBFLOW_CLIENT_SECRET };
const apps: ReturnType<typeof buildApp>[] = [];
const logged: string[] = [];

async function clean() {
    await prisma.webflowSite.deleteMany({});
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
    it("connects, adds the script, and keeps the token sealed for the site", async () => {
        const { webflow, call, connect } = await setUp();
        const cookie = await connect();
        expect(await prisma.webflowSite.count()).toBe(1);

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
        expect(await prisma.webflowSite.findMany()).toEqual([
            expect.objectContaining({ siteId: "site-1", installed: true }),
        ]);
        expect(webflow.state.revoked).toEqual([]);

        // Within the hour, this browser sees the key it added, for Change and Remove.
        const after = await call(cookie, "GET", "/api/webflow/connection");
        expect(after.json()).toMatchObject({ installedKey: KEY });

        // After it, the browser must come from Webflow again; the token stays.
        later(HOUR_AND_A_MINUTE);
        const lapsed = await call(cookie, "GET", "/api/webflow/connection");
        expect([lapsed.statusCode, lapsed.json().code]).toEqual([404, "webflowExpired"]);
        expect(await prisma.webflowSite.count()).toBe(1);
    });

    it("a new consent replaces the site's token and revokes the one held", async () => {
        const { webflow, call, connect } = await setUp({ tokens: ["token-one", "token-two"] });
        const first = await connect();
        await call(first, "POST", "/api/webflow/connection/install", { writeKey: KEY });
        const second = await connect();
        expect(webflow.state.revoked).toEqual(["token-one"]);
        const rows = await prisma.webflowSite.findMany();
        expect(rows).toEqual([expect.objectContaining({ siteId: "site-1", installed: true })]);
        // The new token is the one used now.
        const response = await call(second, "GET", "/api/webflow/connection");
        expect(response.json()).toMatchObject({ installedKey: KEY });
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
        expect(await prisma.webflowSite.count()).toBe(1);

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

    it("access never used to add the script is revoked and gone after an hour", async () => {
        const { webflow, call, connect } = await setUp();
        const cookie = await connect();
        later(HOUR_AND_A_MINUTE);

        const response = await call(cookie, "GET", "/api/webflow/connection");
        expect([response.statusCode, response.json().code]).toEqual([404, "webflowExpired"]);
        const install = await call(cookie, "POST", "/api/webflow/connection/install", {
            writeKey: KEY,
        });
        expect([install.statusCode, install.json().code]).toEqual([404, "webflowExpired"]);
        expect(await prisma.webflowSite.count()).toBe(0);
        expect(webflow.state.revoked).toEqual([FAKE_TOKEN]);
    });

    it("keeps the access of a site with the script past the hour", async () => {
        const { call, connect } = await setUp();
        const cookie = await connect();
        await call(cookie, "POST", "/api/webflow/connection/install", { writeKey: KEY });
        later(HOUR_AND_A_MINUTE);
        await connect();
        expect(await prisma.webflowSite.findMany()).toEqual([
            expect.objectContaining({ installed: true }),
        ]);
    });

    it("keeps the connection when Webflow fails, so the person can retry", async () => {
        const { webflow, call, connect } = await setUp({ failPut: 500 });
        const cookie = await connect();
        const response = await call(cookie, "POST", "/api/webflow/connection/install", {
            writeKey: KEY,
        });
        expect([response.statusCode, response.json().code]).toEqual([502, "webflowFailed"]);
        expect(await prisma.webflowSite.count()).toBe(1);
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

    // The project's Storage setting decides, as it does on the server: only
    // on adds the attribute, and without it the script stores nothing.
    it("Webflow's script carries data-storage on only when storage is on", async () => {
        const { webflow, call, connect } = await setUp();
        await call(await connect(), "POST", "/api/webflow/connection/install", { writeKey: KEY });
        expect(webflow.state.applied[0]?.attributes).toEqual({ "data-write-key": KEY });

        await prisma.project.update({ where: { writeKey: KEY }, data: { storage: true } });
        await call(await connect(), "POST", "/api/webflow/connection/install", { writeKey: KEY });
        expect(webflow.state.applied[0]?.attributes).toEqual({
            "data-write-key": KEY,
            "data-storage": "on",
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
        expect(await prisma.webflowSite.count()).toBe(0);
        expect(webflow.state.revoked).toEqual([FAKE_TOKEN]);
    });

    it("refuses Webflow's refusal, and a consent for several sites, holding nothing", async () => {
        const denied = await setUp();
        const refused = await denied.call(undefined, "POST", "/api/webflow/callback", {
            error: "access_denied",
        });
        expect([refused.statusCode, refused.json().code]).toEqual([400, "webflowRefused"]);
        expect(await prisma.webflowSite.count()).toBe(0);

        await clean();
        const several = await setUp({ siteIds: ["a", "b"] });
        const response = await several.call(undefined, "POST", "/api/webflow/callback", {
            code: "code-1",
        });
        expect([response.statusCode, response.json().code]).toEqual([400, "webflowOneSite"]);
        expect(await prisma.webflowSite.count()).toBe(0);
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
        const sealed = await prisma.webflowSite.findMany();
        for (const row of sealed) expect(row.sealed).not.toContain(FAKE_TOKEN);
    });

    it("holds the token sealed while connected", async () => {
        const { connect } = await setUp();
        await connect();
        const [row] = await prisma.webflowSite.findMany();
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

// Uninstalling the app in Webflow ends its tokens; the hourly check asks
// Webflow about each one daily and deletes those it refuses.
describe("the Webflow access check", () => {
    async function installed(options: Parameters<typeof fakeWebflow>[0] = {}) {
        const set = await setUp(options);
        const cookie = await set.connect();
        await set.call(cookie, "POST", "/api/webflow/connection/install", { writeKey: KEY });
        return set;
    }

    it("leaves a token checked within the day alone", async () => {
        const { webflow } = await installed();
        const before = webflow.state.calls.length;
        const counts = await checkWebflowAccess(webflow.fetch);
        expect(counts).toEqual({ dropped: 0, refused: 0, kept: 0, unanswered: 0 });
        expect(webflow.state.calls.length).toBe(before);
    });

    it("keeps a token Webflow still takes, and checks it again a day later", async () => {
        const { webflow } = await installed();
        const tomorrow = Date.now() + CHECK_EVERY_MS + 60_000;
        expect(await checkWebflowAccess(webflow.fetch, tomorrow)).toEqual({
            dropped: 0,
            refused: 0,
            kept: 1,
            unanswered: 0,
        });
        const [row] = await prisma.webflowSite.findMany();
        expect(row?.checkedAt.getTime()).toBe(tomorrow);
    });

    it("deletes the token once the app is uninstalled", async () => {
        const { webflow } = await installed();
        webflow.uninstall();
        const counts = await checkWebflowAccess(webflow.fetch, Date.now() + CHECK_EVERY_MS + 1);
        expect(counts.refused).toBe(1);
        expect(await prisma.webflowSite.count()).toBe(0);
    });

    it("keeps the token when Webflow doesn't answer", async () => {
        const { webflow } = await installed();
        webflow.state.down = true;
        const counts = await checkWebflowAccess(webflow.fetch, Date.now() + CHECK_EVERY_MS + 1);
        expect(counts.unanswered).toBe(1);
        expect(await prisma.webflowSite.count()).toBe(1);
    });

    it("revokes and drops access an hour old that never added the script", async () => {
        const { webflow, connect } = await setUp();
        await connect();
        const counts = await checkWebflowAccess(webflow.fetch, Date.now() + HOUR_AND_A_MINUTE);
        expect(counts.dropped).toBe(1);
        expect(webflow.state.revoked).toEqual([FAKE_TOKEN]);
        expect(await prisma.webflowSite.count()).toBe(0);
    });
});
