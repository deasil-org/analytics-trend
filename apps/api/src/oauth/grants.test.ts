import { Writable } from "node:stream";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { hashOf } from "../tokens/tokens.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// The token and revocation endpoints: a code becomes
// a connection once, within 60 seconds, for the client and redirect it was
// given to; a refresh secret is replaced on every use, and one used twice
// ends the connection, as a sign it was stolen.

const DOMAIN = "@oauth-grants.test";
const ACCOUNT = "vitest-oauth-grants";
const PASSWORD = "a-long-enough-password";
const APP_URL = "https://analyticstrend.com";
const RESOURCE = `${APP_URL}/mcp`;
// RFC 7636 appendix B.
const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const HTTPS_REDIRECT = "https://assistant.example.test/oauth/callback";
const LOCAL_REDIRECT = "http://127.0.0.1:33418/callback";
const ACCESS = /^at_oat_[A-Za-z0-9_-]{43}$/;
const REFRESH = /^at_ort_[A-Za-z0-9_-]{43}$/;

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
    await prisma.oAuthUsedCode.deleteMany({
        where: {
            OR: [
                { accessToken: { userId: { in: users.map((user) => user.id) } } },
                { codeHash: hashOf("at_oac_long-used") },
            ],
        },
    });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

// The token endpoint allows 60 requests a minute per address, so each test
// calls it from an address of its own.
let addressCount = 0;
let address = "";
beforeEach(async () => {
    await clean();
    lines.length = 0;
    address = `198.51.100.${++addressCount}`;
});
afterEach(() => {
    vi.useRealTimers();
});
afterAll(async () => {
    await clean();
    await prisma.oAuthClient.deleteMany({ where: { id: { in: clients } } });
    await app.close();
    await prisma.$disconnect();
});

async function registered(redirectUris: string[] = [HTTPS_REDIRECT], name = "Desktop Assistant") {
    const row = await prisma.oAuthClient.create({ data: { name, redirectUris } });
    clients.push(row.id);
    return row.id;
}

async function signedIn(
    membership: { role: "read" | "write" | "admin"; tokensAllowed: boolean } = {
        role: "write",
        tokensAllowed: true,
    },
) {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const user = await prisma.user.create({
        data: {
            email: `person${DOMAIN}`,
            passwordHash: await hashPassword(PASSWORD),
            memberships: {
                create: {
                    accountId: account.id,
                    role: membership.role,
                    tokensAllowed: membership.tokensAllowed,
                },
            },
        },
    });
    const login = await injectSignIn(app, {
        payload: { email: `person${DOMAIN}`, password: PASSWORD },
    });
    return { user, account, cookie: login.headers["set-cookie"] as string };
}

type Person = Awaited<ReturnType<typeof signedIn>>;

/** Allow on the approval page, and the code the client is sent back with. */
async function approved(
    person: Person,
    clientId: string,
    options: {
        redirectUri?: string;
        kind?: "read" | "manage";
        scope?: string;
        expiry?: string;
    } = {},
) {
    const response = await app.inject({
        method: "POST",
        url: "/api/oauth/authorize",
        headers: { cookie: person.cookie },
        payload: {
            response_type: "code",
            client_id: clientId,
            redirect_uri: options.redirectUri ?? HTTPS_REDIRECT,
            code_challenge: CHALLENGE,
            code_challenge_method: "S256",
            scope: options.scope ?? options.kind ?? "read",
            resource: RESOURCE,
            decision: "allow",
            accountId: person.account.id,
            kind: options.kind ?? "read",
            expiry: options.expiry ?? "1m",
        },
    });
    expect(response.statusCode).toBe(200);
    return new URL(response.json<{ redirect: string }>().redirect).searchParams.get("code")!;
}

const form = (url: string, fields: Record<string, string | undefined>) =>
    app.inject({
        method: "POST",
        url,
        remoteAddress: address,
        headers: {
            "content-type": "application/x-www-form-urlencoded",
            "x-forwarded-for": address,
        },
        payload: new URLSearchParams(
            Object.entries(fields).filter(
                (entry): entry is [string, string] => entry[1] !== undefined,
            ),
        ).toString(),
    });

