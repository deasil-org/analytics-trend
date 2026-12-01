import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { atLeast, isRole, type Role } from "../accounts/access.ts";
import { prisma } from "../db.ts";
import type { Refused } from "../i18n/locale.ts";
import { MAX_TOKENS } from "../product-limits.ts";

// Personal access tokens. A token is one member in one account,
// and reaches that account's projects through /mcp and nowhere else. The
// secret is shown once; only its SHA-256 is kept, which is enough for a
// random 256-bit value and makes a lookup one indexed equality.

export const TOKEN_PREFIX = "at_pat_";
// A connection (an AI assistant that signed in) is the same row with source
// "oauth": its access secret lasts an hour and is replaced from a refresh secret.
export const OAUTH_ACCESS_PREFIX = "at_oat_";
export const OAUTH_REFRESH_PREFIX = "at_ort_";
export const ACCESS_TOKEN_MS = 3_600_000;
export const TOKEN_KINDS = ["read", "manage"] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];
// In days, so every expiry is a fixed length; the page shows the exact date.
export const EXPIRIES = { "1w": 7, "2w": 14, "1m": 30, "6m": 182 } as const;
export type ExpiryChoice = keyof typeof EXPIRIES;
export type TokenSource = "pasted" | "oauth";
export { MAX_TOKENS };
const MAX_NAME = 60;
const SECRET_BYTES = 32;
// 32 bytes in base64url, unpadded. A secret is its own prefix and this, so a
// prefix of another length would still be checked right.
const ENCODED_LENGTH = Math.ceil((SECRET_BYTES * 4) / 3);
const DAY_MS = 86_400_000;
// lastUsedAt is a hint for the list, not an audit trail, so a busy client
// does not write a row on every call.
const TOUCH_EVERY_MS = 60_000;

export type Caller = { tokenId: string; userId: string; accountId: string; kind: TokenKind };

export type TokenView = {
    id: string;
    name: string;
    kind: TokenKind;
    last4: string;
    source: TokenSource;
    expiresAt: string;
    lastUsedAt: string | null;
    createdAt: string;
    expired: boolean;
};

type TokenRow = {
    id: string;
    name: string;
    kind: string;
    last4: string;
    source: string;
    expiresAt: Date;
    lastUsedAt: Date | null;
    createdAt: Date;
};

/** An Admin may always use tokens; anyone else once an Admin allowed them. */
export function mayUseTokens(membership: { role: Role; tokensAllowed: boolean }): boolean {
    return membership.role === "admin" || membership.tokensAllowed;
}

export const hashOf = (secret: string) => createHash("sha256").update(secret).digest("hex");

function viewOf(row: TokenRow, now: Date): TokenView {
    return {
        id: row.id,
        name: row.name,
        kind: row.kind as TokenKind,
        last4: row.last4,
        source: row.source === "oauth" ? "oauth" : "pasted",
        expiresAt: row.expiresAt.toISOString(),
        lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
        expired: row.expiresAt <= now,
    };
}

type Db = Pick<typeof prisma, "membership">;

async function membershipOf(userId: string, accountId: string, db: Db = prisma) {
    const row = await db.membership.findUnique({
        where: { userId_accountId: { userId, accountId } },
        select: { role: true, tokensAllowed: true },
    });
    return row && isRole(row.role) ? { role: row.role, tokensAllowed: row.tokensAllowed } : null;
}

type Created =
    | { ok: true; token: TokenView; secret: string }
    | ({ ok: false; status: 400 | 403 } & Refused);

type Refusal = { ok: false; status: 400 | 403 } & Refused;

/** Whether this member may make a token or connection of this kind in this account. */
export async function checkMayCreate(
    userId: string,
    accountId: string,
    kind: unknown,
    db: Db = prisma,
): Promise<{ ok: true; kind: TokenKind } | Refusal> {
    const membership = await membershipOf(userId, accountId, db);
    if (!membership || !mayUseTokens(membership)) {
        return { ok: false, status: 403, error: "tokensNotAllowed" };
    }
    if (!(TOKEN_KINDS as readonly unknown[]).includes(kind)) {
        return { ok: false, status: 400, error: "tokenKind" };
    }
    if (kind === "manage" && !atLeast(membership.role, "write")) {
        return { ok: false, status: 403, error: "manageTokenRole" };
    }
    return { ok: true, kind: kind as TokenKind };
}

