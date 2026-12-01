import { createHash } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import {
    MAX_TOKENS,
    accessExpiryFor,
    createConnection,
    createToken,
    hashOf,
    listTokens,
    mayUseTokens,
    resolveToken,
    revokeToken,
} from "./tokens.ts";

// Personal access tokens: only for a member an Admin
// allowed, or an Admin; stored as a hash; expiring within 6 months at most.

const DOMAIN = "@tokens.test";
const ACCOUNT = "vitest-tokens";
const NOW = new Date("2026-10-10T12:00:00.000Z");
const DAY = 86_400_000;

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

async function setUp() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const person = async (name: string, role: "read" | "write" | "admin", tokensAllowed = false) =>
        (
            await prisma.user.create({
                data: {
                    email: `${name}${DOMAIN}`,
                    passwordHash: "x",
                    memberships: { create: { accountId: account.id, role, tokensAllowed } },
                },
            })
        ).id;
    return {
        accountId: account.id,
        admin: await person("admin", "admin"),
        writer: await person("writer", "write", true),
        reader: await person("reader", "read", true),
        stranger: await person("stranger", "write"),
    };
}

const make = (accountId: string, userId: string, overrides: Record<string, unknown> = {}) =>
    createToken({
        accountId,
        userId,
        name: "Laptop",
        kind: "read",
        expiry: "1w",
        now: NOW,
        ...overrides,
    });

describe("mayUseTokens", () => {
    it("is true for an Admin whatever the switch says, and otherwise follows the switch", () => {
        expect(mayUseTokens({ role: "admin", tokensAllowed: false })).toBe(true);
        expect(mayUseTokens({ role: "write", tokensAllowed: true })).toBe(true);
        expect(mayUseTokens({ role: "write", tokensAllowed: false })).toBe(false);
    });
});

describe("createToken", () => {
    it.each([
        ["1w", 7],
        ["2w", 14],
        ["1m", 30],
        ["6m", 182],
    ])("gives %s an expiry %i days out", async (expiry, days) => {
        const { accountId, writer } = await setUp();
        const made = await make(accountId, writer, { expiry });
        expect(made.ok && made.token.expiresAt).toBe(
            new Date(NOW.getTime() + days * DAY).toISOString(),
        );
    });

    it.each(["3w", "never", undefined, "12m"])("refuses an expiry of %s", async (expiry) => {
        const { accountId, writer } = await setUp();
        expect(await make(accountId, writer, { expiry })).toEqual({
            ok: false,
            status: 400,
            error: "tokenExpiry",
        });
    });

    it("returns the secret once and stores only its hash and last four characters", async () => {
        const { accountId, writer } = await setUp();
        const made = await make(accountId, writer);
        if (!made.ok) throw new Error(made.error);
        expect(made.secret).toMatch(/^at_pat_[A-Za-z0-9_-]{43}$/);
        const row = await prisma.accessToken.findUniqueOrThrow({ where: { id: made.token.id } });
        expect(row.secretHash).toBe(createHash("sha256").update(made.secret).digest("hex"));
        expect(row.last4).toBe(made.secret.slice(-4));
        expect(JSON.stringify(row)).not.toContain(made.secret);
        expect(JSON.stringify(made.token)).not.toContain(made.secret);
    });

    it("refuses a member an Admin has not allowed", async () => {
        const { accountId, stranger } = await setUp();
        expect(await make(accountId, stranger)).toEqual({
            ok: false,
            status: 403,
            error: "tokensNotAllowed",
        });
    });

    it("lets an Admin make one without the switch", async () => {
        const { accountId, admin } = await setUp();
        expect((await make(accountId, admin, { kind: "manage" })).ok).toBe(true);
    });

    it("refuses a manage token to a Read member, and gives one to Write", async () => {
        const { accountId, reader, writer } = await setUp();
        expect(await make(accountId, reader, { kind: "manage" })).toEqual({
            ok: false,
            status: 403,
            error: "manageTokenRole",
        });
        expect((await make(accountId, writer, { kind: "manage" })).ok).toBe(true);
    });

    it("refuses a name that is empty or over 60 characters, and an unknown kind", async () => {
        const { accountId, writer } = await setUp();
        expect(await make(accountId, writer, { name: "  " })).toMatchObject({
            ok: false,
            status: 400,
        });
        expect(await make(accountId, writer, { name: "x".repeat(61) })).toMatchObject({
            ok: false,
            status: 400,
        });
        expect(await make(accountId, writer, { kind: "admin" })).toMatchObject({
            ok: false,
            status: 400,
        });
    });

    it("refuses an 11th token, expired ones counting", async () => {
        const { accountId, writer } = await setUp();
        for (let i = 0; i < 10; i++)
            expect((await make(accountId, writer, { name: `t${i}` })).ok).toBe(true);
        expect(await make(accountId, writer, { name: "t10" })).toEqual({
            ok: false,
            status: 400,
            error: "maxTokens",
            params: { max: 10 },
        });
    });
});