const exchange = (
    clientId: string,
    code: string,
    overrides: Record<string, string | undefined> = {},
) =>
    form("/oauth/token", {
        grant_type: "authorization_code",
        code,
        code_verifier: VERIFIER,
        client_id: clientId,
        redirect_uri: HTTPS_REDIRECT,
        resource: RESOURCE,
        ...overrides,
    });

const refreshWith = (
    clientId: string,
    refreshToken: string,
    overrides: Record<string, string | undefined> = {},
) =>
    form("/oauth/token", {
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: clientId,
        resource: RESOURCE,
        ...overrides,
    });

type Answer = {
    access_token: string;
    token_type: string;
    expires_in: number;
    refresh_token: string;
    scope: string;
};

async function connected(
    clientId: string,
    code: string,
    overrides: Record<string, string | undefined> = {},
) {
    const response = await exchange(clientId, code, overrides);
    expect(response.statusCode).toBe(200);
    return response.json<Answer>();
}

const mcp = (secret: string) =>
    app.inject({
        method: "POST",
        url: "/mcp",
        headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
            authorization: `Bearer ${secret}`,
        },
        payload: { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
    });

const errorOf = (response: { json: () => unknown }) => (response.json() as { error: string }).error;

describe("POST /oauth/token, authorization_code", () => {
    it("exchanges a code once, for an access token /mcp accepts and a refresh token", async () => {
        const clientId = await registered();
        const person = await signedIn();
        // The app asked for manage; the person allowed read, and read is what it gets.
        const code = await approved(person, clientId, { scope: "manage", kind: "read" });

        const response = await exchange(clientId, code);
        expect(response.statusCode).toBe(200);
        expect(response.headers["cache-control"]).toBe("no-store");
        const answer = response.json<Answer>();
        expect(answer).toEqual({
            access_token: expect.stringMatching(ACCESS),
            token_type: "Bearer",
            expires_in: 3600,
            refresh_token: expect.stringMatching(REFRESH),
            scope: "read",
        });

        const listed = await mcp(answer.access_token);
        expect(listed.statusCode).toBe(200);
        expect(listed.json().result.tools.map((tool: { name: string }) => tool.name)).toContain(
            "list_projects",
        );

        const rows = await prisma.accessToken.findMany({ where: { userId: person.user.id } });
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            source: "oauth",
            clientId,
            clientName: "Desktop Assistant",
            redirectHost: "assistant.example.test",
            kind: "read",
            secretHash: hashOf(answer.access_token),
        });
        expect(await prisma.oAuthCode.count({ where: { userId: person.user.id } })).toBe(0);

        // The log names the connection, never a secret.
        const log = lines.join("");
        expect(log).toContain("oauth connected");
        for (const secret of [
            code,
            answer.access_token,
            answer.refresh_token,
            VERIFIER,
            hashOf(answer.access_token),
        ])
            expect(log).not.toContain(secret);
    });

    // RFC 6749 §4.1.2: a code presented again may have been stolen, so the
    // connection it made ends, as a refresh token's second use ends its own.
    it("a code used twice ends the connection it made", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const code = await approved(person, clientId);
        const answer = await connected(clientId, code);
        const [row] = await prisma.accessToken.findMany({ where: { userId: person.user.id } });

        const again = await exchange(clientId, code);
        expect(again.statusCode).toBe(400);
        expect(again.headers["cache-control"]).toBe("no-store");
        expect(again.json()).toEqual({
            error: "invalid_grant",
            error_description: expect.any(String),
        });
        expect(await prisma.accessToken.count({ where: { userId: person.user.id } })).toBe(0);
        expect((await mcp(answer.access_token)).statusCode).toBe(401);
        expect(errorOf(await refreshWith(clientId, answer.refresh_token))).toBe("invalid_grant");
        // Whoever presents it, with whatever else: holding the code is the sign.
        expect(errorOf(await exchange(clientId, code, { code_verifier: "wrong" }))).toBe(
            "invalid_grant",
        );

        const entries = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
        expect(entries.find((entry) => entry.msg === "oauth code reused")).toMatchObject({
            tokenId: row!.id,
        });
        const log = lines.join("");
        for (const secret of [code, hashOf(code), answer.access_token, answer.refresh_token])
            expect(log).not.toContain(secret);
    });

    it("keeps a used code as its hash, the connection and when, until a few minutes past its expiry", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const code = await approved(person, clientId);
        const issued = await prisma.oAuthCode.findUniqueOrThrow({
            where: { codeHash: hashOf(code) },
        });
        const before = Date.now();
        await connected(clientId, code);
        const [row] = await prisma.accessToken.findMany({ where: { userId: person.user.id } });

        expect(await prisma.oAuthCode.count({ where: { codeHash: hashOf(code) } })).toBe(0);
        const used = await prisma.oAuthUsedCode.findUniqueOrThrow({
            where: { codeHash: hashOf(code) },
        });
        expect(Object.keys(used).sort()).toEqual([
            "accessTokenId",
            "codeHash",
            "expiresAt",
            "usedAt",
        ]);
        expect(used.accessTokenId).toBe(row!.id);
        expect(used.usedAt.getTime()).toBeGreaterThanOrEqual(before - 1_000);
        expect(used.expiresAt.getTime()).toBe(issued.expiresAt.getTime() + 5 * 60_000);
    });

    it("two exchanges of one code at once make at most one connection, and end it", async () => {
        const clientId = await registered();
        const person = await signedIn();
        for (let round = 0; round < 5; round++) {
            const code = await approved(person, clientId);
            const responses = await Promise.all([
                exchange(clientId, code),
                exchange(clientId, code),
            ]);
            expect(responses.map((response) => response.statusCode).sort()).toEqual([200, 400]);
            const won = responses.find((response) => response.statusCode === 200)!.json<Answer>();
            expect((await mcp(won.access_token)).statusCode).toBe(401);
            expect(await prisma.accessToken.count({ where: { userId: person.user.id } })).toBe(0);
        }
    });

    it("forgets a used code a few minutes past its expiry", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const answer = await connected(clientId, await approved(person, clientId));
        const [row] = await prisma.accessToken.findMany({ where: { userId: person.user.id } });
        // Made already past its time rather than by moving the clock, which would
        // sweep the codes of the tests running beside this file too.
        await prisma.oAuthUsedCode.create({
            data: {
                codeHash: hashOf("at_oac_long-used"),
                accessTokenId: row!.id,
                usedAt: new Date(Date.now() - 10 * 60_000),
                expiresAt: new Date(Date.now() - 1_000),
            },
        });
        // Any exchange sweeps, even one that is itself refused.
        expect((await exchange(clientId, "at_oac_unknown")).statusCode).toBe(400);
        expect(
            await prisma.oAuthUsedCode.findUnique({
                where: { codeHash: hashOf("at_oac_long-used") },
            }),
        ).toBeNull();
        // So presenting it now ends nothing: it is a code like any unknown one.
        expect(errorOf(await exchange(clientId, "at_oac_long-used"))).toBe("invalid_grant");
        expect((await mcp(answer.access_token)).statusCode).toBe(200);
    });

    it("gives manage when manage was allowed", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const answer = await connected(
            clientId,
            await approved(person, clientId, { scope: "read manage", kind: "manage" }),
        );
        expect(answer.scope).toBe("manage");
    });

    it("refuses a code after 60 seconds", async () => {
        const clientId = await registered();
        const person = await signedIn();
        // Codes issued 40 and 61 seconds ago, made directly rather than by moving
        // the clock: an exchange deletes every expired code, so a clock moved on
        // here would delete the codes of the tests running beside this file.
        // The approval tests hold that a code is issued to expire in 60 seconds.
        // The one in time has 20 seconds to spare, so a slow run cannot expire it.
        const issued = async (code: string, secondsAgo: number) => {
            await prisma.oAuthCode.create({
                data: {
                    codeHash: hashOf(code),
                    userId: person.user.id,
                    accountId: person.account.id,
                    clientId,
                    clientName: "Desktop Assistant",
                    redirectUri: HTTPS_REDIRECT,
                    codeChallenge: CHALLENGE,
                    kind: "read",
                    expiry: "1m",
                    expiresAt: new Date(Date.now() - secondsAgo * 1_000 + 60_000),
                },
            });
            return code;
        };
        const inTime = await issued("at_oac_issued-40-seconds-ago", 40);
        const late = await issued("at_oac_issued-61-seconds-ago", 61);

        expect((await exchange(clientId, inTime)).statusCode).toBe(200);
        const response = await exchange(clientId, late);
        expect(response.statusCode).toBe(400);
        expect(errorOf(response)).toBe("invalid_grant");
    });

    it("deletes every expired code on an exchange, those never exchanged too", async () => {
        const clientId = await registered();
        const person = await signedIn();
        // Made already expired rather than by moving the clock, which would sweep
        // the codes of the tests running beside this file too.
        const forgotten = await prisma.oAuthCode.create({
            data: {
                codeHash: hashOf("at_oac_forgotten"),
                userId: person.user.id,
                accountId: person.account.id,
                clientId,
                clientName: "Desktop Assistant",
                redirectUri: HTTPS_REDIRECT,
                codeChallenge: CHALLENGE,
                kind: "read",
                expiry: "1m",
                expiresAt: new Date(Date.now() - 1_000),
            },
        });
        // Any exchange sweeps, even one that is itself refused.
        expect((await exchange(clientId, "at_oac_unknown")).statusCode).toBe(400);
        expect(await prisma.oAuthCode.findUnique({ where: { id: forgotten.id } })).toBeNull();
    });

    // The approval matches a loopback redirect on any port; the exchange still
    // needs the very redirect the code was sent to.
    it("exchanges a code sent to a loopback redirect on a port of its own only with that redirect", async () => {
        const clientId = await registered(["http://127.0.0.1/callback"]);
        const person = await signedIn();
        const onPort = "http://127.0.0.1:53712/callback";
        const code = await approved(person, clientId, { redirectUri: onPort });
        for (const other of ["http://127.0.0.1/callback", "http://127.0.0.1:53713/callback"]) {
            const response = await exchange(clientId, code, { redirect_uri: other });
            expect(response.statusCode, other).toBe(400);
            expect(errorOf(response)).toBe("invalid_grant");
        }
        // A refused exchange spends the code, so a second one is needed.
        const again = await approved(person, clientId, { redirectUri: onPort });
        await connected(clientId, again, { redirect_uri: onPort });
    });

    it("refuses a wrong verifier, another client's code, another redirect and another resource", async () => {
        const second = "https://assistant.example.test/other/callback";
        const clientId = await registered([HTTPS_REDIRECT, second]);
        const otherClient = await registered([HTTPS_REDIRECT], "Other Assistant");
        const person = await signedIn();

        for (const overrides of [
            { code_verifier: `${VERIFIER.slice(0, -1)}l` },
            { code_verifier: "too-short" },
            { client_id: otherClient },
            { redirect_uri: second },
            { redirect_uri: `${HTTPS_REDIRECT}?more=1` },
        ]) {
            const code = await approved(person, clientId);
            const response = await exchange(clientId, code, overrides);
            expect(response.statusCode, JSON.stringify(overrides)).toBe(400);
            expect(errorOf(response)).toBe("invalid_grant");
            // A code tried wrongly is spent: whoever tried it may have stolen it.
            expect((await exchange(clientId, code)).statusCode).toBe(400);
        }

        for (const resource of [
            undefined,
            `${APP_URL}/`,
            `${RESOURCE}/`,
            "https://elsewhere.example.test/mcp",
        ]) {
            const code = await approved(person, clientId);
            const response = await exchange(clientId, code, { resource });
            expect(response.statusCode).toBe(400);
            expect(errorOf(response)).toBe("invalid_request");
        }

        const code = await approved(person, clientId);
        expect(errorOf(await exchange(clientId, code, { code_verifier: undefined }))).toBe(
            "invalid_request",
        );
        expect(errorOf(await exchange(clientId, code, { redirect_uri: undefined }))).toBe(
            "invalid_request",
        );
        expect(errorOf(await exchange(clientId, code, { client_id: undefined }))).toBe(
            "invalid_client",
        );
        expect(errorOf(await exchange(clientId, "at_oac_unknown"))).toBe("invalid_grant");
        expect(errorOf(await exchange(clientId, code, { grant_type: "password" }))).toBe(
            "unsupported_grant_type",
        );
        expect(errorOf(await exchange(clientId, code, { grant_type: undefined }))).toBe(
            "invalid_request",
        );
        expect(await prisma.accessToken.count({ where: { userId: person.user.id } })).toBe(0);
    });

    it("refuses a connection once its owner's switch is turned off", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const answer = await connected(clientId, await approved(person, clientId));
        const pending = await approved(person, clientId);

        await prisma.membership.update({
            where: { userId_accountId: { userId: person.user.id, accountId: person.account.id } },
            data: { tokensAllowed: false },
        });
        expect((await mcp(answer.access_token)).statusCode).toBe(401);
        expect(errorOf(await refreshWith(clientId, answer.refresh_token))).toBe("invalid_grant");
        // Nor can a code approved before the switch went off still become one.
        expect(errorOf(await exchange(clientId, pending))).toBe("invalid_grant");
    });

    it("connecting the same app again replaces its connection", async () => {
        // An app on this computer registers afresh, and listens on a new port, each time.
        const firstClient = await registered([LOCAL_REDIRECT]);
        const secondRedirect = "http://127.0.0.1:41022/callback";
        const secondClient = await registered([secondRedirect]);
        const otherApp = await registered([LOCAL_REDIRECT], "Other Assistant");
        const person = await signedIn();

        const first = await connected(
            firstClient,
            await approved(person, firstClient, { redirectUri: LOCAL_REDIRECT }),
            { redirect_uri: LOCAL_REDIRECT },
        );
        const other = await connected(
            otherApp,
            await approved(person, otherApp, { redirectUri: LOCAL_REDIRECT }),
            { redirect_uri: LOCAL_REDIRECT },
        );
        const second = await connected(
            secondClient,
            await approved(person, secondClient, { redirectUri: secondRedirect }),
            { redirect_uri: secondRedirect },
        );

        const rows = await prisma.accessToken.findMany({
            where: { userId: person.user.id },
            orderBy: { createdAt: "asc" },
        });
        expect(rows.map((row) => [row.clientName, row.clientId, row.redirectHost])).toEqual([
            ["Other Assistant", otherApp, "127.0.0.1"],
            ["Desktop Assistant", secondClient, "127.0.0.1"],
        ]);
        expect((await mcp(first.access_token)).statusCode).toBe(401);
        expect(errorOf(await refreshWith(firstClient, first.refresh_token))).toBe("invalid_grant");
        expect((await mcp(second.access_token)).statusCode).toBe(200);
        expect((await mcp(other.access_token)).statusCode).toBe(200);
    });
});

