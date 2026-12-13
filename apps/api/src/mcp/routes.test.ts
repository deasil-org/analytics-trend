import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { ROUTE_RULES } from "../route-rules.ts";
import { createConnection, createToken } from "../tokens/tokens.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// The MCP endpoint: a token in the Authorization header and
// nothing else, POST only, 60 calls a minute per token, and tokens refused by
// every /api route.

// A tool's answer is its route's body, and a link to the dashboard page.
function withoutLink(response: { json(): unknown }) {
    const { link, ...body } = (
        response.json() as { result: { structuredContent: { link: string } } }
    ).result.structuredContent;
    expect(link).toMatch(/^https:\/\/analyticstrend\.com\/projects\//);
    return body;
}

const DOMAIN = "@mcp-routes.test";
const ACCOUNT = "vitest-mcp-routes";
const PASSWORD = "a-long-enough-password";
const app = buildApp({ fillGoal: async () => {} });

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

async function setUp() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const elsewhere = await prisma.account.create({ data: { name: `${ACCOUNT}-elsewhere` } });
    const project = await prisma.project.create({
        data: {
            name: "Site",
            kind: "web",
            writeKey: `wk_mcp_${account.id}`,
            accountId: account.id,
        },
    });
    await prisma.project.create({
        data: {
            name: "Theirs",
            kind: "web",
            writeKey: `wk_mcp_${elsewhere.id}`,
            accountId: elsewhere.id,
        },
    });
    const user = await prisma.user.create({
        data: {
            email: `writer${DOMAIN}`,
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId: account.id, role: "write", tokensAllowed: true } },
        },
    });
    await listEveryProject(account.id);
    const made = await createToken({
        userId: user.id,
        accountId: account.id,
        name: "Laptop",
        kind: "read",
        expiry: "1w",
        now: new Date(),
    });
    if (!made.ok) throw new Error(made.error);
    const login = await injectSignIn(app, {
        payload: { email: `writer${DOMAIN}`, password: PASSWORD },
    });
    return {
        account,
        project,
        user,
        secret: made.secret,
        cookie: login.headers["set-cookie"] as string,
    };
}

let id = 0;
function rpc(headers: Record<string, string>, method: string, params: object = {}, url = "/mcp") {
    return app.inject({
        method: "POST",
        url,
        headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
            ...headers,
        },
        payload: { jsonrpc: "2.0", id: ++id, method, params },
    });
}
const bearer = (secret: string) => ({ authorization: `Bearer ${secret}` });