export const newSecret = (prefix: string) =>
    `${prefix}${randomBytes(SECRET_BYTES).toString("base64url")}`;

/** An access token lasts an hour, and never past the end of its connection. */
export const accessExpiryFor = (now: Date, connectionEnd: Date) =>
    new Date(Math.min(now.getTime() + ACCESS_TOKEN_MS, connectionEnd.getTime()));

export async function createToken(input: {
    userId: string;
    accountId: string;
    name: unknown;
    kind: unknown;
    expiry: unknown;
    now: Date;
}): Promise<Created> {
    const may = await checkMayCreate(input.userId, input.accountId, input.kind);
    if (!may.ok) return may;
    const kind = may.kind;
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (name.length === 0 || name.length > MAX_NAME) {
        return { ok: false, status: 400, error: "nameLength", params: { max: MAX_NAME } };
    }
    if (typeof input.expiry !== "string" || !Object.hasOwn(EXPIRIES, input.expiry)) {
        return { ok: false, status: 400, error: "tokenExpiry" };
    }
    const days = EXPIRIES[input.expiry as keyof typeof EXPIRIES];
    if (
        (await prisma.accessToken.count({
            where: { userId: input.userId, accountId: input.accountId },
        })) >= MAX_TOKENS
    ) {
        return { ok: false, status: 400, error: "maxTokens", params: { max: MAX_TOKENS } };
    }

    const secret = newSecret(TOKEN_PREFIX);
    const row = await prisma.accessToken.create({
        data: {
            userId: input.userId,
            accountId: input.accountId,
            name,
            kind,
            secretHash: hashOf(secret),
            last4: secret.slice(-4),
            expiresAt: new Date(input.now.getTime() + days * DAY_MS),
            createdAt: input.now,
        },
    });
    return { ok: true, token: viewOf(row, input.now), secret };
}

type ConnectionInput = {
    userId: string;
    accountId: string;
    kind: TokenKind;
    expiry: ExpiryChoice;
    clientId: string;
    clientName: string;
    redirectHost: string;
    now: Date;
};
type Connected = {
    ok: true;
    tokenId: string;
    access: string;
    refresh: string;
    accessExpiresAt: Date;
};

/**
 * Signing in made a connection: one row that stands for the assistant, the
 * access secret it uses now, and the refresh secret that gets the next. The
 * same app signing in again replaces its earlier connection.
 */
export async function createConnection(input: ConnectionInput): Promise<Connected | Refusal> {
    return prisma.$transaction((tx) => connectWithin(tx, input));
}

/**
 * createConnection inside a transaction the caller holds, so the code
 * exchange spends its code and makes the connection as one. Every refusal is
 * decided before anything is written: a transaction commits on a return, so a
 * refusal after the earlier connection's delete would have committed the
 * delete and left the person with neither.
 */
export async function connectWithin(
    tx: Prisma.TransactionClient,
    input: ConnectionInput,
): Promise<Connected | Refusal> {
    // Locks this member's row first, so two sign-ins for one member in one
    // account run one after the other: the replace and the count cannot race.
    await tx.$queryRaw`SELECT "userId" FROM "Membership" WHERE "userId" = ${input.userId} AND "accountId" = ${input.accountId} FOR UPDATE`;
    const may = await checkMayCreate(input.userId, input.accountId, input.kind, tx);
    if (!may.ok) return may;
    // The same app's earlier connection is replaced, so it does not count, as
    // in the approval's own check.
    const same = {
        userId: input.userId,
        accountId: input.accountId,
        source: "oauth",
        clientName: input.clientName,
        redirectHost: input.redirectHost,
    };
    const all = await tx.accessToken.count({
        where: { userId: input.userId, accountId: input.accountId },
    });
    const replaced = await tx.accessToken.count({ where: same });
    if (all - replaced >= MAX_TOKENS)
        return { ok: false, status: 400, error: "maxTokens", params: { max: MAX_TOKENS } };

    await tx.accessToken.deleteMany({ where: same });
    const access = newSecret(OAUTH_ACCESS_PREFIX);
    const refresh = newSecret(OAUTH_REFRESH_PREFIX);
    const expiresAt = new Date(input.now.getTime() + EXPIRIES[input.expiry] * DAY_MS);
    const accessExpiresAt = accessExpiryFor(input.now, expiresAt);
    const row = await tx.accessToken.create({
        data: {
            userId: input.userId,
            accountId: input.accountId,
            name: input.clientName.slice(0, MAX_NAME),
            kind: may.kind,
            secretHash: hashOf(access),
            last4: "",
            source: "oauth",
            clientId: input.clientId,
            clientName: input.clientName,
            redirectHost: input.redirectHost,
            expiresAt,
            accessExpiresAt,
            createdAt: input.now,
        },
    });
    await tx.oAuthRefreshToken.create({
        data: { accessTokenId: row.id, secretHash: hashOf(refresh), createdAt: input.now },
    });
    return { ok: true, tokenId: row.id, access, refresh, accessExpiresAt };
}

