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
import { dropUnused } from "./sweep.ts";

// Our Webflow app's routes. Someone adding
// AnalyticsTrend to a Webflow site signs in to Webflow, not to us: Webflow
// sends them to /webflow with a code, the web server hands it here, and this
// browser may act on that site for an hour. They paste their write key and the
// script goes on the site. The token stays sealed, one per site, while our
// script is there, so it can be changed or removed and so uninstalling the app
// takes it off; Remove revokes and deletes it, and so does Webflow refusing it
// (sweep.ts). It is never logged or sent back (privacy promise 1.17).

declare module "@fastify/secure-session" {
    interface SessionData {
        // The Webflow site this browser may act on, and since when (ms).
        webflow: { siteId: string; at: number };
    }
}

export type WebflowRouteOptions = { appUrl: string; fetch?: typeof fetch };

// How long a browser may act on a site after Webflow sent it here.
export const SESSION_MS = 60 * 60_000;
// Callbacks, installs and removals from one address in an hour.
const CALLS_AN_HOUR = 30;
const WRITE_KEY = /^wk_[0-9a-f]{32}$/;

type Code = Extract<ErrorKey, `webflow${string}`>;

function refuse(request: FastifyRequest, reply: FastifyReply, status: number, code: Code) {
    return reply
        .code(status)
        .send({ error: translateError(requestLocale(request), { error: code }), code });
}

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

    /** The site this browser may act on, with its token opened, or null once that has lapsed. */
    async function connection(request: FastifyRequest) {
        await dropUnused(fetchImpl);
        const held = request.session.get("webflow");
        const fresh = held && Date.now() - held.at < SESSION_MS;
        const row = fresh
            ? await prisma.webflowSite.findUnique({ where: { siteId: held.siteId } })
            : null;
        if (!row) {
            if (held) request.session.set("webflow", undefined);
            return null;
        }
        return { ...row, token: openSecret(row.sealed) };
    }

    /** Revokes the token and deletes every trace of the site's access. */
    async function forget(request: FastifyRequest, siteId: string, token: string) {
        await prisma.webflowSite.deleteMany({ where: { siteId } });
        request.session.set("webflow", undefined);
        await revokeWebflow(token, fetchImpl);
    }

    app.post<{ Body: { code?: unknown; error?: unknown } }>(
        "/api/webflow/callback",
        async (request, reply) => {
            if (!webflowConfigured()) return refuse(request, reply, 503, "webflowOff");
            if (limited(request)) return refuse(request, reply, 429, "webflowRate");
            await dropUnused(fetchImpl);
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
            // One token per site: the newest replaces the one held, which is
            // revoked, and whether our script is there carries over.
            const earlier = await prisma.webflowSite.findUnique({ where: { siteId: site.id } });
            const now = new Date();
            await prisma.webflowSite.upsert({
                where: { siteId: site.id },
                create: { siteId: site.id, siteName: site.name, sealed: sealSecret(token) },
                update: {
                    siteName: site.name,
                    sealed: sealSecret(token),
                    createdAt: now,
                    checkedAt: now,
                },
            });
            if (earlier) {
                const old = openSecret(earlier.sealed);
                if (old !== token) await revokeWebflow(old, fetchImpl);
            }
            request.session.set("webflow", { siteId: site.id, at: Date.now() });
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
                select: { kind: true, storage: true },
            });
            if (!project) return refuse(request, reply, 404, "webflowNoProject");
            if (project.kind !== "web") return refuse(request, reply, 400, "webflowNotWebsite");

            try {
                const scriptId = await ensureRegistered(held.token, held.siteId, fetchImpl);
                await applyScript(held.token, held.siteId, scriptId, writeKey, fetchImpl, {
                    linkEvents: request.body?.linkEvents === true,
                    // Read at install: after a change of the setting, installing
                    // again from the app carries the new one.
                    storage: project.storage,
                });
            } catch (error) {
                logFailure(request, error);
                return refuse(request, reply, 502, "webflowFailed");
            }
            // Kept while the script is there, so uninstalling the app takes it off.
            await prisma.webflowSite.update({
                where: { siteId: held.siteId },
                data: { installed: true },
            });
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
        await forget(request, held.siteId, held.token);
        return {};
    });
}
