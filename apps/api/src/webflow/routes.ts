import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { clientIp } from "../collect/client-ip.ts";
import { prisma } from "../db.ts";
import { requestLocale, translateError } from "../i18n/locale.ts";
import type { ErrorKey } from "../i18n/messages.ts";
import { createLimiter } from "../mcp/limit.ts";
import { openSecret, sealSecret } from "../two-factor/crypto.ts";
import {
    applyScript,
    authorizedSite,
    ensureRegistered,
    exchangeWebflowCode,
    installedScript,
    removeScript,
    revokeWebflow,
    webflowConfigured,
    WebflowError,
} from "./client.ts";

// Our Webflow app's routes. Someone adding
// AnalyticsTrend to a Webflow site signs in to Webflow, not to us: Webflow
// sends them to /webflow with a code, the web server hands it here, and the
// connection lives in their session. They paste their write key, the script
// goes on the site, and the token is revoked and deleted at once. It is held
// sealed until then, or for an hour, and never logged or sent back
// (privacy promise 1.17).

declare module "@fastify/secure-session" {
    interface SessionData {
        // The Webflow connection this browser is adding the script with.
        webflow: { connectionId: string };
    }
}

export type WebflowRouteOptions = { appUrl: string; fetch?: typeof fetch };

const CONNECTION_MS = 60 * 60_000;
// Callbacks, installs and removals from one address in an hour.
const CALLS_AN_HOUR = 30;
const WRITE_KEY = /^wk_[0-9a-f]{32}$/;

type Code = Extract<ErrorKey, `webflow${string}`>;

function refuse(request: FastifyRequest, reply: FastifyReply, status: number, code: Code) {
    return reply
        .code(status)
        .send({ error: translateError(requestLocale(request), { error: code }), code });
}

const expired = () => new Date(Date.now() - CONNECTION_MS);

// Why a Webflow call failed, for the log: what Webflow answered (its status,
// or how many sites it named), or the kind of error a call that never got an
// answer threw. Never a token, an id or an address.
function logFailure(request: FastifyRequest, error: unknown) {
    const webflow =
        error instanceof WebflowError
            ? error.message
            : error instanceof Error
              ? `webflow unanswered (${error.name})`
              : "webflow unanswered";
    request.log.warn({ webflow }, "webflow call failed");
}

export async function webflowRoutes(app: FastifyInstance, options: WebflowRouteOptions) {
    const fetchImpl = options.fetch ?? fetch;
    const redirectUri = `${options.appUrl}/webflow`;
    // The address is a key in memory only, never logged, as for OAuth sign-ups.
    const calls = createLimiter({ limit: CALLS_AN_HOUR, windowMs: 3_600_000 });
    const limited = (request: FastifyRequest) =>
        !calls.take(clientIp(request) ?? "unknown", Date.now()).ok;

    /** The session's connection, with its token opened, or null once it is gone or an hour old. */
    async function connection(request: FastifyRequest) {
        await prisma.webflowConnection.deleteMany({ where: { createdAt: { lt: expired() } } });
        const id = request.session.get("webflow")?.connectionId;
        const row = id ? await prisma.webflowConnection.findUnique({ where: { id } }) : null;
        if (!row) {
            if (id) request.session.set("webflow", undefined);
            return null;
        }
        return { ...row, token: openSecret(row.sealed) };
    }

    /** Revokes the token and deletes every trace of the connection. */
    async function forget(request: FastifyRequest, id: string, token: string) {
        await prisma.webflowConnection.deleteMany({ where: { id } });
        request.session.set("webflow", undefined);
        await revokeWebflow(token, fetchImpl);
    }

    app.post<{ Body: { code?: unknown; error?: unknown } }>(
        "/api/webflow/callback",
        async (request, reply) => {
            if (!webflowConfigured()) return refuse(request, reply, 503, "webflowOff");
            if (limited(request)) return refuse(request, reply, 429, "webflowRate");
            await prisma.webflowConnection.deleteMany({ where: { createdAt: { lt: expired() } } });
            const code = request.body?.code;
            if (typeof code !== "string" || code === "" || request.body?.error !== undefined)
                return refuse(request, reply, 400, "webflowRefused");

            let token: string;
            try {
                token = await exchangeWebflowCode(code, redirectUri, fetchImpl);
            } catch (error) {
                logFailure(request, error);
                return refuse(
                    request,
                    reply,
                    error instanceof WebflowError && error.kind === "auth" ? 400 : 502,
                    error instanceof WebflowError && error.kind === "auth"
                        ? "webflowRefused"
                        : "webflowFailed",
                );
            }
            let site: { id: string; name: string };
            try {
                site = await authorizedSite(token, fetchImpl);
            } catch (error) {
                logFailure(request, error);
                await revokeWebflow(token, fetchImpl);
                return error instanceof WebflowError && error.kind === "sites"
                    ? refuse(request, reply, 400, "webflowOneSite")
                    : refuse(request, reply, 502, "webflowFailed");
            }
            // One connection per browser: an earlier one it held goes first.
            const earlier = await connection(request);
            if (earlier) await forget(request, earlier.id, earlier.token);
            const row = await prisma.webflowConnection.create({
                data: { sealed: sealSecret(token), siteId: site.id, siteName: site.name },
            });
            request.session.set("webflow", { connectionId: row.id });
            return { site: { name: site.name } };
        },
    );

    app.get("/api/webflow/connection", async (request, reply) => {
        const held = await connection(request);
        if (!held) return refuse(request, reply, 404, "webflowExpired");
        try {
            const installed = await installedScript(held.token, held.siteId, fetchImpl);
            return {
                site: { name: held.siteName },
                installedKey: installed?.key ?? null,
                linkEvents: installed?.linkEvents ?? false,
            };
        } catch (error) {
            logFailure(request, error);
            return refuse(request, reply, 502, "webflowFailed");
        }
    });

    app.post<{ Body: { writeKey?: unknown; linkEvents?: unknown } }>(
        "/api/webflow/connection/install",
        async (request, reply) => {
            if (limited(request)) return refuse(request, reply, 429, "webflowRate");
            const held = await connection(request);
            if (!held) return refuse(request, reply, 404, "webflowExpired");
            const writeKey =
                typeof request.body?.writeKey === "string" ? request.body.writeKey.trim() : "";
            if (!WRITE_KEY.test(writeKey)) return refuse(request, reply, 400, "webflowBadKey");
            const project = await prisma.project.findUnique({
                where: { writeKey },
                select: { kind: true },
            });
            if (!project) return refuse(request, reply, 404, "webflowNoProject");
            if (project.kind !== "web") return refuse(request, reply, 400, "webflowNotWebsite");

            try {
                const scriptId = await ensureRegistered(held.token, held.siteId, fetchImpl);
                await applyScript(held.token, held.siteId, scriptId, writeKey, fetchImpl, {
                    linkEvents: request.body?.linkEvents === true,
                });
            } catch (error) {
                logFailure(request, error);
                // Kept, so the person can try again within the hour.
                return refuse(request, reply, 502, "webflowFailed");
            }
            await forget(request, held.id, held.token);
            return {};
        },
    );

    app.post("/api/webflow/connection/remove", async (request, reply) => {
        if (limited(request)) return refuse(request, reply, 429, "webflowRate");
        const held = await connection(request);
        if (!held) return refuse(request, reply, 404, "webflowExpired");
        try {
            await removeScript(held.token, held.siteId, fetchImpl);
        } catch (error) {
            logFailure(request, error);
            return refuse(request, reply, 502, "webflowFailed");
        }
        await forget(request, held.id, held.token);
        return {};
    });
}
