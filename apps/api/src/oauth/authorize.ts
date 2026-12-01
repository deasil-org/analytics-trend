import { atLeast, membershipsOf } from "../accounts/access.ts";
import { prisma } from "../db.ts";
import type { Refused } from "../i18n/locale.ts";
import {
    EXPIRIES,
    MAX_TOKENS,
    TOKEN_KINDS,
    checkMayCreate,
    hashOf,
    newSecret,
    type ExpiryChoice,
    type TokenKind,
} from "../tokens/tokens.ts";
import { allowedRedirect, resolveClient, type OAuthClientInfo } from "./clients.ts";
import { resourceOf } from "./metadata.ts";
import { text } from "./params.ts";
import { CHALLENGE } from "./pkce.ts";

// The approval. The web's approval page asks the
// API what a client's request is, shows it, and posts the person's decision;
// an Allow becomes a one-use code the client exchanges at the token endpoint.

export const CODE_PREFIX = "at_oac_";
export const CODE_MS = 60_000;
// How long past its own expiry a used code is remembered, so that a second
// use ends the connection its first made. A stolen code is tried at once or
// not at all; after this it is refused as any unknown code is.
export const USED_CODE_GRACE_MS = 5 * 60_000;

/**
 * Deletes every code past its minute, whoever's it is, and every used code
 * past its few minutes more. A code names who approved what, for which
 * account and where, and one never exchanged is of no more use, so the
 * approvals and exchanges that make and spend codes clear away the ones left
 * behind; there is no job to forget to run.
 */
export async function sweepExpiredCodes(now: Date): Promise<void> {
    await prisma.oAuthCode.deleteMany({ where: { expiresAt: { lt: now } } });
    await prisma.oAuthUsedCode.deleteMany({ where: { expiresAt: { lt: now } } });
}

export type AuthorizeParams = {
    response_type: string;
    client_id: string;
    redirect_uri: string;
    code_challenge: string;
    code_challenge_method: string;
    scope?: string;
    state?: string;
    resource: string;
};

type Shown = "oauthInvalidClient" | "oauthInvalidRedirect" | "oauthBadRequest";

export type Checked =
    | {
          ok: true;
          client: OAuthClientInfo;
          redirectUri: string;
          codeChallenge: string;
          scope: TokenKind;
          state: string | null;
      }
    | { ok: false; redirect: false; error: Shown }
    | { ok: false; redirect: true; uri: string };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Whether a redirect goes to the person's own computer, where an app can claim any name. */
export const isLocal = (uri: string) => LOCAL_HOSTS.has(new URL(uri).hostname);

/**
 * The host a redirect sends the person back to, as the page shows it and a
 * connection is known by. An app on this computer picks a new port each time
 * it signs in, so its host is the computer's name alone: otherwise connecting
 * it again would add a connection rather than replace its earlier one.
 */
export const redirectHostOf = (uri: string) => {
    const url = new URL(uri);
    return LOCAL_HOSTS.has(url.hostname) ? url.hostname : url.host;
};

/**
 * The client's own redirect with these parameters added. Appended rather than
 * set through URL, so the client's own query reaches it exactly as it wrote it.
 */
export function redirectWith(uri: string, params: Record<string, string | null>): string {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(params)) if (value !== null) query.set(name, value);
    const separator = !uri.includes("?") ? "?" : uri.endsWith("?") || uri.endsWith("&") ? "" : "&";
    return `${uri}${separator}${query}`;
}

/**
 * Whether a request's redirect is one the client listed. Exactly, except
 * that a plain-http redirect to this computer matches on any port (RFC 8252
 * §7.3, as OAuth 2.1 carries it): an app here listens on whatever port is free
 * when it signs in. Its scheme, host, path and query must still be the ones
 * listed. The code exchange still needs the exact redirect the code was sent to.
 */
export function listedRedirect(listed: string[], redirectUri: string): boolean {
    if (listed.includes(redirectUri)) return true;
    const asked = parsed(redirectUri);
    if (!asked || asked.protocol !== "http:" || !LOCAL_HOSTS.has(asked.hostname)) return false;
    return listed.some((uri) => {
        const each = parsed(uri);
        return (
            each !== null &&
            each.protocol === "http:" &&
            each.hostname === asked.hostname &&
            each.pathname === asked.pathname &&
            each.search === asked.search &&
            each.username === asked.username &&
            each.password === asked.password &&
            each.hash === asked.hash
        );
    });
}

function parsed(uri: string): URL | null {
    try {
        return new URL(uri);
    } catch {
        return null;
    }
}

/**
 * Whether a request may be shown for approval. A client we cannot identify, or
 * a redirect it did not list, is shown on the page and never redirected to
 * (RFC 6749 §4.1.2.1); any other fault goes back to the client to fix.
 */
