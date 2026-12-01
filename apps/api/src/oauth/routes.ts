import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { requireSession } from "../accounts/routes.ts";
import { clientIp } from "../collect/client-ip.ts";
import { requestLocale, t, translateError } from "../i18n/locale.ts";
import { createLimiter } from "../mcp/limit.ts";
import { hashOf } from "../tokens/tokens.ts";
import {
    approve,
    checkRequest,
    denied,
    describeRequest,
    redirectHostOf,
    type Checked,
} from "./authorize.ts";
import { registerClient } from "./clients.ts";
import {
    exchangeCode,
    grantError,
    refresh,
    revoke,
    type GrantError,
    type TokenAnswer,
} from "./grants.ts";
import { authorizationServerMetadata, protectedResourceMetadata } from "./metadata.ts";
import { Form, parseForm, text } from "./params.ts";

// Per credential presented, and per address, where a hosted assistant's
// servers speak for many people at once.
const TOKEN_REQUESTS_PER_MINUTE_PER_CREDENTIAL = 60;
const TOKEN_REQUESTS_PER_MINUTE_PER_ADDRESS = 1_200;
// Revocation looks a secret up as the token endpoint does, so an address may
// make as many, counted apart: signing out never spends a sign-in's budget.
const REVOCATIONS_PER_MINUTE_PER_ADDRESS = 1_200;
// The metadata documents change only with a release, and clients fetch them
// at every sign-in.
const METADATA_CACHE = "public, max-age=3600";
// A grant is a few parameters, each well under a kilobyte.
const GRANT_BYTES = 16_384;
// Some assistants register again on every new chat, and many people share
// one hosted assistant's address, so the limit per address is generous and a
// limit on everyone together keeps the table from being filled.
const REGISTRATIONS_PER_HOUR_PER_ADDRESS = 300;
const REGISTRATIONS_PER_HOUR = 2_000;
// A registration is a name and up to ten addresses; anything near this size
// is not one.
const REGISTRATION_BYTES = 16_384;
const APPROVALS_PER_HOUR = 30;
// A decision is a sign-in request's parameters and three choices.
const DECISION_BYTES = 16_384;

/** What a token request is limited by: the hash of the code or refresh token it presents, or null. */
function credentialOf(fields: Record<string, unknown>): string | null {
    const code = fields.grant_type === "authorization_code" ? text(fields.code) : null;
    if (code) return `code:${hashOf(code)}`;
    const refreshToken = fields.grant_type === "refresh_token" ? text(fields.refresh_token) : null;
    return refreshToken ? `refresh:${hashOf(refreshToken)}` : null;
}

/**
 * An OAuth error body (RFC 6749 §5.2, RFC 7591 §3.2.2). Read by a client's
 * developer rather than by the person signing in, so it stays English, as the
 * MCP endpoint's errors do.
 */
export const oauthError = (code: string, description: string) => ({
    error: code,
    error_description: description,
});

