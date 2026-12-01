import { Writable } from "node:stream";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { removeMember } from "../accounts/members.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { hashOf } from "../tokens/tokens.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { verifyPkce } from "./pkce.ts";

// The approval: the page asks the API what an
// app's request is, then posts the person's decision. Only a request that
// names a known app and one of its own redirects is ever sent back to it.

const DOMAIN = "@oauth-authorize.test";
const ACCOUNT = "vitest-oauth-authorize";
const PASSWORD = "a-long-enough-password";
const APP_URL = "https://analyticstrend.com";
// RFC 7636 appendix B.
const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const HTTPS_REDIRECT = "https://assistant.example.test/oauth/callback?from=at";
const LOCAL_REDIRECT = "http://127.0.0.1:33418/callback";

const lines: string[] = [];
const logStream = new Writable({
    write(chunk, _encoding, done) {
        lines.push(String(chunk));
        done();
    },
});
const app = buildApp({ fillGoal: async () => {}, logStream });
const clients: string[] = [];

async function clean() {
    const users = await prisma.user.findMany({
        where: { email: { endsWith: DOMAIN } },
        select: { id: true },
    });
    await prisma.oAuthCode.deleteMany({ where: { userId: { in: users.map((user) => user.id) } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeEach(async () => {
    await clean();
    lines.length = 0;
});
afterAll(async () => {
    await clean();
    await prisma.oAuthClient.deleteMany({ where: { id: { in: clients } } });
    await app.close();
    await prisma.$disconnect();
});

async function registered(redirectUris: string[], name = "Desktop Assistant") {
    const row = await prisma.oAuthClient.create({ data: { name, redirectUris } });
    clients.push(row.id);
    return row.id;
}

type Membership = { role: "read" | "write" | "admin"; tokensAllowed: boolean; name?: string };

async function signedIn(memberships: Membership[] = [{ role: "write", tokensAllowed: true }]) {
    const accounts: { id: string; name: string }[] = [];
    for (const [index, membership] of memberships.entries()) {
        accounts.push(
            await prisma.account.create({
                data: { name: membership.name ?? `${ACCOUNT}-${index}` },
            }),
        );
    }
    const user = await prisma.user.create({
        data: {
            email: `person${DOMAIN}`,
            passwordHash: await hashPassword(PASSWORD),
            memberships: {
                create: memberships.map((membership, index) => ({
                    accountId: accounts[index]!.id,
                    role: membership.role,
                    tokensAllowed: membership.tokensAllowed,
                })),
            },
        },
    });
    const login = await injectSignIn(app, {
        payload: { email: `person${DOMAIN}`, password: PASSWORD },
    });
    return { user, accounts, cookie: login.headers["set-cookie"] as string };
}

function params(clientId: string, overrides: Record<string, string | undefined> = {}) {
    const all: Record<string, string | undefined> = {
        response_type: "code",
        client_id: clientId,
        redirect_uri: HTTPS_REDIRECT,
        code_challenge: CHALLENGE,
        code_challenge_method: "S256",
        scope: "read",
        state: "st&te=1",
        resource: `${APP_URL}/mcp`,
        ...overrides,
    };
    return Object.fromEntries(
        Object.entries(all).filter((entry): entry is [string, string] => entry[1] !== undefined),
    );
}

const ask = (cookie: string | undefined, query: Record<string, string>) =>
    app.inject({
        method: "GET",
        url: `/api/oauth/authorize?${new URLSearchParams(query)}`,
        headers: cookie ? { cookie } : {},
    });

const decide = (cookie: string | undefined, payload: Record<string, unknown>) =>
    app.inject({
        method: "POST",
        url: "/api/oauth/authorize",
        headers: cookie ? { cookie } : {},
        payload,
    });

describe("GET /api/oauth/authorize", () => {
    it("describes the app, its host, and the accounts the person may connect", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { accounts, cookie } = await signedIn([
            { role: "write", tokensAllowed: true },
            { role: "read", tokensAllowed: true },
            { role: "write", tokensAllowed: false },
            { role: "admin", tokensAllowed: false },
        ]);
        const response = await ask(cookie, params(clientId));
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({
            client: { name: "Desktop Assistant", host: "assistant.example.test", local: false },
            scope: "read",
            accounts: [
                {
                    id: accounts[0]!.id,
                    name: accounts[0]!.name,
                    role: "write",
                    mayUse: true,
                    canManage: true,
                },
                {
                    id: accounts[1]!.id,
                    name: accounts[1]!.name,
                    role: "read",
                    mayUse: true,
                    canManage: false,
                },
                {
                    id: accounts[2]!.id,
                    name: accounts[2]!.name,
                    role: "write",
                    mayUse: false,
                    canManage: false,
                },
                // An Admin may always use tokens.
                {
                    id: accounts[3]!.id,
                    name: accounts[3]!.name,
                    role: "admin",
                    mayUse: true,
                    canManage: true,
                },
            ],
        });
    });

    it("marks a localhost redirect as on this computer", async () => {
        const clientId = await registered([
            LOCAL_REDIRECT,
            "http://localhost:6274/cb",
            "http://[::1]:7000/cb",
        ]);
        const { cookie } = await signedIn();
        for (const [redirect, host] of [
            // Without the port, which such an app picks afresh each time it signs in.
            [LOCAL_REDIRECT, "127.0.0.1"],
            ["http://localhost:6274/cb", "localhost"],
            ["http://[::1]:7000/cb", "[::1]"],
        ] as const) {
            const response = await ask(
                cookie,
                params(clientId, { redirect_uri: redirect, scope: undefined }),
            );
            expect(response.statusCode).toBe(200);
            expect(response.json()).toMatchObject({ client: { host, local: true }, scope: "read" });
        }
    });

    // RFC 8252 §7.3, carried by OAuth 2.1: an app on this computer listens on
    // whatever port is free when it signs in, so a loopback redirect matches on
    // any port. Everything else about it, and every other redirect, is exact.
    it("matches a plain-http loopback redirect on any port, and every other redirect exactly", async () => {
        const clientId = await registered([
            "http://127.0.0.1/callback",
            "http://[::1]:8080/cb?x=1",
            "http://localhost/cb",
            "https://app.example/cb",
        ]);
        const { cookie } = await signedIn();
        for (const redirect of [
            "http://127.0.0.1:53712/callback",
            "http://127.0.0.1/callback",
            "http://[::1]:9999/cb?x=1",
            "http://localhost:3000/cb",
            "https://app.example/cb",
        ]) {
            const response = await ask(cookie, params(clientId, { redirect_uri: redirect }));
            expect(response.statusCode, redirect).toBe(200);
        }
        for (const redirect of [
            "https://app.example:444/cb",
            "http://127.0.0.1:53712/other",
            "http://127.0.0.1:53712/callback?x=1",
            "http://[::1]:9999/cb",
            "http://localhost:3000/callback",
            "https://127.0.0.1:53712/callback",
        ]) {
            const response = await ask(cookie, params(clientId, { redirect_uri: redirect }));
            expect(response.statusCode, redirect).toBe(400);
            expect(response.json(), redirect).toEqual({
                error: "This app asked to send you back to an address it did not register, so it cannot connect.",
            });
        }
    });

    it("shows, and never redirects to, a redirect URI the client did not list", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { cookie } = await signedIn();
        for (const redirect of [
            `${HTTPS_REDIRECT}&more=1`,
            "https://elsewhere.example.test/oauth/callback",
            "",
            undefined,
        ]) {
            const response = await ask(cookie, params(clientId, { redirect_uri: redirect }));
            expect(response.statusCode).toBe(400);
            const body = response.json<Record<string, unknown>>();
            expect(body).not.toHaveProperty("redirect");
            expect(body.error).toEqual(expect.any(String));
        }
        const listed = await ask(
            cookie,
            params(clientId, { redirect_uri: "https://elsewhere.example.test/oauth/callback" }),
        );
        expect(listed.json()).toEqual({
            error: "This app asked to send you back to an address it did not register, so it cannot connect.",
        });

        // An unknown app is shown too, never redirected to.
        const unknown = await ask(cookie, params("no-such-client"));
        expect(unknown.statusCode).toBe(400);
        expect(unknown.json()).toEqual({
            error: "This app could not be identified, so it cannot connect.",
        });
    });

    it("never redirects to a listed address it would not register, such as plain http elsewhere", async () => {
        // Registration refuses these; a metadata document can still list them.
        const plain = "http://assistant.example.test/callback";
        const clientId = await registered([plain]);
        const { cookie } = await signedIn();
        const response = await ask(cookie, params(clientId, { redirect_uri: plain }));
        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({
            error: "This app asked to send you back to an address it did not register, so it cannot connect.",
        });
    });

    it("never redirects to a listed address that already carries a parameter the answer adds", async () => {
        // As a metadata document may list it: the answer's own code, state, iss
        // or error would arrive twice, and the client could read either.
        const carrying = [
            "code=abc",
            "state=x",
            "iss=https%3A%2F%2Felsewhere.example.test",
            "error=x",
        ].map((query) => `https://assistant.example.test/cb?${query}`);
        const clientId = await registered(carrying);
        const { accounts, cookie } = await signedIn();
        for (const redirect of carrying) {
            const shown = await ask(cookie, params(clientId, { redirect_uri: redirect }));
            expect(shown.statusCode, redirect).toBe(400);
            expect(shown.json()).toEqual({
                error: "This app asked to send you back to an address it did not register, so it cannot connect.",
            });
            const decided = await decide(cookie, {
                ...params(clientId, { redirect_uri: redirect }),
                decision: "allow",
                accountId: accounts[0]!.id,
                kind: "read",
                expiry: "1m",
            });
            expect(decided.statusCode).toBe(400);
            expect(decided.json()).not.toHaveProperty("redirect");
        }
    });

    it("redirects with invalid_request when the challenge is missing or plain", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { cookie } = await signedIn();
        for (const overrides of [
            { code_challenge: undefined },
            { code_challenge_method: undefined },
            { code_challenge_method: "plain" },
            { code_challenge: "too-short" },
        ]) {
            const response = await ask(cookie, params(clientId, overrides));
            expect(response.statusCode).toBe(400);
            const target = new URL(response.json<{ redirect: string }>().redirect);
            expect(`${target.origin}${target.pathname}`).toBe(
                "https://assistant.example.test/oauth/callback",
            );
            expect(target.searchParams.get("from")).toBe("at");
            expect(target.searchParams.get("error")).toBe("invalid_request");
            expect(target.searchParams.get("error_description")).toEqual(expect.any(String));
            expect(target.searchParams.get("state")).toBe("st&te=1");
        }
    });

    it("redirects with invalid_request when the resource is not /mcp", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { cookie } = await signedIn();
        for (const resource of [
            undefined,
            `${APP_URL}/`,
            `${APP_URL}/mcp/`,
            "https://elsewhere.example.test/mcp",
        ]) {
            const response = await ask(cookie, params(clientId, { resource }));
            expect(response.statusCode).toBe(400);
            expect(
                new URL(response.json<{ redirect: string }>().redirect).searchParams.get("error"),
            ).toBe("invalid_request");
        }
    });

    it("redirects with unsupported_response_type, and invalid_scope, and no state when none was sent", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { cookie } = await signedIn();
        const token = new URL(
            (await ask(cookie, params(clientId, { response_type: "token" }))).json<{
                redirect: string;
            }>().redirect,
        );
        expect(token.searchParams.get("error")).toBe("unsupported_response_type");
        const scope = new URL(
            (await ask(cookie, params(clientId, { scope: "admin", state: undefined }))).json<{
                redirect: string;
            }>().redirect,
        );
        expect(scope.searchParams.get("error")).toBe("invalid_scope");
        expect(scope.searchParams.has("state")).toBe(false);
        expect((await ask(cookie, params(clientId, { scope: "manage" }))).json()).toMatchObject({
            scope: "manage",
        });
    });

    it("reads a scope of several, as manage when manage is among them", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { cookie } = await signedIn();
        for (const [scope, kind] of [
            ["read manage", "manage"],
            ["manage read", "manage"],
            ["read", "read"],
            // Runs of spaces, and spaces around, are read as one separator.
            ["read  manage", "manage"],
            [" read ", "read"],
            [undefined, "read"],
        ] as const) {
            const response = await ask(cookie, params(clientId, { scope }));
            expect(response.statusCode).toBe(200);
            expect(response.json()).toMatchObject({ scope: kind });
        }
        for (const scope of ["", "   ", "read admin", "READ"]) {
            const response = await ask(cookie, params(clientId, { scope }));
            expect(response.statusCode).toBe(400);
            expect(
                new URL(response.json<{ redirect: string }>().redirect).searchParams.get("error"),
            ).toBe("invalid_scope");
        }
    });

    it("allows 30 requests an hour per person, each of which may fetch a client's document", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { cookie } = await signedIn();
        for (let i = 0; i < 30; i++)
            expect((await ask(cookie, params(clientId))).statusCode).toBe(200);
        const limited = await ask(cookie, params(clientId));
        expect(limited.statusCode).toBe(429);
        expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
        expect(limited.json()).toEqual({ error: expect.any(String) });
    });

    it("refuses without a session", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        expect((await ask(undefined, params(clientId))).statusCode).toBe(401);
        expect(
            (await decide(undefined, { ...params(clientId), decision: "deny" })).statusCode,
        ).toBe(401);
    });
});