export async function checkRequest(
    params: Record<string, unknown>,
    appUrl: string,
): Promise<Checked> {
    const clientId = text(params.client_id);
    const redirectUri = text(params.redirect_uri);
    if (!clientId || !redirectUri) return { ok: false, redirect: false, error: "oauthBadRequest" };
    const client = await resolveClient(clientId);
    if (!client) return { ok: false, redirect: false, error: "oauthInvalidClient" };
    // Listed, and somewhere a code may go: a metadata document's list is the
    // stranger's own, and registration's checks never ran on it.
    if (!listedRedirect(client.redirectUris, redirectUri) || !allowedRedirect(redirectUri)) {
        return { ok: false, redirect: false, error: "oauthInvalidRedirect" };
    }

    // Sent back exactly as it came (RFC 6749 §4.1.2), so an empty state too.
    const state = typeof params.state === "string" ? params.state : null;
    const back = (error: string, description: string): Checked => ({
        ok: false,
        redirect: true,
        uri: redirectWith(redirectUri, { error, error_description: description, state }),
    });
    if (params.response_type !== "code")
        return back("unsupported_response_type", "response_type must be code.");
    const codeChallenge = text(params.code_challenge);
    if (!codeChallenge || params.code_challenge_method !== "S256") {
        return back(
            "invalid_request",
            "A code_challenge with code_challenge_method S256 is required.",
        );
    }
    if (!CHALLENGE.test(codeChallenge))
        return back(
            "invalid_request",
            "code_challenge must be the base64url SHA-256 of the verifier.",
        );
    if (params.resource !== resourceOf(appUrl))
        return back("invalid_request", `resource must be ${resourceOf(appUrl)}.`);
    const scope = scopeOf(params.scope);
    if (!scope) return back("invalid_scope", "scope must be read, manage, or both.");
    return { ok: true, client, redirectUri, codeChallenge, scope, state };
}

/**
 * A scope is a space-separated list (RFC 6749 §3.3), read leniently: a run of
 * spaces, or spaces around it, is one separator. A client may ask for
 * both, as some ask for every scope the metadata lists; manage includes read,
 * so asking for it is asking for manage. None asked for is read.
 */
function scopeOf(value: unknown): TokenKind | null {
    if (value === undefined) return "read";
    if (typeof value !== "string" || value.trim() === "") return null;
    const asked = value.trim().split(/\s+/);
    if (!asked.every((each) => (TOKEN_KINDS as readonly string[]).includes(each))) return null;
    return asked.includes("manage") ? "manage" : "read";
}

/** What the approval page shows: the app, where it sends the person back, and their accounts. */
export async function describeRequest(userId: string, checked: Extract<Checked, { ok: true }>) {
    const accounts = await membershipsOf(userId);
    return {
        client: {
            name: checked.client.name,
            host: redirectHostOf(checked.redirectUri),
            local: isLocal(checked.redirectUri),
        },
        scope: checked.scope,
        accounts: accounts.map((account) => ({
            id: account.id,
            name: account.name,
            role: account.role,
            mayUse: account.tokensAllowed,
            canManage: account.tokensAllowed && atLeast(account.role, "write"),
        })),
    };
}

type Approved = {
    ok: true;
    redirect: string;
    accountId: string;
    kind: TokenKind;
    expiry: ExpiryChoice;
};
type Refusal = { ok: false; status: 400 | 403 } & Refused;

/**
 * Allow: the same checks as making a token, then a code that stands for this
 * approval for 60 seconds. Only the code's hash is kept; the code itself is in
 * the redirect and nowhere else.
 */
export async function approve(input: {
    userId: string;
    checked: Extract<Checked, { ok: true }>;
    accountId: unknown;
    kind: unknown;
    expiry: unknown;
    appUrl: string;
    now: Date;
}): Promise<Approved | Refusal> {
    const { userId, checked } = input;
    if (typeof input.accountId !== "string")
        return { ok: false, status: 403, error: "tokensNotAllowed" };
    const accountId = input.accountId;
    const may = await checkMayCreate(userId, accountId, input.kind);
    if (!may.ok) return may;
    if (typeof input.expiry !== "string" || !Object.hasOwn(EXPIRIES, input.expiry)) {
        return { ok: false, status: 400, error: "tokenExpiry" };
    }
    const expiry = input.expiry as ExpiryChoice;

    // This app's earlier connection here is replaced when the code is
    // exchanged, so it does not count against the limit.
    const clientName = checked.client.name;
    const redirectHost = redirectHostOf(checked.redirectUri);
    const [all, same] = await Promise.all([
        prisma.accessToken.count({ where: { userId, accountId } }),
        prisma.accessToken.count({
            where: { userId, accountId, source: "oauth", clientName, redirectHost },
        }),
    ]);
    if (all - same >= MAX_TOKENS)
        return { ok: false, status: 400, error: "maxTokens", params: { max: MAX_TOKENS } };

    await sweepExpiredCodes(input.now);
    const code = newSecret(CODE_PREFIX);
    await prisma.oAuthCode.create({
        data: {
            codeHash: hashOf(code),
            userId,
            accountId,
            clientId: checked.client.clientId,
            clientName,
            redirectUri: checked.redirectUri,
            codeChallenge: checked.codeChallenge,
            kind: may.kind,
            expiry,
            expiresAt: new Date(input.now.getTime() + CODE_MS),
            createdAt: input.now,
        },
    });
    const redirect = redirectWith(checked.redirectUri, {
        code,
        state: checked.state,
        iss: input.appUrl,
    });
    return { ok: true, redirect, accountId, kind: may.kind, expiry };
}

/** Cancel: back to the client with access_denied (RFC 6749 §4.1.2.1). */
export function denied(checked: Extract<Checked, { ok: true }>): string {
    return redirectWith(checked.redirectUri, { error: "access_denied", state: checked.state });
}