describe("POST /oauth/token, refresh_token", () => {
    it("rotates the refresh token, and the old access token stops working", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const first = await connected(
            clientId,
            await approved(person, clientId, { kind: "manage" }),
        );
        const [row] = await prisma.accessToken.findMany({ where: { userId: person.user.id } });

        const response = await refreshWith(clientId, first.refresh_token);
        expect(response.statusCode).toBe(200);
        expect(response.headers["cache-control"]).toBe("no-store");
        const second = response.json<Answer>();
        expect(second).toEqual({
            access_token: expect.stringMatching(ACCESS),
            token_type: "Bearer",
            expires_in: 3600,
            refresh_token: expect.stringMatching(REFRESH),
            scope: "manage",
        });
        expect(second.access_token).not.toBe(first.access_token);
        expect(second.refresh_token).not.toBe(first.refresh_token);

        expect((await mcp(first.access_token)).statusCode).toBe(401);
        expect((await mcp(second.access_token)).statusCode).toBe(200);
        // The same connection, carrying on: one row, one live refresh secret.
        expect(
            await prisma.accessToken.findMany({
                where: { userId: person.user.id },
                select: { id: true },
            }),
        ).toEqual([{ id: row!.id }]);
        expect(
            await prisma.oAuthRefreshToken.count({
                where: { accessTokenId: row!.id, usedAt: null },
            }),
        ).toBe(1);

        // Without a resource is allowed; another resource, or another client, is not.
        expect(
            errorOf(
                await refreshWith(clientId, second.refresh_token, {
                    resource: "https://elsewhere.example.test/mcp",
                }),
            ),
        ).toBe("invalid_request");
        const otherClient = await registered([HTTPS_REDIRECT], "Other Assistant");
        expect(errorOf(await refreshWith(otherClient, second.refresh_token))).toBe("invalid_grant");
        expect(
            errorOf(await refreshWith(clientId, second.refresh_token, { client_id: undefined })),
        ).toBe("invalid_client");
        expect(errorOf(await refreshWith(clientId, "at_ort_unknown"))).toBe("invalid_grant");
        expect(
            (await refreshWith(clientId, second.refresh_token, { resource: undefined })).statusCode,
        ).toBe(200);
    });

    it("never lets an access token outlive its connection", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const answer = await connected(clientId, await approved(person, clientId));
        // The connection ends in 20 minutes: the next access token ends with it.
        await prisma.accessToken.updateMany({
            where: { userId: person.user.id },
            data: { expiresAt: new Date(Date.now() + 20 * 60_000) },
        });
        const response = await refreshWith(clientId, answer.refresh_token);
        expect(response.statusCode).toBe(200);
        const { expires_in } = response.json<Answer>();
        expect(expires_in).toBeLessThanOrEqual(20 * 60);
        expect(expires_in).toBeGreaterThan(20 * 60 - 10);

        // And once it has ended, it refreshes no more.
        await prisma.accessToken.updateMany({
            where: { userId: person.user.id },
            data: { expiresAt: new Date(Date.now() - 1000) },
        });
        expect(errorOf(await refreshWith(clientId, response.json<Answer>().refresh_token))).toBe(
            "invalid_grant",
        );
    });

    it("a refresh token used twice ends the connection", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const first = await connected(clientId, await approved(person, clientId));
        const [row] = await prisma.accessToken.findMany({ where: { userId: person.user.id } });
        const second = (await refreshWith(clientId, first.refresh_token)).json<Answer>();

        const reused = await refreshWith(clientId, first.refresh_token);
        expect(reused.statusCode).toBe(400);
        expect(errorOf(reused)).toBe("invalid_grant");
        // The newer secrets, issued in good faith, end with it.
        expect(errorOf(await refreshWith(clientId, second.refresh_token))).toBe("invalid_grant");
        expect((await mcp(second.access_token)).statusCode).toBe(401);
        expect(await prisma.accessToken.count({ where: { id: row!.id } })).toBe(0);

        const entries = lines.map((line) => JSON.parse(line) as Record<string, unknown>);
        expect(entries.find((entry) => entry.msg === "oauth refresh reused")).toMatchObject({
            tokenId: row!.id,
        });
        const log = lines.join("");
        for (const secret of [
            first.refresh_token,
            second.refresh_token,
            first.access_token,
            second.access_token,
        ])
            expect(log).not.toContain(secret);
    });

    it("two refreshes with one token at once leave at most one live refresh token", async () => {
        const clientId = await registered();
        const person = await signedIn();
        // Again and again, so the two meet in each order the database allows.
        for (let round = 0; round < 5; round++) {
            const answer = await connected(clientId, await approved(person, clientId));
            const [row] = await prisma.accessToken.findMany({ where: { userId: person.user.id } });

            const responses = await Promise.all([
                refreshWith(clientId, answer.refresh_token),
                refreshWith(clientId, answer.refresh_token),
            ]);
            const statuses = responses.map((response) => response.statusCode).sort();
            // Exactly one rotates; the other is a reuse, and ends the connection.
            expect(statuses).toEqual([200, 400]);
            expect(errorOf(responses.find((response) => response.statusCode === 400)!)).toBe(
                "invalid_grant",
            );
            expect(
                await prisma.oAuthRefreshToken.count({
                    where: { accessTokenId: row!.id, usedAt: null },
                }),
            ).toBeLessThanOrEqual(1);
            expect(await prisma.accessToken.count({ where: { id: row!.id } })).toBe(0);
            const won = responses.find((response) => response.statusCode === 200)!.json<Answer>();
            expect((await mcp(won.access_token)).statusCode).toBe(401);
            expect(errorOf(await refreshWith(clientId, won.refresh_token))).toBe("invalid_grant");
        }
    });
});