describe("POST /mcp", () => {
    it("refuses a request without a usable token, saying how to send one", async () => {
        const { secret, account, user } = await setUp();
        const expired = await createToken({
            userId: user.id,
            accountId: account.id,
            name: "Old",
            kind: "read",
            expiry: "1w",
            now: new Date(Date.now() - 8 * 86_400_000),
        });
        if (!expired.ok) throw new Error(expired.error);

        for (const headers of [{}, { authorization: `Basic ${secret}` }] as Record<
            string,
            string
        >[]) {
            const response = await rpc(headers, "tools/list");
            expect(response.statusCode).toBe(401);
            expect(response.headers["www-authenticate"]).toBe(
                'Bearer resource_metadata="https://analyticstrend.com/.well-known/oauth-protected-resource/mcp", scope="read"',
            );
        }
        // A token sent but unknown or expired is named as the fault (RFC 6750 §3),
        // so a client that signed in knows to refresh or sign in again.
        for (const headers of [
            bearer(`at_pat_${"A".repeat(43)}`),
            bearer(expired.secret),
            bearer(`at_oat_${"B".repeat(43)}`),
        ]) {
            const response = await rpc(headers, "tools/list");
            expect(response.statusCode).toBe(401);
            expect(response.headers["www-authenticate"]).toBe(
                'Bearer resource_metadata="https://analyticstrend.com/.well-known/oauth-protected-resource/mcp", scope="read", error="invalid_token"',
            );
        }
    });

    it("refuses a token once its member's switch is off", async () => {
        const { secret, account, user } = await setUp();
        expect((await rpc(bearer(secret), "tools/list")).statusCode).toBe(200);
        await prisma.membership.update({
            where: { userId_accountId: { userId: user.id, accountId: account.id } },
            data: { tokensAllowed: false },
        });
        expect((await rpc(bearer(secret), "tools/list")).statusCode).toBe(401);
    });

    it("refuses a token once its member leaves", async () => {
        const { secret, account, user } = await setUp();
        await prisma.membership.delete({
            where: { userId_accountId: { userId: user.id, accountId: account.id } },
        });
        expect((await rpc(bearer(secret), "tools/list")).statusCode).toBe(401);
    });

    it("ignores a session cookie, and a token anywhere but the header", async () => {
        const { secret, cookie } = await setUp();
        expect((await rpc({ cookie }, "tools/list")).statusCode).toBe(401);
        expect((await rpc({}, "tools/list", {}, `/mcp?token=${secret}`)).statusCode).toBe(401);
        expect((await rpc({}, "tools/list", {}, `/mcp?access_token=${secret}`)).statusCode).toBe(
            401,
        );
    });

    it("answers an error inside the transport with a JSON-RPC error, rather than leaving the client waiting", async () => {
        const { secret } = await setUp();
        const failing = vi
            .spyOn(StreamableHTTPServerTransport.prototype, "handleRequest")
            .mockRejectedValueOnce(new Error("boom"));
        const response = await rpc(bearer(secret), "tools/list");
        failing.mockRestore();
        expect(response.statusCode).toBe(500);
        expect(response.json()).toEqual({
            jsonrpc: "2.0",
            error: { code: -32603, message: "Internal error" },
            id: null,
        });
    });

    it("answers GET and DELETE with 405", async () => {
        const { secret } = await setUp();
        for (const method of ["GET", "DELETE"] as const) {
            const response = await app.inject({ method, url: "/mcp", headers: bearer(secret) });
            expect(response.statusCode).toBe(405);
            expect(response.headers.allow).toBe("POST");
        }
    });

    it("allows 60 calls a minute per token, then answers 429 with Retry-After", async () => {
        const { secret } = await setUp();
        for (let i = 0; i < 60; i++)
            expect((await rpc(bearer(secret), "tools/list")).statusCode).toBe(200);
        const limited = await rpc(bearer(secret), "tools/list");
        expect(limited.statusCode).toBe(429);
        expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
    });

    it("lists its tools, list_projects among them and marked read-only", async () => {
        const { secret } = await setUp();
        const response = await rpc(bearer(secret), "tools/list");
        const tools = response.json().result.tools as {
            name: string;
            annotations?: { readOnlyHint?: boolean };
        }[];
        expect(tools.find((tool) => tool.name === "list_projects")?.annotations?.readOnlyHint).toBe(
            true,
        );
    });

    it("answers list_projects with the token's account's projects and no other", async () => {
        const { secret, project } = await setUp();
        const response = await rpc(bearer(secret), "tools/call", {
            name: "list_projects",
            arguments: {},
        });
        expect(response.statusCode).toBe(200);
        const result = response.json().result as {
            structuredContent: {
                role: string;
                projects: { id: string; name: string; kind: string }[];
            };
        };
        expect(result.structuredContent).toEqual({
            role: "write",
            projects: [
                {
                    id: project.id,
                    name: "Site",
                    kind: "web",
                    hasVersions: false,
                    link: `https://analyticstrend.com/projects/${project.id}`,
                },
            ],
            link: "https://analyticstrend.com/projects",
        });
    });
});