describe("resolveToken", () => {
    it("names the caller for a good token", async () => {
        const { accountId, writer } = await setUp();
        const made = await make(accountId, writer, { kind: "manage" });
        if (!made.ok) throw new Error(made.error);
        expect(await resolveToken(made.secret, NOW)).toEqual({
            tokenId: made.token.id,
            userId: writer,
            accountId,
            kind: "manage",
        });
    });

    it("refuses an expired token, a malformed one and an unknown one", async () => {
        const { accountId, writer } = await setUp();
        const made = await make(accountId, writer);
        if (!made.ok) throw new Error(made.error);
        expect(await resolveToken(made.secret, new Date(NOW.getTime() + 8 * DAY))).toBeNull();
        expect(await resolveToken(made.secret.replace("at_pat_", "wk_pat_"), NOW)).toBeNull();
        expect(await resolveToken("at_pat_short", NOW)).toBeNull();
        expect(await resolveToken(`at_pat_${"A".repeat(43)}`, NOW)).toBeNull();
    });

    it("refuses a token once its owner may no longer use tokens", async () => {
        const { accountId, writer } = await setUp();
        const made = await make(accountId, writer);
        if (!made.ok) throw new Error(made.error);
        await prisma.membership.update({
            where: { userId_accountId: { userId: writer, accountId } },
            data: { tokensAllowed: false },
        });
        expect(await resolveToken(made.secret, NOW)).toBeNull();
    });

    it("writes lastUsedAt at most once a minute", async () => {
        const { accountId, writer } = await setUp();
        const made = await make(accountId, writer);
        if (!made.ok) throw new Error(made.error);
        const lastUsed = async () =>
            (
                await prisma.accessToken.findUniqueOrThrow({ where: { id: made.token.id } })
            ).lastUsedAt?.toISOString();

        await resolveToken(made.secret, NOW);
        expect(await lastUsed()).toBe(NOW.toISOString());
        await resolveToken(made.secret, new Date(NOW.getTime() + 30_000));
        expect(await lastUsed()).toBe(NOW.toISOString());
        const later = new Date(NOW.getTime() + 61_000);
        await resolveToken(made.secret, later);
        expect(await lastUsed()).toBe(later.toISOString());
    });
});

describe("listTokens and revokeToken", () => {
    it("shows a member their own, and an Admin everyone's, without secrets", async () => {
        const { accountId, writer, reader, admin } = await setUp();
        await make(accountId, writer, { name: "Writer's" });
        await make(accountId, reader, { name: "Reader's" });

        const mine = await listTokens(accountId, writer, false);
        expect(mine.own.map((token) => token.name)).toEqual(["Writer's"]);
        expect(mine.members).toEqual([]);

        const all = await listTokens(accountId, admin, true);
        expect(all.own).toEqual([]);
        expect(all.members.map((token) => [token.name, token.email]).sort()).toEqual([
            ["Reader's", `reader${DOMAIN}`],
            ["Writer's", `writer${DOMAIN}`],
        ]);
    });

    it("marks an expired token", async () => {
        const { accountId, writer } = await setUp();
        await make(accountId, writer, { now: new Date(Date.now() - 8 * DAY) });
        expect((await listTokens(accountId, writer, false)).own[0]?.expired).toBe(true);
    });

    it("lets the owner and an Admin revoke a token, and nobody else", async () => {
        const { accountId, writer, reader, admin } = await setUp();
        const first = await make(accountId, writer);
        const second = await make(accountId, writer, { name: "Second" });
        if (!first.ok || !second.ok) throw new Error("not made");

        expect(await revokeToken(accountId, reader, false, first.token.id)).toBeNull();
        expect(await revokeToken(accountId, writer, false, first.token.id)).toEqual({
            kind: "read",
            expiresAt: first.token.expiresAt,
        });
        expect(await revokeToken(accountId, admin, true, second.token.id)).toMatchObject({
            kind: "read",
        });
        expect(await prisma.accessToken.count({ where: { accountId } })).toBe(0);
    });

    it("deletes a member's tokens with their membership", async () => {
        const { accountId, writer } = await setUp();
        await make(accountId, writer);
        await prisma.membership.delete({
            where: { userId_accountId: { userId: writer, accountId } },
        });
        expect(await prisma.accessToken.count({ where: { accountId } })).toBe(0);
    });
});