describe("POST /oauth/revoke", () => {
    it("a revoked connection refuses its access and refresh tokens", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const revokeBy = [
            async (answer: Answer) =>
                form("/oauth/revoke", {
                    token: answer.access_token,
                    token_type_hint: "access_token",
                }),
            async (answer: Answer) =>
                form("/oauth/revoke", { token: answer.refresh_token, client_id: clientId }),
            async () => {
                const [row] = await prisma.accessToken.findMany({
                    where: { userId: person.user.id },
                });
                return app.inject({
                    method: "DELETE",
                    url: `/api/accounts/${person.account.id}/tokens/${row!.id}`,
                    headers: { cookie: person.cookie },
                });
            },
        ];
        for (const revoke of revokeBy) {
            const answer = await connected(clientId, await approved(person, clientId));
            expect((await mcp(answer.access_token)).statusCode).toBe(200);
            expect([200, 204]).toContain((await revoke(answer)).statusCode);
            expect((await mcp(answer.access_token)).statusCode).toBe(401);
            expect(errorOf(await refreshWith(clientId, answer.refresh_token))).toBe(
                "invalid_grant",
            );
            expect(await prisma.accessToken.count({ where: { userId: person.user.id } })).toBe(0);
        }
    });

    it("answers 200 for a token it does not know, and leaves a pasted token alone", async () => {
        const person = await signedIn();
        const made = await app.inject({
            method: "POST",
            url: `/api/accounts/${person.account.id}/tokens`,
            headers: { cookie: person.cookie },
            payload: { name: "Laptop", kind: "read", expiry: "1w" },
        });
        const pasted = made.json<{ secret: string }>().secret;
        for (const token of ["at_oat_unknown", "at_ort_unknown", "anything", pasted]) {
            const response = await form("/oauth/revoke", { token });
            expect(response.statusCode).toBe(200);
        }
        expect((await mcp(pasted)).statusCode).toBe(200);
        expect(errorOf(await form("/oauth/revoke", {}))).toBe("invalid_request");
    });

    it("allows 1,200 revocations a minute per address", async () => {
        for (let i = 0; i < 1_200; i++)
            expect((await form("/oauth/revoke", { token: `at_ort_unknown-${i}` })).statusCode).toBe(
                200,
            );
        const limited = await form("/oauth/revoke", { token: "at_ort_one-more" });
        expect(limited.statusCode).toBe(429);
        expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
        expect(limited.headers["cache-control"]).toBe("no-store");
        expect(errorOf(limited)).toBe("too_many_requests");
        // Counted apart from the token endpoint's own budget for the address.
        expect((await form("/oauth/token", { grant_type: "password" })).statusCode).toBe(400);
        address = "198.51.100.250";
        expect((await form("/oauth/revoke", { token: "at_ort_one-more" })).statusCode).toBe(200);
    });
});