// OAuth sign-in for MCP clients. The metadata documents and registration are
// public and need no session; the approval needs the person signed in.
export async function oauthRoutes(app: FastifyInstance, options: { appUrl: string }) {
    const { appUrl } = options;
    const metadata =
        (document: () => object) => async (_request: FastifyRequest, reply: FastifyReply) => {
            reply.header("cache-control", METADATA_CACHE);
            return document();
        };
    const protectedResource = metadata(() => protectedResourceMetadata(appUrl));
    app.get("/.well-known/oauth-protected-resource", protectedResource);
    app.get("/.well-known/oauth-protected-resource/mcp", protectedResource);
    app.get(
        "/.well-known/oauth-authorization-server",
        metadata(() => authorizationServerMetadata(appUrl)),
    );

    // Anyone may register, so registrations are limited per address, as signing
    // in is, and all together. The address is a key in memory and is
    // never logged. An address over its own limit is refused before it counts
    // towards everyone's, so one address cannot use up more than its share.
    const registrationsByAddress = createLimiter({
        limit: REGISTRATIONS_PER_HOUR_PER_ADDRESS,
        windowMs: 60 * 60 * 1000,
    });
    const registrations = createLimiter({
        limit: REGISTRATIONS_PER_HOUR,
        windowMs: 60 * 60 * 1000,
    });
    app.post("/oauth/register", { bodyLimit: REGISTRATION_BYTES }, async (request, reply) => {
        const now = Date.now();
        const fromAddress = registrationsByAddress.take(clientIp(request) ?? "unknown", now);
        const allowed = fromAddress.ok ? registrations.take("all", now) : fromAddress;
        if (!allowed.ok) {
            const which = fromAddress.ok ? "right now" : "from this address";
            return reply
                .code(429)
                .header("retry-after", String(allowed.retryAfterSeconds))
                .send(
                    oauthError(
                        "too_many_requests",
                        `Too many registrations ${which}. Try again in ${allowed.retryAfterSeconds} seconds.`,
                    ),
                );
        }
        const result = await registerClient(request.body);
        if (!result.ok) return reply.code(400).send(oauthError(result.error, result.description));

        const { client } = result;
        // The hosts only: a redirect's path and query are the client's own.
        const redirectHosts = [...new Set(client.redirectUris.map((uri) => new URL(uri).host))];
        request.log.info({ clientName: client.name, redirectHosts }, "oauth client registered");
        return reply.code(201).send({
            client_id: client.clientId,
            client_name: client.name,
            redirect_uris: client.redirectUris,
            token_endpoint_auth_method: "none",
            grant_types: ["authorization_code", "refresh_token"],
            response_types: ["code"],
        });
    });

    // The token and revocation endpoints take form bodies, as OAuth requires
    // (RFC 6749 §4.1.3, RFC 7009 §2.1). The parser is theirs alone: the
    // approval, which a session cookie carries, keeps taking JSON only, so a
    // form on another site cannot post to it without a preflight.
    // Limited per credential presented, the code or the refresh token, and per
    // address. Not per client_id: a metadata document's client_id is a public
    // address, so a limit on it would be one budget anyone could use up for
    // everyone using that app, while only the person holding a credential can
    // spend its budget. The key is the credential's hash, never the credential
    // itself. A request carrying neither is refused anyway, and counts towards
    // its address only.
    const tokenRequestsByCredential = createLimiter({
        limit: TOKEN_REQUESTS_PER_MINUTE_PER_CREDENTIAL,
        windowMs: 60 * 1000,
    });
    const tokenRequestsByAddress = createLimiter({
        limit: TOKEN_REQUESTS_PER_MINUTE_PER_ADDRESS,
        windowMs: 60 * 1000,
    });
    const revocationsByAddress = createLimiter({
        limit: REVOCATIONS_PER_MINUTE_PER_ADDRESS,
        windowMs: 60 * 1000,
    });
    app.register(async (grants) => {
        grants.addContentTypeParser(
            "application/x-www-form-urlencoded",
            { parseAs: "string" },
            (_request, body, done) => {
                done(null, parseForm(body as string));
            },
        );
        // A form, as these endpoints expect, or a JSON object, read as one.
        const formOf = (
            body: unknown,
        ): { fields: Record<string, unknown>; repeated: string | null } => {
            if (body instanceof Form) return body;
            return {
                fields: body && typeof body === "object" ? (body as Record<string, unknown>) : {},
                repeated: null,
            };
        };
        const repeatedError = (name: string) =>
            grantError("invalid_request", `${name} was sent more than once.`);

        grants.post("/oauth/token", { bodyLimit: GRANT_BYTES }, async (request, reply) => {
            // Nothing the endpoint answers may be kept by a cache (RFC 6749 §5.1).
            reply.header("cache-control", "no-store");
            const { fields, repeated } = formOf(request.body);
            const now = Date.now();
            const fromAddress = tokenRequestsByAddress.take(clientIp(request) ?? "unknown", now);
            const credential = credentialOf(fields);
            const allowed =
                fromAddress.ok && credential
                    ? tokenRequestsByCredential.take(credential, now)
                    : fromAddress;
            if (!allowed.ok) {
                const which = fromAddress.ok ? "with this credential" : "from this address";
                return reply
                    .code(429)
                    .header("retry-after", String(allowed.retryAfterSeconds))
                    .send(
                        oauthError(
                            "too_many_requests",
                            `Too many token requests ${which}. Try again in ${allowed.retryAfterSeconds} seconds.`,
                        ),
                    );
            }
            if (repeated) return reply.code(400).send(repeatedError(repeated));
            let answer: TokenAnswer | GrantError;
            const at = new Date(now);
            if (fields.grant_type === "authorization_code")
                answer = await exchangeCode(fields, appUrl, at, request.log);
            else if (fields.grant_type === "refresh_token")
                answer = await refresh(fields, appUrl, at, request.log);
            else if (fields.grant_type === undefined)
                answer = grantError("invalid_request", "grant_type is required.");
            else
                answer = grantError(
                    "unsupported_grant_type",
                    "grant_type must be authorization_code or refresh_token.",
                );
            if ("error" in answer) return reply.code(400).send(answer);
            return answer;
        });

        grants.post("/oauth/revoke", { bodyLimit: GRANT_BYTES }, async (request, reply) => {
            reply.header("cache-control", "no-store");
            const allowed = revocationsByAddress.take(clientIp(request) ?? "unknown", Date.now());
            if (!allowed.ok) {
                return reply
                    .code(429)
                    .header("retry-after", String(allowed.retryAfterSeconds))
                    .send(
                        oauthError(
                            "too_many_requests",
                            `Too many revocations from this address. Try again in ${allowed.retryAfterSeconds} seconds.`,
                        ),
                    );
            }
            const { fields, repeated } = formOf(request.body);
            if (repeated) return reply.code(400).send(repeatedError(repeated));
            const token = text(fields.token);
            if (!token)
                return reply.code(400).send(grantError("invalid_request", "token is required."));
            await revoke(token, request.log);
            // The same answer for every token, known or not (RFC 7009 §2.2).
            return reply.code(200).send();
        });
    });

    // The approval page's two calls, made by the web server on the signed-in
    // person's behalf. Its address is the same for everyone, so the person is
    // the key. Each call may fetch a client's metadata document, so showing is
    // limited as deciding is: a signed-in person cannot have the server open
    // fetches without end.
    const showings = createLimiter({ limit: APPROVALS_PER_HOUR, windowMs: 60 * 60 * 1000 });
    const decisions = createLimiter({ limit: APPROVALS_PER_HOUR, windowMs: 60 * 60 * 1000 });
    app.register(async (guarded) => {
        requireSession(guarded);

        const limited = (
            limiter: typeof showings,
            request: FastifyRequest,
            reply: FastifyReply,
            userId: string,
        ) => {
            const allowed = limiter.take(userId, Date.now());
            if (allowed.ok) return null;
            return reply
                .code(429)
                .header("retry-after", String(allowed.retryAfterSeconds))
                .send({ error: t(requestLocale(request), "oauthTooMany") });
        };

        // A request the page cannot show: an error to show on it, or the client's
        // own redirect, carrying the error for the client to read.
        const refused = (
            request: FastifyRequest,
            reply: FastifyReply,
            checked: Exclude<Checked, { ok: true }>,
        ) =>
            reply
                .code(400)
                .send(
                    checked.redirect
                        ? { redirect: checked.uri }
                        : { error: t(requestLocale(request), checked.error) },
                );

        guarded.get("/api/oauth/authorize", async (request, reply) => {
            const userId = request.session.get("userId") as string;
            const limit = limited(showings, request, reply, userId);
            if (limit) return limit;
            const checked = await checkRequest(request.query as Record<string, unknown>, appUrl);
            if (!checked.ok) return refused(request, reply, checked);
            return describeRequest(userId, checked);
        });

        guarded.post(
            "/api/oauth/authorize",
            { bodyLimit: DECISION_BYTES },
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const limit = limited(decisions, request, reply, userId);
                if (limit) return limit;
                const body = (request.body ?? {}) as Record<string, unknown>;
                const checked = await checkRequest(body, appUrl);
                if (!checked.ok) return refused(request, reply, checked);
                const clientName = checked.client.name;
                const redirectHost = redirectHostOf(checked.redirectUri);

                if (body.decision === "deny") {
                    request.log.info({ userId, clientName, redirectHost }, "oauth denied");
                    return { redirect: denied(checked) };
                }
                if (body.decision !== "allow")
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "oauthBadRequest") });

                const approved = await approve({
                    userId,
                    checked,
                    accountId: body.accountId,
                    kind: body.kind,
                    expiry: body.expiry,
                    appUrl,
                    now: new Date(),
                });
                if (!approved.ok)
                    return reply
                        .code(approved.status)
                        .send({ error: translateError(requestLocale(request), approved) });
                request.log.info(
                    {
                        userId,
                        accountId: approved.accountId,
                        clientName,
                        redirectHost,
                        kind: approved.kind,
                        expiry: approved.expiry,
                    },
                    "oauth approved",
                );
                return { redirect: approved.redirect };
            },
        );
    });
}
