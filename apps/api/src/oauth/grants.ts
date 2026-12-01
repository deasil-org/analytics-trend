import type { FastifyBaseLogger } from "fastify";
import { isRole } from "../accounts/access.ts";
import { prisma } from "../db.ts";
import {
    OAUTH_ACCESS_PREFIX,
    OAUTH_REFRESH_PREFIX,
    accessExpiryFor,
    connectWithin,
    hashOf,
    mayUseTokens,
    newSecret,
    type ExpiryChoice,
    type TokenKind,
} from "../tokens/tokens.ts";
import { USED_CODE_GRACE_MS, redirectHostOf, sweepExpiredCodes } from "./authorize.ts";
import { resourceOf } from "./metadata.ts";
import { text } from "./params.ts";
import { verifyPkce } from "./pkce.ts";

// The token endpoint's two grants: a code becomes a
// connection, and a refresh secret becomes the connection's next access and
// refresh secrets. Every error is a code for the client's software and words
// for its developer (RFC 6749 §5.2), so it stays English.

type GrantCode = "invalid_request" | "invalid_grant" | "unsupported_grant_type" | "invalid_client";
export type GrantError = { error: GrantCode; error_description: string };
export type TokenAnswer = {
    access_token: string;
    token_type: "Bearer";
    expires_in: number;
    refresh_token: string;
    scope: TokenKind;
};
type Log = Pick<FastifyBaseLogger, "info" | "warn">;

export const grantError = (code: GrantCode, description: string): GrantError => ({
    error: code,
    error_description: description,
});

const answerOf = (
    access: string,
    refresh: string,
    accessExpiresAt: Date,
    kind: TokenKind,
    now: Date,
): TokenAnswer => ({
    access_token: access,
    token_type: "Bearer",
    expires_in: Math.max(0, Math.floor((accessExpiresAt.getTime() - now.getTime()) / 1000)),
    refresh_token: refresh,
    scope: kind,
});

const REFUSED_CONNECTION: Record<string, string> = {
    tokensNotAllowed:
        "The person who approved this may no longer use access tokens in this account.",
    manageTokenRole: "The person who approved this may no longer give manage access.",
    maxTokens: "The account already has as many tokens as it allows for this person.",
};

const UNKNOWN_CODE = "The code is unknown, used or expired.";

/**
 * A code presented that is no longer waiting to be exchanged. One used within
 * the last few minutes may have been stolen, whoever presents it now, so the
 * connection its first use made ends (RFC 6749 §4.1.2), as a refresh token's
 * second use ends its own. The answer is the same either way.
 */
async function presentedAgain(codeHash: string, log?: Log): Promise<GrantError> {
    const used = await prisma.oAuthUsedCode.findUnique({
        where: { codeHash },
        select: { accessTokenId: true },
    });
    if (used) {
        const tokenId = used.accessTokenId;
        // deleteMany, as a revoke or another copy may have ended it a moment before.
        if (tokenId)
            await prisma.accessToken.deleteMany({ where: { id: tokenId, source: "oauth" } });
        log?.warn({ tokenId }, "oauth code reused");
    }
    return grantError("invalid_grant", UNKNOWN_CODE);
}

/**
 * The authorization_code grant. The code is taken before anything else is
 * checked, so it is used once, whatever the outcome: a wrong verifier or
 * another client's id means someone else may hold it. Taking it leaves its
 * hash behind as a used code, which the connection, once made, is written to.
 */