// RFC 6749 §3.1 and §3.2: a parameter is sent at most once. Read last-wins, a
// second code or resource could slip past what the first was checked as.
describe("a parameter sent twice", () => {
    const twice = (url: string, body: string) =>
        app.inject({
            method: "POST",
            url,
            remoteAddress: address,
            headers: {
                "content-type": "application/x-www-form-urlencoded",
                "x-forwarded-for": address,
            },
            payload: body,
        });

    it("is refused at the token endpoint with invalid_request, whichever it is", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const code = await approved(person, clientId);
        const fields = new URLSearchParams({
            grant_type: "authorization_code",
            code,
            code_verifier: VERIFIER,
            client_id: clientId,
            redirect_uri: HTTPS_REDIRECT,
            resource: RESOURCE,
        });
        for (const name of ["code", "resource", "grant_type", "client_id"]) {
            const response = await twice(
                "/oauth/token",
                `${fields}&${name}=${encodeURIComponent(fields.get(name)!)}`,
            );
            expect(response.statusCode, name).toBe(400);
            expect(response.headers["cache-control"]).toBe("no-store");
            expect(response.json()).toEqual({
                error: "invalid_request",
                error_description: `${name} was sent more than once.`,
            });
        }
        // Refused before the code was looked at, so it is still good.
        await connected(clientId, code);
    });

    it("is refused at the revocation endpoint, and revokes nothing", async () => {
        const clientId = await registered();
        const person = await signedIn();
        const answer = await connected(clientId, await approved(person, clientId));
        const response = await twice(
            "/oauth/revoke",
            new URLSearchParams([
                ["token", answer.access_token],
                ["token", "at_oat_unknown"],
            ]).toString(),
        );
        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({
            error: "invalid_request",
            error_description: "token was sent more than once.",
        });
        expect((await mcp(answer.access_token)).statusCode).toBe(200);
    });
});

