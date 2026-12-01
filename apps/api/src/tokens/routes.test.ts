import { Writable } from "node:stream";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// The dashboard's side of access tokens: an Admin
// allows them per member, members make and revoke their own, an Admin sees
// and revokes everyone's, and a secret is shown once and never logged.

const DOMAIN = "@token-routes.test";
const ACCOUNT = "vitest-token-routes";
const PASSWORD = "a-long-enough-password";

const lines: string[] = [];
const logStream = new Writable({
    write(chunk, _encoding, done) {
        lines.push(String(chunk));
        done();
    },
});
const app = buildApp({ logStream });

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeEach(async () => {
    await clean();
    lines.length = 0;
});
afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

async function setUp() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const passwordHash = await hashPassword(PASSWORD);
    const ids: Record<string, string> = {};
    const cookies: Record<string, string> = {};
    for (const [who, role, tokensAllowed] of [
        ["admin", "admin", false],
        ["writer", "write", true],
        ["reader", "read", true],
        ["stranger", "write", false],
    ] as const) {
        const user = await prisma.user.create({
            data: {
                email: `${who}${DOMAIN}`,
                passwordHash,
                memberships: { create: { accountId: account.id, role, tokensAllowed } },
            },
        });
        ids[who] = user.id;
        const login = await injectSignIn(app, {
            payload: { email: `${who}${DOMAIN}`, password: PASSWORD },
        });
        cookies[who] = login.headers["set-cookie"] as string;
    }
    const base = `/api/accounts/${account.id}`;
    const call = (
        who: string,
        method: "GET" | "POST" | "PATCH" | "DELETE",
        url: string,
        payload?: object,
    ) =>
        app.inject({
            method,
            url,
            headers: { cookie: cookies[who]! },
            ...(payload ? { payload } : {}),
        });
    const make = (who: string, payload: object = { name: "Laptop", kind: "read", expiry: "1w" }) =>
        call(who, "POST", `${base}/tokens`, payload);
    return { accountId: account.id, ids, base, call, make };
}

describe("the token routes", () => {
    it("tell a member without the switch they may not, and refuse to make one", async () => {
        const { base, call, make } = await setUp();
        expect((await call("stranger", "GET", `${base}/tokens`)).json()).toEqual({
            allowed: false,
            canManage: false,
            own: [],
            members: [],
        });
        const refused = await make("stranger");
        expect(refused.statusCode).toBe(403);
        expect(refused.json().error).toBe(
            "An Admin has not allowed you access tokens in this account.",
        );
    });

    it("let an allowed Read member make a read token and refuse a manage one", async () => {
        const { base, call, make } = await setUp();
        expect((await call("reader", "GET", `${base}/tokens`)).json()).toMatchObject({
            allowed: true,
            canManage: false,
        });
        expect((await make("reader")).statusCode).toBe(201);
        expect(
            (await make("reader", { name: "Writes", kind: "manage", expiry: "1w" })).statusCode,
        ).toBe(403);
    });

    it("show the secret in the answer that made it, and never again", async () => {
        const { base, call, make } = await setUp();
        const made = await make("writer", { name: "Laptop", kind: "manage", expiry: "6m" });
        expect(made.statusCode).toBe(201);
        const { secret, token } = made.json() as {
            secret: string;
            token: { id: string; kind: string };
        };
        expect(secret).toMatch(/^at_pat_/);
        expect(token.kind).toBe("manage");

        const listed = await call("writer", "GET", `${base}/tokens`);
        expect(listed.json()).toMatchObject({
            allowed: true,
            canManage: true,
            own: [{ id: token.id, name: "Laptop" }],
        });
        expect(listed.body).not.toContain(secret);
    });

    it("let an Admin see and revoke another member's token, and a Write member neither", async () => {
        const { base, call, make } = await setUp();
        const { token } = (await make("reader")).json() as { token: { id: string } };

        expect((await call("writer", "GET", `${base}/tokens`)).json().members).toEqual([]);
        expect((await call("writer", "DELETE", `${base}/tokens/${token.id}`)).statusCode).toBe(404);

        const seen = (await call("admin", "GET", `${base}/tokens`)).json();
        expect(seen.members).toMatchObject([{ id: token.id, email: `reader${DOMAIN}` }]);
        expect((await call("admin", "DELETE", `${base}/tokens/${token.id}`)).statusCode).toBe(204);
        expect(await prisma.accessToken.count({ where: { id: token.id } })).toBe(0);
    });

    it("let a member revoke their own", async () => {
        const { base, call, make } = await setUp();
        const { token } = (await make("writer")).json() as { token: { id: string } };
        expect((await call("writer", "DELETE", `${base}/tokens/${token.id}`)).statusCode).toBe(204);
        expect((await call("writer", "DELETE", `${base}/tokens/${token.id}`)).statusCode).toBe(404);
    });

    it("log each token made and revoked by its id, never its secret", async () => {
        const { base, call, make } = await setUp();
        const { token, secret } = (await make("writer")).json() as {
            token: { id: string };
            secret: string;
        };
        await call("writer", "DELETE", `${base}/tokens/${token.id}`);

        const created = lines.find((line) => line.includes('"token created"'));
        const revoked = lines.find((line) => line.includes('"token revoked"'));
        expect(created).toContain(token.id);
        expect(created).toContain('"kind":"read"');
        expect(revoked).toContain(token.id);
        expect(revoked).toContain('"kind":"read"');
        expect(revoked).toContain('"expiresAt":');
        expect(lines.join("")).not.toContain(secret);
        expect(lines.join("")).not.toContain(secret.slice(7, 20));
    });
});