export async function exchangeCode(
    params: {
        code?: unknown;
        code_verifier?: unknown;
        client_id?: unknown;
        redirect_uri?: unknown;
        resource?: unknown;
    },
    appUrl: string,
    now: Date,
    log?: Log,
): Promise<TokenAnswer | GrantError> {
    const clientId = text(params.client_id);
    if (!clientId) return grantError("invalid_client", "client_id is required.");
    const code = text(params.code);
    const verifier = text(params.code_verifier);
    const redirectUri = text(params.redirect_uri);
    if (!code || !verifier || !redirectUri)
        return grantError("invalid_request", "code, code_verifier and redirect_uri are required.");
    if (params.resource !== resourceOf(appUrl))
        return grantError("invalid_request", `resource must be ${resourceOf(appUrl)}.`);

    await sweepExpiredCodes(now);
    const codeHash = hashOf(code);
    const row = await prisma.oAuthCode.findUnique({ where: { codeHash } });
    if (!row) return presentedAgain(codeHash, log);

    // Known by the host as the approval page showed it, so connecting the same
    // app again replaces this connection, as the approval's limit check expects.
    const redirectHost = redirectHostOf(row.redirectUri);
    const made = await prisma.$transaction(async (tx) => {
        // The member's row first, as removing the member locks it before their
        // codes: an exchange racing a removal waits rather than deadlocks. Two
        // exchanges of one code meet here too, and the second, once the first is
        // done, finds the code gone and its used code in its place.
        await tx.$queryRaw`SELECT "userId" FROM "Membership" WHERE "userId" = ${row.userId} AND "accountId" = ${row.accountId} FOR UPDATE`;
        const taken = await tx.oAuthCode.deleteMany({ where: { codeHash } });
        if (taken.count !== 1) return "taken" as const;
        // An expired code is of no more use to anyone, nor worth remembering.
        if (row.expiresAt <= now) return grantError("invalid_grant", UNKNOWN_CODE);
        await tx.oAuthUsedCode.create({
            data: {
                codeHash,
                usedAt: now,
                expiresAt: new Date(row.expiresAt.getTime() + USED_CODE_GRACE_MS),
            },
        });

        // Refused from here on, the code stays spent: the transaction commits.
        if (row.clientId !== clientId)
            return grantError("invalid_grant", "The code was issued to another client.");
        if (row.redirectUri !== redirectUri)
            return grantError(
                "invalid_grant",
                "redirect_uri is not the one the code was issued for.",
            );
        if (!verifyPkce(verifier, row.codeChallenge))
            return grantError("invalid_grant", "code_verifier does not match the code_challenge.");
        const connection = await connectWithin(tx, {
            userId: row.userId,
            accountId: row.accountId,
            kind: row.kind as TokenKind,
            expiry: row.expiry as ExpiryChoice,
            clientId: row.clientId,
            clientName: row.clientName,
            redirectHost,
            now,
        });
        if (!connection.ok)
            return grantError(
                "invalid_grant",
                REFUSED_CONNECTION[connection.error] ?? "This connection is no longer allowed.",
            );
        await tx.oAuthUsedCode.update({
            where: { codeHash },
            data: { accessTokenId: connection.tokenId },
        });
        return connection;
    });
    if (made === "taken") return presentedAgain(codeHash, log);
    if ("error" in made) return made;
    log?.info(
        {
            tokenId: made.tokenId,
            userId: row.userId,
            accountId: row.accountId,
            clientName: row.clientName,
            redirectHost,
            kind: row.kind,
            expiry: row.expiry,
        },
        "oauth connected",
    );
    // The kind the person allowed, which may be less than the app asked for.
    return answerOf(made.access, made.refresh, made.accessExpiresAt, row.kind as TokenKind, now);
}

const REUSED = "This refresh token was already used, so the connection has ended. Sign in again.";

/**
 * The refresh_token grant. Each refresh secret is used once: the next one
 * replaces it, with a new access secret. One presented again, after it was
 * used, may have been stolen, so the whole connection ends.
 */
