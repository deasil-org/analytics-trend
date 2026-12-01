import { prisma } from "../db.ts";
import { fetchDocument } from "./fetch-document.ts";

// How a client identifies itself: by a client ID
// metadata document, a client_id that is an HTTPS address we fetch, or by an
// id it was given when it registered itself (RFC 7591). There are no
// pre-registered clients. Every client is public: none has a secret.

export type OAuthClientInfo = { clientId: string; name: string; redirectUris: string[] };

const NAME_LENGTH = 100;
const REDIRECTS = 10;
const REDIRECT_LENGTH = 2_048;

// A client's name is shown on the approval page, so it is one line of plain
// text: no control characters, none of the bidirectional marks, overrides and
// isolates that could make it read as something it is not (U+061C, U+200E,
// U+200F, U+202A to U+202E, U+2066 to U+2069), and none of the invisible
// characters that could hide inside a look-alike (U+200B, U+FEFF). Written as
// escapes, so the source holds nothing that cannot be seen.
const UNSHOWABLE = /[\p{Cc}\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u;

/** A client name as it may be shown, or null. */
function clientName(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const name = value.trim();
    const length = [...name].length;
    return length >= 1 && length <= NAME_LENGTH && !UNSHOWABLE.test(name) ? name : null;
}

// What the answer adds to a redirect's query: the code, state and issuer, or
// the error. A redirect already carrying one would send it twice, and which
// of the two a client reads is its own affair.
const ANSWER_PARAMS = ["code", "state", "iss", "error", "error_description"];

/**
 * Where a client may be sent back to: HTTPS anywhere, or plain HTTP to this
 * computer only, for the clients that listen on a local port. Never with a
 * fragment (RFC 6749 §3.1.2), never with a name and password in front of
 * the host, which would make the approval page's "back to" read wrongly, and
 * never with a parameter of the answer's own in its query.
 */
export function allowedRedirect(uri: string): boolean {
    if (uri.includes("#")) return false;
    let url: URL;
    try {
        url = new URL(uri);
    } catch {
        return false;
    }
    if (url.username || url.password) return false;
    if (ANSWER_PARAMS.some((name) => url.searchParams.has(name))) return false;
    if (url.protocol === "https:") return url.hostname !== "";
    if (url.protocol === "http:")
        return (
            url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]"
        );
    return false;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The client a client_id names, or null. An HTTPS id is fetched, and the
 * document must name itself by that same address, so a document copied to
 * another address cannot pass as the original; any other id is one we gave
 * at registration. Whether the redirect a request uses is listed, and allowed,
 * is for the caller to check.
 */
export async function resolveClient(
    clientId: string,
    deps: { fetch?: typeof fetchDocument } = {},
): Promise<OAuthClientInfo | null> {
    if (clientId.startsWith("https:")) {
        const document = await (deps.fetch ?? fetchDocument)(clientId);
        if (!isRecord(document) || document.client_id !== clientId) return null;
        const name = clientName(document.client_name);
        const redirects = document.redirect_uris;
        if (!name || !Array.isArray(redirects) || redirects.length === 0) return null;
        if (!redirects.every((uri): uri is string => typeof uri === "string")) return null;
        return { clientId, name, redirectUris: redirects };
    }
    const row = await prisma.oAuthClient.findUnique({ where: { id: clientId } });
    return row ? { clientId: row.id, name: row.name, redirectUris: row.redirectUris } : null;
}

type RegisterError = "invalid_redirect_uri" | "invalid_client_metadata";
type Refusal = { ok: false; error: RegisterError; description: string };
const refuse = (error: RegisterError, description: string): Refusal => ({
    ok: false,
    error,
    description,
});

/**
 * Dynamic client registration (RFC 7591), for the clients that do not publish
 * a metadata document. The name and the redirects are whatever the caller
 * sent, so both are held to what the approval page can show and where a code
 * may safely be sent.
 */
export async function registerClient(
    body: unknown,
): Promise<{ ok: true; client: OAuthClientInfo } | Refusal> {
    if (!isRecord(body))
        return refuse("invalid_client_metadata", "The request body must be a JSON object.");
    const name = clientName(body.client_name);
    if (!name)
        return refuse(
            "invalid_client_metadata",
            `client_name is required: one line of 1 to ${NAME_LENGTH} characters.`,
        );
    // Every client here is public, so whatever token_endpoint_auth_method was
    // asked for, the client is registered as "none" and the answer says so
    // (RFC 7591 §3.2.1). A client that asked for a secret is given none to send.
    const redirects = body.redirect_uris;
    if (!Array.isArray(redirects) || redirects.length === 0 || redirects.length > REDIRECTS) {
        return refuse(
            "invalid_redirect_uri",
            `redirect_uris must list 1 to ${REDIRECTS} addresses.`,
        );
    }
    for (const uri of redirects) {
        if (typeof uri !== "string" || uri.length > REDIRECT_LENGTH || !allowedRedirect(uri)) {
            return refuse(
                "invalid_redirect_uri",
                `Each redirect URI must be https, or http to localhost, 127.0.0.1 or [::1], without a fragment, and without ${ANSWER_PARAMS.join(", ")} in its query.`,
            );
        }
    }
    const redirectUris = [...new Set(redirects as string[])];
    const row = await prisma.oAuthClient.create({ data: { name, redirectUris } });
    return {
        ok: true,
        client: { clientId: row.id, name: row.name, redirectUris: row.redirectUris },
    };
}