describe("connections", () => {
    const connect = (accountId: string, userId: string, overrides: Record<string, unknown> = {}) =>
        createConnection({
            accountId,
            userId,
            kind: "read",
            expiry: "1m",
            clientId: "client-1",
            clientName: "Claude",
            redirectHost: "claude.ai",
            now: NOW,
            ...overrides,
        } as Parameters<typeof createConnection>[0]);
    const okOf = async (promise: ReturnType<typeof connect>) => {
        const made = await promise;
        if (!made.ok) throw new Error(made.error);
        return made;
    };

    it("resolves a connection's access token to its owner, as a pasted one", async () => {
        const { accountId, writer } = await setUp();
        const made = await okOf(connect(accountId, writer));
        expect(made.access).toMatch(/^at_oat_[A-Za-z0-9_-]{43}$/);
        expect(made.refresh).toMatch(/^at_ort_[A-Za-z0-9_-]{43}$/);
        expect(await resolveToken(made.access, NOW)).toEqual({
            tokenId: made.tokenId,
            userId: writer,
            accountId,
            kind: "read",
        });
    });

    it("stops resolving an access token after its hour, while the connection lasts", async () => {
        const { accountId, writer } = await setUp();
        const made = await okOf(connect(accountId, writer));
        expect(made.accessExpiresAt.toISOString()).toBe(
            new Date(NOW.getTime() + 3_600_000).toISOString(),
        );
        expect(await resolveToken(made.access, new Date(NOW.getTime() + 3_599_000))).not.toBeNull();
        expect(await resolveToken(made.access, new Date(NOW.getTime() + 3_600_000))).toBeNull();
        const row = await prisma.accessToken.findUniqueOrThrow({ where: { id: made.tokenId } });
        expect(row.expiresAt.getTime()).toBe(NOW.getTime() + 30 * DAY);
    });

    it("never issues an access token that outlives its connection", async () => {
        const { accountId, writer } = await setUp();
        const made = await okOf(connect(accountId, writer, { expiry: "1w" }));
        const row = await prisma.accessToken.findUniqueOrThrow({ where: { id: made.tokenId } });
        expect(row.accessExpiresAt!.getTime()).toBeLessThanOrEqual(row.expiresAt.getTime());
        // A 1w connection whose end is in 10 minutes gets an access token that ends with it.
        const end = new Date(NOW.getTime() + 600_000);
        expect(accessExpiryFor(NOW, end)).toEqual(end);
        expect(accessExpiryFor(NOW, new Date(NOW.getTime() + 7 * DAY)).getTime()).toBe(
            NOW.getTime() + 3_600_000,
        );
    });

    it("replaces the same app's earlier connection in that account, and keeps a different host's", async () => {
        const { accountId, writer, reader } = await setUp();
        const first = await okOf(connect(accountId, writer));
        const otherHost = await okOf(connect(accountId, writer, { redirectHost: "example.org" }));
        const otherUser = await okOf(connect(accountId, reader));
        const again = await okOf(connect(accountId, writer));
        expect(await prisma.accessToken.findUnique({ where: { id: first.tokenId } })).toBeNull();
        expect(
            await prisma.accessToken.findUnique({ where: { id: otherHost.tokenId } }),
        ).not.toBeNull();
        expect(
            await prisma.accessToken.findUnique({ where: { id: otherUser.tokenId } }),
        ).not.toBeNull();
        expect(
            await prisma.accessToken.findUnique({ where: { id: again.tokenId } }),
        ).not.toBeNull();
        expect(await resolveToken(first.access, NOW)).toBeNull();
    });

    it("leaves one connection when the same app signs in twice at once", async () => {
        const { accountId, writer } = await setUp();
        const results = await Promise.all([
            connect(accountId, writer),
            connect(accountId, writer),
            connect(accountId, writer),
        ]);
        expect(results.every((r) => r.ok)).toBe(true);
        expect(
            await prisma.accessToken.count({
                where: { userId: writer, accountId, source: "oauth", clientName: "Claude" },
            }),
        ).toBe(1);
    });

    it("counts connections toward the ten, and refuses the eleventh", async () => {
        const { accountId, writer } = await setUp();
        for (let i = 0; i < MAX_TOKENS - 1; i++)
            await okOf(connect(accountId, writer, { clientName: `App ${i}` }));
        await make(accountId, writer);
        expect(await connect(accountId, writer, { clientName: "One more" })).toEqual({
            ok: false,
            status: 400,
            error: "maxTokens",
            params: { max: MAX_TOKENS },
        });
        // Replacing an existing app's connection frees its own place.
        await okOf(connect(accountId, writer, { clientName: "App 0" }));
    });

    it("leaves the earlier connection in place when connecting the same app again is refused", async () => {
        const { accountId, writer } = await setUp();
        const earlier = await okOf(connect(accountId, writer));
        // Ten other tokens besides it, more than making them one at a time
        // allows, so that even with the earlier connection replaced it is full.
        await prisma.accessToken.createMany({
            data: Array.from({ length: MAX_TOKENS }, (_, index) => ({
                userId: writer,
                accountId,
                name: `t${index}`,
                kind: "read",
                secretHash: `vitest-tokens-full-${writer}-${index}`,
                last4: "abcd",
                expiresAt: new Date(NOW.getTime() + DAY),
            })),
        });
        expect(await connect(accountId, writer)).toEqual({
            ok: false,
            status: 400,
            error: "maxTokens",
            params: { max: MAX_TOKENS },
        });
        expect(
            await prisma.accessToken.findUnique({ where: { id: earlier.tokenId } }),
        ).not.toBeNull();
        expect(await resolveToken(earlier.access, NOW)).not.toBeNull();
    });

    it("refuses a member without the switch, and manage for a Read member", async () => {
        const { accountId, stranger, reader } = await setUp();
        expect(await connect(accountId, stranger)).toEqual({
            ok: false,
            status: 403,
            error: "tokensNotAllowed",
        });
        expect(await connect(accountId, reader, { kind: "manage" })).toEqual({
            ok: false,
            status: 403,
            error: "manageTokenRole",
        });
        expect(await connect(accountId, reader, { kind: "owner" })).toEqual({
            ok: false,
            status: 400,
            error: "tokenKind",
        });
    });

    it("deleting the connection deletes its refresh tokens", async () => {
        const { accountId, writer } = await setUp();
        const made = await okOf(connect(accountId, writer));
        const refresh = await prisma.oAuthRefreshToken.findUniqueOrThrow({
            where: { secretHash: hashOf(made.refresh) },
        });
        expect(refresh.accessTokenId).toBe(made.tokenId);
        expect(refresh.usedAt).toBeNull();
        await prisma.accessToken.delete({ where: { id: made.tokenId } });
        expect(
            await prisma.oAuthRefreshToken.count({ where: { accessTokenId: made.tokenId } }),
        ).toBe(0);
    });

    it("lists a connection with source oauth and no last four", async () => {
        const { accountId, writer } = await setUp();
        await okOf(connect(accountId, writer, { clientName: "x".repeat(80) }));
        await make(accountId, writer);
        const { own } = await listTokens(accountId, writer, false);
        expect(own.find((t) => t.source === "oauth")).toMatchObject({
            source: "oauth",
            last4: "",
            name: "x".repeat(60),
        });
        expect(own.find((t) => t.source === "pasted")?.last4).toHaveLength(4);
    });

    it("never lets a secret's prefix make it the other kind", async () => {
        const { accountId, writer } = await setUp();
        const made = await okOf(connect(accountId, writer));
        const pasted = await make(accountId, writer);
        if (!pasted.ok) throw new Error(pasted.error);
        // A pasted row whose hash is stored under an oauth-looking secret does not resolve, and the reverse.
        const forgedOat = `at_oat_${"A".repeat(43)}`;
        await prisma.accessToken.update({
            where: { id: pasted.token.id },
            data: { secretHash: hashOf(forgedOat) },
        });
        expect(await resolveToken(forgedOat, NOW)).toBeNull();
        const forgedPat = `at_pat_${"B".repeat(43)}`;
        await prisma.accessToken.update({
            where: { id: made.tokenId },
            data: { secretHash: hashOf(forgedPat) },
        });
        expect(await resolveToken(forgedPat, NOW)).toBeNull();
        // A refresh secret is not an access token.
        const other = await okOf(connect(accountId, writer, { clientName: "Other" }));
        expect(await resolveToken(other.refresh, NOW)).toBeNull();
    });
});