describe("POST /api/oauth/authorize", () => {
    it("a member without the switch cannot complete approval", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { accounts, cookie } = await signedIn([{ role: "write", tokensAllowed: false }]);
        const response = await decide(cookie, {
            ...params(clientId),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "read",
            expiry: "1m",
        });
        expect(response.statusCode).toBe(403);
        expect(response.json()).toEqual({
            error: "An Admin has not allowed you access tokens in this account.",
        });
        expect(await prisma.oAuthCode.count({ where: { clientId } })).toBe(0);
    });

    it("a Read member cannot approve manage", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { accounts, cookie } = await signedIn([{ role: "read", tokensAllowed: true }]);
        const response = await decide(cookie, {
            ...params(clientId),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "manage",
            expiry: "1m",
        });
        expect(response.statusCode).toBe(403);
        expect(response.json()).toEqual({
            error: "Only Write and Admin members can make a token that creates projects and changes goals and funnels.",
        });
    });

    it("refuses an expiry it does not offer, an account the person is not in, and a full account", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { user, accounts, cookie } = await signedIn();
        const allow = {
            ...params(clientId),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "read",
            expiry: "1m",
        };
        expect((await decide(cookie, { ...allow, expiry: "1y" })).statusCode).toBe(400);
        expect((await decide(cookie, { ...allow, accountId: "no-such-account" })).statusCode).toBe(
            403,
        );

        const now = Date.now();
        const token = (index: number, extra: object = {}) => ({
            userId: user.id,
            accountId: accounts[0]!.id,
            name: `t${index}`,
            kind: "read",
            secretHash: `vitest-authorize-${user.id}-${index}`,
            last4: "abcd",
            expiresAt: new Date(now + 86_400_000),
            ...extra,
        });
        // Nine pasted tokens, and this app's own earlier connection, which an
        // approval replaces rather than counts.
        await prisma.accessToken.createMany({
            data: [
                ...Array.from({ length: 9 }, (_, index) => token(index)),
                token(9, {
                    source: "oauth",
                    clientId: "earlier",
                    clientName: "Desktop Assistant",
                    redirectHost: "assistant.example.test",
                }),
            ],
        });
        expect((await decide(cookie, allow)).statusCode).toBe(200);

        await prisma.accessToken.create({
            data: token(10, {
                source: "oauth",
                clientId: "other",
                clientName: "Other App",
                redirectHost: "other.example.test",
            }),
        });
        const full = await decide(cookie, allow);
        expect(full.statusCode).toBe(400);
        expect(full.json()).toEqual({
            error: "You can have at most 10 tokens in this account. Revoke one first.",
        });
    });

    it("Allow redirects with a code, the state and the issuer, and stores only the code's hash", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { user, accounts, cookie } = await signedIn();
        const before = Date.now();
        const response = await decide(cookie, {
            ...params(clientId),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "manage",
            expiry: "6m",
        });
        expect(response.statusCode).toBe(200);
        const target = new URL(response.json<{ redirect: string }>().redirect);
        expect(`${target.origin}${target.pathname}`).toBe(
            "https://assistant.example.test/oauth/callback",
        );
        expect(target.searchParams.get("from")).toBe("at");
        expect(target.searchParams.get("state")).toBe("st&te=1");
        expect(target.searchParams.get("iss")).toBe(APP_URL);
        const code = target.searchParams.get("code")!;
        expect(code).toMatch(/^at_oac_[A-Za-z0-9_-]{43}$/);

        const rows = await prisma.oAuthCode.findMany({ where: { userId: user.id } });
        expect(rows).toHaveLength(1);
        const row = rows[0]!;
        expect(row).toMatchObject({
            codeHash: hashOf(code),
            accountId: accounts[0]!.id,
            clientId,
            clientName: "Desktop Assistant",
            redirectUri: HTTPS_REDIRECT,
            codeChallenge: CHALLENGE,
            kind: "manage",
            expiry: "6m",
        });
        expect(JSON.stringify(row)).not.toContain(code);
        expect(row.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 60_000);
        expect(row.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 60_000);
    });

    it("Cancel redirects with access_denied and the state", async () => {
        const clientId = await registered([LOCAL_REDIRECT]);
        const { user, cookie } = await signedIn([{ role: "read", tokensAllowed: false }]);
        // Cancel needs no account: a member without the switch is offered only it.
        const response = await decide(cookie, {
            ...params(clientId, { redirect_uri: LOCAL_REDIRECT }),
            decision: "deny",
        });
        expect(response.statusCode).toBe(200);
        const target = new URL(response.json<{ redirect: string }>().redirect);
        expect(`${target.origin}${target.pathname}`).toBe(LOCAL_REDIRECT);
        expect(target.searchParams.get("error")).toBe("access_denied");
        expect(target.searchParams.get("state")).toBe("st&te=1");
        expect(target.searchParams.has("code")).toBe(false);
        expect(await prisma.oAuthCode.count({ where: { userId: user.id } })).toBe(0);
    });

    it("refuses a decision that is neither allow nor deny, and a request a GET would refuse", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { accounts, cookie } = await signedIn();
        const bad = await decide(cookie, { ...params(clientId), decision: "maybe" });
        expect(bad.statusCode).toBe(400);
        expect(bad.json()).toEqual({
            error: "This sign-in link is not complete. Start again from your app.",
        });

        const unlisted = await decide(cookie, {
            ...params(clientId, { redirect_uri: "https://elsewhere.example.test/cb" }),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "read",
            expiry: "1m",
        });
        expect(unlisted.statusCode).toBe(400);
        expect(unlisted.json()).not.toHaveProperty("redirect");

        const plain = await decide(cookie, {
            ...params(clientId, { code_challenge_method: "plain" }),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "read",
            expiry: "1m",
        });
        expect(plain.statusCode).toBe(400);
        expect(new URL(plain.json<{ redirect: string }>().redirect).searchParams.get("error")).toBe(
            "invalid_request",
        );
    });

    // A code holds who approved what, for whom and where; one never exchanged
    // is of no use after its minute, so it is not kept.
    it("deletes every expired code on an approval, another person's too", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const account = await prisma.account.create({ data: { name: `${ACCOUNT}-other` } });
        const other = await prisma.user.create({
            data: {
                email: `other${DOMAIN}`,
                passwordHash: "x",
                memberships: {
                    create: { accountId: account.id, role: "write", tokensAllowed: true },
                },
            },
        });
        const stale = await prisma.oAuthCode.create({
            data: {
                codeHash: hashOf("at_oac_never-exchanged"),
                userId: other.id,
                accountId: account.id,
                clientId,
                clientName: "Desktop Assistant",
                redirectUri: HTTPS_REDIRECT,
                codeChallenge: CHALLENGE,
                kind: "read",
                expiry: "1m",
                expiresAt: new Date(Date.now() - 1_000),
            },
        });
        const { accounts, cookie } = await signedIn();
        const response = await decide(cookie, {
            ...params(clientId),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "read",
            expiry: "1m",
        });
        expect(response.statusCode).toBe(200);
        expect(await prisma.oAuthCode.findUnique({ where: { id: stale.id } })).toBeNull();
    });

    it("leaving the account removes the person's codes for it", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { user, accounts, cookie } = await signedIn();
        await decide(cookie, {
            ...params(clientId),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "read",
            expiry: "1m",
        });
        expect(await prisma.oAuthCode.count({ where: { userId: user.id } })).toBe(1);
        expect(await removeMember(accounts[0]!.id, user.id)).toEqual({ ok: true });
        expect(await prisma.oAuthCode.count({ where: { userId: user.id } })).toBe(0);
    });

    // The decision takes JSON only, so a form on another site cannot post it
    // with the person's cookie without a preflight.
    it("refuses a form body with 415, and plain text with 400, making no code", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { user, accounts, cookie } = await signedIn();
        const fields = {
            ...params(clientId),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "read",
            expiry: "1m",
        };
        const form = await app.inject({
            method: "POST",
            url: "/api/oauth/authorize",
            headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
            payload: new URLSearchParams(fields).toString(),
        });
        expect(form.statusCode).toBe(415);
        const text = await app.inject({
            method: "POST",
            url: "/api/oauth/authorize",
            headers: { cookie, "content-type": "text/plain" },
            payload: JSON.stringify(fields),
        });
        expect(text.statusCode).toBe(400);
        expect(await prisma.oAuthCode.count({ where: { userId: user.id } })).toBe(0);
    });

    it("allows 30 decisions an hour per person", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { cookie } = await signedIn();
        for (let i = 0; i < 30; i++)
            expect(
                (await decide(cookie, { ...params(clientId), decision: "deny" })).statusCode,
            ).toBe(200);
        const limited = await decide(cookie, { ...params(clientId), decision: "deny" });
        expect(limited.statusCode).toBe(429);
        expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
        expect(limited.json()).toEqual({ error: expect.any(String) });
        // Counted apart from showing the request.
        expect((await ask(cookie, params(clientId))).statusCode).toBe(200);
    });

    it("logs approved and denied with the client and host, never the code, the challenge or the state", async () => {
        const clientId = await registered([HTTPS_REDIRECT]);
        const { user, accounts, cookie } = await signedIn();
        // Showing the request carries the challenge and the state in its query.
        expect((await ask(cookie, params(clientId))).statusCode).toBe(200);
        const allowed = await decide(cookie, {
            ...params(clientId),
            decision: "allow",
            accountId: accounts[0]!.id,
            kind: "read",
            expiry: "1m",
        });
        const code = new URL(allowed.json<{ redirect: string }>().redirect).searchParams.get(
            "code",
        )!;
        await decide(cookie, { ...params(clientId), decision: "deny" });

        const entries = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
        expect(entries.find((entry) => entry.msg === "oauth approved")).toMatchObject({
            userId: user.id,
            accountId: accounts[0]!.id,
            clientName: "Desktop Assistant",
            redirectHost: "assistant.example.test",
            kind: "read",
            expiry: "1m",
        });
        expect(entries.find((entry) => entry.msg === "oauth denied")).toMatchObject({
            userId: user.id,
            clientName: "Desktop Assistant",
            redirectHost: "assistant.example.test",
        });
        // The GET was logged, by its route alone.
        expect(
            entries.find(
                (entry) => (entry.req as { method?: string } | undefined)?.method === "GET",
            ),
        ).toMatchObject({ req: { url: "/api/oauth/authorize" } });
        const log = lines.join("");
        for (const secret of [
            code,
            hashOf(code),
            CHALLENGE,
            "st&te=1",
            encodeURIComponent("st&te=1"),
            "from=at",
            "code_challenge",
            "state=",
        ]) {
            expect(log).not.toContain(secret);
        }
    });
});

describe("verifyPkce", () => {
    it("verifies an S256 challenge, and refuses a wrong verifier", () => {
        expect(verifyPkce(VERIFIER, CHALLENGE)).toBe(true);
        expect(verifyPkce(`${VERIFIER.slice(0, -1)}l`, CHALLENGE)).toBe(false);
        expect(verifyPkce(CHALLENGE, VERIFIER)).toBe(false);
        // Too short, too long, or with a character the verifier may not use.
        expect(verifyPkce("a".repeat(42), CHALLENGE)).toBe(false);
        expect(verifyPkce("a".repeat(129), CHALLENGE)).toBe(false);
        expect(verifyPkce(`${VERIFIER.slice(0, -1)}+`, CHALLENGE)).toBe(false);
        expect(verifyPkce("", "")).toBe(false);
    });
});