export async function refresh(
    params: { refresh_token?: unknown; client_id?: unknown; resource?: unknown },
    appUrl: string,
    now: Date,
    log?: Log,
): Promise<TokenAnswer | GrantError> {
    const clientId = text(params.client_id);
    if (!clientId) return grantError("invalid_client", "client_id is required.");
    const secret = text(params.refresh_token);
    if (!secret) return grantError("invalid_request", "refresh_token is required.");
    if (params.resource !== undefined && params.resource !== resourceOf(appUrl)) {
        return grantError("invalid_request", `resource must be ${resourceOf(appUrl)}.`);
    }
    if (!secret.startsWith(OAUTH_REFRESH_PREFIX))
        return grantError("invalid_grant", "The refresh token is unknown.");

    const row = await prisma.oAuthRefreshToken.findUnique({
        where: { secretHash: hashOf(secret) },
        select: {
            id: true,
            usedAt: true,
            accessToken: {
                select: {
                    id: true,
                    clientId: true,
                    kind: true,
                    expiresAt: true,
                    membership: { select: { role: true, tokensAllowed: true } },
                },
            },
        },
    });
    if (!row) return grantError("invalid_grant", "The refresh token is unknown.");
    const connection = row.accessToken;
    if (connection.clientId !== clientId)
        return grantError("invalid_grant", "The refresh token was issued to another client.");

    const reused = async () => {
        // deleteMany, as a third copy may have ended it a moment before.
        await prisma.accessToken.deleteMany({ where: { id: connection.id } });
        log?.warn({ tokenId: connection.id }, "oauth refresh reused");
        return grantError("invalid_grant", REUSED);
    };
    if (row.usedAt) return reused();

    const { role, tokensAllowed } = connection.membership;
    if (connection.expiresAt <= now || !isRole(role) || !mayUseTokens({ role, tokensAllowed })) {
        return grantError(
            "invalid_grant",
            "The connection has ended, or is no longer allowed. Sign in again.",
        );
    }

    const access = newSecret(OAUTH_ACCESS_PREFIX);
    const next = newSecret(OAUTH_REFRESH_PREFIX);
    const accessExpiresAt = accessExpiryFor(now, connection.expiresAt);
    const outcome = await prisma.$transaction(async (tx) => {
        // The connection's row first, as deleting it locks it before its refresh
        // rows: a refresh racing a revoke waits rather than deadlocks. Two
        // refreshes with one secret meet here; the second waits for the first.
        const locked = await tx.$queryRaw<
            { id: string }[]
        >`SELECT "id" FROM "AccessToken" WHERE "id" = ${connection.id} FOR UPDATE`;
        if (locked.length === 0) return "gone" as const;
        // The one condition the rotation rests on: only a secret not yet used is
        // claimed, so only one refresh can ever make the next secret.
        const claimed = await tx.oAuthRefreshToken.updateMany({
            where: { id: row.id, usedAt: null },
            data: { usedAt: now },
        });
        if (claimed.count !== 1) return "reused" as const;
        await tx.accessToken.update({
            where: { id: connection.id },
            data: { secretHash: hashOf(access), accessExpiresAt },
        });
        await tx.oAuthRefreshToken.create({
            data: { accessTokenId: connection.id, secretHash: hashOf(next), createdAt: now },
        });
        return "rotated" as const;
    });
    if (outcome === "reused") return reused();
    if (outcome === "gone")
        return grantError("invalid_grant", "The connection has ended. Sign in again.");
    return answerOf(access, next, accessExpiresAt, connection.kind as TokenKind, now);
}

/**
 * Revocation (RFC 7009): either of a connection's secrets ends it. Anything
 * else, a pasted token among them, is left alone; the answer is the same, so
 * it says nothing about which secrets exist.
 */
export async function revoke(token: string, log?: Log): Promise<void> {
    let tokenId: string | null = null;
    if (token.startsWith(OAUTH_ACCESS_PREFIX)) {
        const row = await prisma.accessToken.findUnique({
            where: { secretHash: hashOf(token) },
            select: { id: true, source: true },
        });
        if (row?.source === "oauth") tokenId = row.id;
    } else if (token.startsWith(OAUTH_REFRESH_PREFIX)) {
        const row = await prisma.oAuthRefreshToken.findUnique({
            where: { secretHash: hashOf(token) },
            select: { accessTokenId: true },
        });
        tokenId = row?.accessTokenId ?? null;
    }
    if (!tokenId) return;
    const deleted = await prisma.accessToken.deleteMany({
        where: { id: tokenId, source: "oauth" },
    });
    if (deleted.count > 0) log?.info({ tokenId }, "oauth revoked");
}