describe("the token endpoint's limits", () => {
    // A metadata document's client_id is a public address, so a limit on it
    // would be one budget that anyone could use up for everyone using that app.
    it("never counts a client_id as one budget", async () => {
        for (let i = 0; i < 61; i++) {
            address = `198.18.2.${i}`;
            const response = await form("/oauth/token", {
                grant_type: "authorization_code",
                client_id: "https://busy.example.test/client.json",
                code: `at_oac_code-${i}`,
            });
            expect(response.statusCode).toBe(400);
        }
    });

    it("allows 60 requests a minute per code, from whatever addresses", async () => {
        const code = (value: string) => ({
            grant_type: "authorization_code",
            client_id: "https://busy.example.test/client.json",
            code: value,
        });
        for (let i = 0; i < 60; i++) {
            address = `198.18.0.${i}`;
            expect((await form("/oauth/token", code("at_oac_one-busy-code"))).statusCode).toBe(400);
        }
        address = "198.18.1.1";
        const limited = await form("/oauth/token", code("at_oac_one-busy-code"));
        expect(limited.statusCode).toBe(429);
        expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
        expect(limited.headers["cache-control"]).toBe("no-store");
        // Another code, for the same app from the same address, is counted on its own.
        expect((await form("/oauth/token", code("at_oac_another-code"))).statusCode).toBe(400);
    });

    it("allows 60 requests a minute per refresh token, from whatever addresses", async () => {
        const refreshing = (value: string) => ({
            grant_type: "refresh_token",
            client_id: "https://busy.example.test/client.json",
            refresh_token: value,
        });
        for (let i = 0; i < 60; i++) {
            address = `198.18.3.${i}`;
            expect(
                (await form("/oauth/token", refreshing("at_ort_one-busy-token"))).statusCode,
            ).toBe(400);
        }
        address = "198.18.4.1";
        const limited = await form("/oauth/token", refreshing("at_ort_one-busy-token"));
        expect(limited.statusCode).toBe(429);
        expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
        expect((await form("/oauth/token", refreshing("at_ort_another-token"))).statusCode).toBe(
            400,
        );
    });

    it("allows 1,200 requests a minute per address, whatever they carry", async () => {
        for (let i = 0; i < 1_200; i++) {
            const fields =
                i % 2 === 0
                    ? { grant_type: "password" }
                    : {
                          grant_type: "authorization_code",
                          client_id: "c",
                          code: `at_oac_address-${i}`,
                      };
            expect((await form("/oauth/token", fields)).statusCode).toBe(400);
        }
        const limited = await form("/oauth/token", {
            grant_type: "authorization_code",
            client_id: "c",
            code: "at_oac_a-fresh-code",
        });
        expect(limited.statusCode).toBe(429);
        expect(Number(limited.headers["retry-after"])).toBeGreaterThan(0);
        expect(limited.headers["cache-control"]).toBe("no-store");
    });
});