describe("the members' switch", () => {
    it("is set by an Admin, shown in the members list, and deletes the member's tokens when turned off", async () => {
        const { base, call, make, ids } = await setUp();
        await make("writer");
        const off = await call("admin", "PATCH", `${base}/members/${ids.writer}`, {
            tokensAllowed: false,
        });
        expect(off.statusCode).toBe(200);
        expect(off.json()).toMatchObject({ userId: ids.writer, tokensAllowed: false });
        expect(await prisma.accessToken.count({ where: { userId: ids.writer } })).toBe(0);

        await call("admin", "PATCH", `${base}/members/${ids.stranger}`, { tokensAllowed: true });
        const members = (await call("admin", "GET", `${base}/members`)).json().members as {
            email: string;
            tokensAllowed: boolean;
        }[];
        expect(members.find((member) => member.email === `stranger${DOMAIN}`)?.tokensAllowed).toBe(
            true,
        );
        expect((await make("stranger")).statusCode).toBe(201);
    });

    it("deletes a demoted Admin's tokens when their switch is off, and keeps them when it is on", async () => {
        const { base, call, make, ids, accountId } = await setUp();
        const second = await prisma.user.create({
            data: {
                email: `second${DOMAIN}`,
                passwordHash: "x",
                memberships: { create: { accountId, role: "admin" } },
            },
        });
        await prisma.accessToken.create({
            data: {
                userId: second.id,
                accountId,
                name: "t",
                kind: "read",
                secretHash: "h-second",
                last4: "abcd",
                expiresAt: new Date(Date.now() + 86_400_000),
            },
        });
        await make("admin");

        expect(
            (await call("admin", "PATCH", `${base}/members/${second.id}`, { role: "write" }))
                .statusCode,
        ).toBe(200);
        expect(await prisma.accessToken.count({ where: { userId: second.id } })).toBe(0);

        await call("admin", "PATCH", `${base}/members/${second.id}`, { role: "admin" });
        await call("admin", "PATCH", `${base}/members/${second.id}`, { tokensAllowed: true });
        await prisma.accessToken.create({
            data: {
                userId: second.id,
                accountId,
                name: "t",
                kind: "read",
                secretHash: "h-second-2",
                last4: "abcd",
                expiresAt: new Date(Date.now() + 86_400_000),
            },
        });
        await call("admin", "PATCH", `${base}/members/${second.id}`, { role: "read" });
        expect(await prisma.accessToken.count({ where: { userId: second.id } })).toBe(1);
        expect(ids.admin).toBeTruthy();
    });

    it("is refused to anyone but an Admin, and an empty change answers 400", async () => {
        const { base, call, ids } = await setUp();
        expect(
            (
                await call("writer", "PATCH", `${base}/members/${ids.reader}`, {
                    tokensAllowed: true,
                })
            ).statusCode,
        ).toBe(403);
        const empty = await call("admin", "PATCH", `${base}/members/${ids.reader}`, {});
        expect(empty.statusCode).toBe(400);
        expect(empty.json().error).toBe("Send a role or tokensAllowed.");
        expect(
            (
                await call("admin", "PATCH", `${base}/members/${ids.reader}`, {
                    tokensAllowed: "yes",
                })
            ).statusCode,
        ).toBe(400);
    });
});

describe("/api/me", () => {
    it("says whether the caller may use tokens in each account, an Admin always", async () => {
        const { call } = await setUp();
        const meOf = async (who: string) =>
            (await call(who, "GET", "/api/me")).json() as {
                account: { tokensAllowed: boolean };
                accounts: { tokensAllowed: boolean }[];
            };
        expect((await meOf("admin")).account.tokensAllowed).toBe(true);
        expect((await meOf("reader")).account.tokensAllowed).toBe(true);
        expect((await meOf("stranger")).account.tokensAllowed).toBe(false);
        expect((await meOf("stranger")).accounts[0]?.tokensAllowed).toBe(false);
    });
});