// An app's screens and first screens for AI clients, as
// the dashboard shows them, and neither for a website.
describe("screens for AI clients", () => {
    const call = (secret: string, args: object) =>
        rpc(bearer(secret), "tools/call", { name: "get_breakdown", arguments: args });
    const text = (response: { json(): unknown }) =>
        (response.json() as { result: { content: { text: string }[] } }).result.content[0]!.text;

    it("answers screens and first screens for an app, as its routes do", async () => {
        const { project, secret, cookie } = await setUp();
        await prisma.project.update({ where: { id: project.id }, data: { kind: "app" } });
        const screens = await call(secret, { projectId: project.id, range: "7", by: "screens" });
        const route = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/screens?range=7`,
            headers: { cookie },
        });
        expect(route.statusCode).toBe(200);
        expect(withoutLink(screens)).toEqual(route.json());
        const first = await call(secret, {
            projectId: project.id,
            range: "7",
            by: "first_screens",
        });
        const entry = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/breakdown?dimension=entry&range=7`,
            headers: { cookie },
        });
        expect(withoutLink(first)).toEqual(entry.json());
    });

    it("refuses them for a website, and pages for an app", async () => {
        const { project, secret } = await setUp();
        expect(text(await call(secret, { projectId: project.id, by: "screens" }))).toBe(
            "Screens and first screens are reports for apps, and this project is a website.",
        );
        await prisma.project.update({ where: { id: project.id }, data: { kind: "app" } });
        expect(text(await call(secret, { projectId: project.id, by: "pages" }))).toBe(
            "Pages, sources and referrals are reports for websites, and this project is an app.",
        );
    });

    // Screens only for an app, from its screen views alone;
    // the same choice is ignored on an extension.
    it("journeys through an app's screens only, and ignores the choice on an extension", async () => {
        const { project, secret, cookie } = await setUp();
        await prisma.project.update({ where: { id: project.id }, data: { kind: "app" } });
        // Five visitors, as Journeys withholds anything fewer reach.
        const ts = (minute: number) => new Date(Date.now() - 2 * 86_400_000 + minute * 60_000);
        await prisma.event.createMany({
            data: ["j-1", "j-2", "j-3", "j-4", "j-5"].flatMap((anon) => [
                {
                    projectId: project.id,
                    anonymousId: anon,
                    ts: ts(0),
                    name: "note_created",
                    client: "app",
                    clientVersion: "t",
                },
                {
                    projectId: project.id,
                    anonymousId: anon,
                    ts: ts(1),
                    name: "screen_view",
                    props: { $screen: "Notes" },
                    client: "app",
                    clientVersion: "t",
                },
            ]),
        });
        const all = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/journeys?range=7&mode=entry`,
            headers: { cookie },
        });
        const viaTool = await rpc(bearer(secret), "tools/call", {
            name: "get_journeys",
            arguments: { projectId: project.id, range: "7", screensOnly: true },
        });
        const viaRoute = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/journeys?range=7&mode=entry&pages=1`,
            headers: { cookie },
        });
        expect(withoutLink(viaTool)).toEqual(viaRoute.json());
        // Screens only starts the visits on Notes; all steps, on note_created.
        expect(JSON.stringify(viaRoute.json())).toContain("Notes");
        expect(viaRoute.json()).not.toEqual(all.json());

        await prisma.project.update({ where: { id: project.id }, data: { kind: "extension" } });
        const plain = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/journeys?range=7&mode=entry`,
            headers: { cookie },
        });
        const asked = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/journeys?range=7&mode=entry&pages=1`,
            headers: { cookie },
        });
        expect(asked.json()).toEqual(plain.json());
    });

    it("answers the screens route only for an app", async () => {
        const { project, cookie } = await setUp();
        expect(
            (
                await app.inject({
                    method: "GET",
                    url: `/api/projects/${project.id}/screens?range=7`,
                    headers: { cookie },
                })
            ).statusCode,
        ).toBe(404);
        await prisma.project.update({ where: { id: project.id }, data: { kind: "app" } });
        expect(
            (
                await app.inject({
                    method: "GET",
                    url: `/api/projects/${project.id}/pages?range=7`,
                    headers: { cookie },
                })
            ).statusCode,
        ).toBe(404);
    });
});

describe("the /api routes", () => {
    // Every route reads the session alone, so a token is no credential there:
    // not a pasted one, nor a connection's access or refresh secret.
    const ruled = Object.entries(ROUTE_RULES).filter(([, rule]) => rule !== "public");
    it.each(ruled)("%s refuses a token without a session", async (key, rule) => {
        const { secret, account, user } = await setUp();
        const connected = await createConnection({
            userId: user.id,
            accountId: account.id,
            kind: "manage",
            expiry: "1m",
            clientId: "vitest-mcp-routes-client",
            clientName: "Desktop Assistant",
            redirectHost: "127.0.0.1",
            now: new Date(),
        });
        if (!connected.ok) throw new Error(connected.error);
        expect(connected.access).toMatch(/^at_oat_/);
        expect(connected.refresh).toMatch(/^at_ort_/);
        const [method, path] = key.split(" ") as [
            "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
            string,
        ];
        const url = path.replace(/:[A-Za-z]+/g, "x");
        for (const each of [secret, connected.access, connected.refresh]) {
            const response = await app.inject({
                method,
                url,
                headers: bearer(each),
                ...(method === "GET" ? {} : { payload: {} }),
            });
            if (rule === "operator") expect([401, 404]).toContain(response.statusCode);
            else expect(response.statusCode).toBe(401);
        }
    });
});

describe("visits in the tool descriptions", () => {
    it("tells AI clients that the overview and breakdown carry visits", async () => {
        const { secret } = await setUp();
        const tools = (await rpc(bearer(secret), "tools/list")).json().result.tools as {
            name: string;
            description: string;
        }[];
        const describe = (name: string) =>
            tools.find((each) => each.name === name)?.description ?? "";
        expect(describe("get_overview")).toMatch(/visits, bounce rate and average visit duration/);
        expect(describe("get_breakdown")).toMatch(/visits, bounce rate and average visit duration/);
    });
});