/**
 * The caller a secret stands for, or null. Checked on every call: an expired
 * token, or one whose owner may no longer use tokens, stands for nobody.
 */
export async function resolveToken(secret: string, now: Date): Promise<Caller | null> {
    const oauth = secret.startsWith(OAUTH_ACCESS_PREFIX);
    if (!(oauth || secret.startsWith(TOKEN_PREFIX))) return null;
    if (secret.length !== (oauth ? OAUTH_ACCESS_PREFIX : TOKEN_PREFIX).length + ENCODED_LENGTH)
        return null;
    const row = await prisma.accessToken.findUnique({
        where: { secretHash: hashOf(secret) },
        select: {
            id: true,
            userId: true,
            accountId: true,
            kind: true,
            expiresAt: true,
            source: true,
            accessExpiresAt: true,
            membership: { select: { role: true, tokensAllowed: true } },
        },
    });
    if (!row || row.expiresAt <= now || !isRole(row.membership.role)) return null;
    // The prefix must agree with the row: an at_oat_ secret is only ever a
    // connection's current access token, an at_pat_ one only a pasted token.
    if (oauth) {
        if (row.source !== "oauth" || !row.accessExpiresAt || row.accessExpiresAt <= now)
            return null;
    } else if (row.source !== "pasted") {
        return null;
    }
    if (!mayUseTokens({ role: row.membership.role, tokensAllowed: row.membership.tokensAllowed }))
        return null;

    await prisma.accessToken.updateMany({
        where: {
            id: row.id,
            OR: [
                { lastUsedAt: null },
                { lastUsedAt: { lt: new Date(now.getTime() - TOUCH_EVERY_MS) } },
            ],
        },
        data: { lastUsedAt: now },
    });
    return {
        tokenId: row.id,
        userId: row.userId,
        accountId: row.accountId,
        kind: row.kind as TokenKind,
    };
}

/** The caller's own tokens, and for an Admin everyone else's in the account. */
export async function listTokens(
    accountId: string,
    userId: string,
    isAdmin: boolean,
): Promise<{ own: TokenView[]; members: (TokenView & { email: string })[] }> {
    const now = new Date();
    const rows = await prisma.accessToken.findMany({
        where: isAdmin ? { accountId } : { accountId, userId },
        select: {
            id: true,
            userId: true,
            name: true,
            kind: true,
            last4: true,
            source: true,
            expiresAt: true,
            lastUsedAt: true,
            createdAt: true,
            membership: { select: { user: { select: { email: true } } } },
        },
        orderBy: { createdAt: "asc" },
    });
    return {
        own: rows.filter((row) => row.userId === userId).map((row) => viewOf(row, now)),
        members: rows
            .filter((row) => row.userId !== userId)
            .map((row) => ({ ...viewOf(row, now), email: row.membership.user.email })),
    };
}

/**
 * Its owner, or an Admin, revokes a token. Answers what it was, for the log,
 * or null for anyone else, or a token that is not there.
 */
export async function revokeToken(
    accountId: string,
    byUserId: string,
    byIsAdmin: boolean,
    tokenId: string,
): Promise<{ kind: TokenKind; expiresAt: string } | null> {
    const where = byIsAdmin
        ? { id: tokenId, accountId }
        : { id: tokenId, accountId, userId: byUserId };
    const token = await prisma.accessToken.findFirst({
        where,
        select: { kind: true, expiresAt: true },
    });
    if (!token) return null;
    const deleted = await prisma.accessToken.deleteMany({ where });
    return deleted.count > 0
        ? { kind: token.kind as TokenKind, expiresAt: token.expiresAt.toISOString() }
        : null;
}
