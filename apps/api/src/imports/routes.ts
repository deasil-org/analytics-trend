import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { authorizeCurrent, authorizeProject } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { isoDay } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { requestLocale, translateError, type Params } from "../i18n/locale.ts";
import type { ErrorKey } from "../i18n/messages.ts";
import { createLimiter } from "../mcp/limit.ts";
import { openSecret, sealSecret } from "../two-factor/crypto.ts";
import { FathomError, listFathomSites } from "./fathom.ts";
import { listHostnames } from "./ga4.ts";
import {
    exchangeCode,
    freshTokens,
    googleAuthUrl,
    googleConfigured,
    GoogleError,
    listProperties,
    revokeGoogle,
    type GoogleTokens,
} from "./google.ts";
import { parsePlausible, PLAUSIBLE_MAX_UPLOAD } from "./plausible.ts";
import { firstOwnDay, type ImportSource } from "./spans.ts";
import { deleteImport, foldDays, overlappingAll, writeRows } from "./store.ts";

// The import routes. Admins of a website project connect
// a source, choose what to import and start it; every member sees the list.
// A credential is sealed the moment it arrives and never leaves the server:
// no response or log line carries one (privacy promise 1.6).
//
// The browser never calls the API itself, the web server does, so Google
// returns the person to a web page (/import/google), which hands the code
// and state here.

declare module "@fastify/secure-session" {
    interface SessionData {
        // A Google sign-in for an import, waiting for its callback.
        importGoogle: { state: string; verifier: string; projectId: string };
    }
}

export type ImportRouteOptions = {
    appUrl: string;
    fetch?: typeof fetch;
    // Starts or resumes the job (imports/job.ts); injected by tests.
    run: (importId: string) => Promise<void>;
};

const MAX_IMPORTS = 5;
const STARTS_AN_HOUR = 10;
const DAY_MS = 86_400_000;
const CONNECTING_MS = 60 * 60_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_FIRST_DAY: Record<ImportSource, string> = {
    ga4: "2019-07-01",
    fathom: "2018-01-01",
    plausible: "2018-01-01",
};

type Credential = { kind: "google"; tokens: GoogleTokens } | { kind: "fathom"; token: string };
type Refusal = {
    status: number;
    error: ErrorKey;
    params?: Params;
    extra?: Record<string, unknown>;
};

const userOf = (request: FastifyRequest) => request.session.get("userId") as string;

function refuse(request: FastifyRequest, reply: FastifyReply, refusal: Refusal) {
    return reply.code(refusal.status).send({
        error: translateError(requestLocale(request), {
            error: refusal.error,
            params: refusal.params,
        }),
        ...refusal.extra,
    });
}

/** The day before which imported days must end: yesterday, or the day before the project's own first. */
async function lastImportableDay(projectId: string, now: Date): Promise<Date> {
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const own = await firstOwnDay(projectId);
    return new Date(Math.min(today.getTime() - DAY_MS, own ? own.getTime() - DAY_MS : Infinity));
}

function parseDay(value: unknown): Date | null | undefined {
    if (value === undefined || value === null || value === "") return undefined;
    if (typeof value !== "string" || !DAY.test(value)) return null;
    const day = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(day.getTime()) || isoDay(day) !== value ? null : day;
}

export async function importRoutes(app: FastifyInstance, options: ImportRouteOptions) {
    const fetchImpl = options.fetch ?? fetch;
    const starts = createLimiter({ limit: STARTS_AN_HOUR, windowMs: 3_600_000 });
    const redirectUri = `${options.appUrl}/import/google`;

    // One start or upload at a time per project, so two at once cannot both
    // pass the busy and overlap checks. One API process holds these.
    const locks = new Map<string, Promise<unknown>>();
    function exclusive<T>(projectId: string, work: () => Promise<T>): Promise<T> {
        const before = locks.get(projectId) ?? Promise.resolve();
        const next = before.then(work, work);
        const settled = next.then(
            () => undefined,
            () => undefined,
        );
        locks.set(projectId, settled);
        void settled.then(() => {
            if (locks.get(projectId) === settled) locks.delete(projectId);
        });
        return next;
    }

    app.register(async (guarded) => {
        requireSession(guarded);
        // Plausible's export, as the web server forwards it: the zip's bytes.
        guarded.addContentTypeParser(
            ["application/zip", "application/octet-stream"],
            { parseAs: "buffer", bodyLimit: PLAUSIBLE_MAX_UPLOAD },
            (_request, body, done) => done(null, body),
        );
        // A file over the limit is answered in the reader's words, not Fastify's.
        guarded.setErrorHandler((error, request, reply) => {
            if ((error as { code?: string }).code === "FST_ERR_CTP_BODY_TOO_LARGE")
                return refuse(request, reply, { status: 413, error: "importTooLarge" });
            return reply.send(error);
        });

        // An Admin's website project, or the refusal.
        async function adminWeb(
            request: FastifyRequest<{ Params: { id: string } }>,
            reply: FastifyReply,
        ) {
            const access = await authorizeProject(userOf(request), request.params.id, "admin");
            if (!access.ok) {
                await reply
                    .code(access.status)
                    .send({ error: translateError(requestLocale(request), access) });
                return null;
            }
            if (access.project.kind !== "web") {
                await refuse(request, reply, { status: 400, error: "importWebOnly" });
                return null;
            }
            return access;
        }

        // A new import may begin: fewer than 5 held, none running. A sign-in left
        // unfinished for an hour is dropped first, credential and all, and never
        // counts toward the five.
        async function room(projectId: string): Promise<Refusal | null> {
            await prisma.historyImport.deleteMany({
                where: {
                    projectId,
                    status: "connecting",
                    createdAt: { lt: new Date(Date.now() - CONNECTING_MS) },
                },
            });
            if ((await prisma.historyImport.count({ where: { projectId } })) >= MAX_IMPORTS)
                return { status: 409, error: "importTooMany" };
            return null;
        }
        async function idle(projectId: string): Promise<Refusal | null> {
            const busy = await prisma.historyImport.count({
                where: { projectId, status: { in: ["queued", "running"] } },
            });
            return busy > 0 ? { status: 409, error: "importBusy" } : null;
        }
        function rate(accountId: string): Refusal | null {
            const taken = starts.take(accountId, Date.now());
            return taken.ok ? null : { status: 429, error: "importRate" };
        }

        async function connected(projectId: string, importId: string) {
            const record = await prisma.historyImport.findFirst({
                where: { id: importId, projectId, status: "connecting" },
                include: { credential: true },
            });
            if (!record?.credential) return null;
            return {
                record,
                credential: JSON.parse(openSecret(record.credential.sealed)) as Credential,
            };
        }

        guarded.get<{ Params: { id: string } }>(
            "/api/projects/:id/imports",
            async (request, reply) => {
                const access = await authorizeProject(userOf(request), request.params.id, "read");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                const imports = await prisma.historyImport.findMany({
                    where: { projectId: access.project.id, status: { not: "connecting" } },
                    orderBy: { createdAt: "desc" },
                });
                return {
                    google: googleConfigured(),
                    imports: imports.map((each) => ({
                        id: each.id,
                        source: each.source,
                        status: each.status,
                        label: each.label,
                        hostname: each.hostname,
                        from: each.firstDay ? isoDay(each.firstDay) : null,
                        to: each.lastDay ? isoDay(each.lastDay) : null,
                        progress: each.progress,
                        error: each.error,
                        withheld: each.withheld,
                        truncated: each.truncated,
                        createdAt: each.createdAt.toISOString(),
                    })),
                };
            },
        );

        guarded.post<{ Params: { id: string } }>(
            "/api/projects/:id/imports/google",
            async (request, reply) => {
                const access = await adminWeb(request, reply);
                if (!access) return reply;
                if (!googleConfigured())
                    return refuse(request, reply, { status: 400, error: "importGoogleOff" });
                const refused = await room(access.project.id);
                if (refused) return refuse(request, reply, refused);
                const state = randomBytes(24).toString("base64url");
                const verifier = randomBytes(48).toString("base64url");
                request.session.set("importGoogle", {
                    state,
                    verifier,
                    projectId: access.project.id,
                });
                return { url: googleAuthUrl({ state, verifier, redirectUri }) };
            },
        );

        guarded.post<{ Body: { code?: unknown; state?: unknown; error?: unknown } }>(
            "/api/imports/google/callback",
            async (request, reply) => {
                const waiting = request.session.get("importGoogle");
                request.session.set("importGoogle", undefined);
                const body = request.body ?? {};
                const projectId = waiting?.projectId;
                const denied = {
                    status: 400,
                    error: "importGoogleDenied" as const,
                    extra: projectId ? { projectId } : {},
                };
                // With no sign-in waiting there is no project to act on: the caller must
                // still be an Admin of their current account to be told more.
                if (!waiting) {
                    const current = await authorizeCurrent(
                        userOf(request),
                        request.session.get("accountId"),
                        "admin",
                    );
                    if (!current.ok)
                        return reply
                            .code(current.status)
                            .send({ error: translateError(requestLocale(request), current) });
                    return refuse(request, reply, denied);
                }
                if (
                    typeof body.state !== "string" ||
                    body.state !== waiting.state ||
                    typeof body.code !== "string" ||
                    body.error
                ) {
                    return refuse(request, reply, denied);
                }
                const access = await authorizeProject(userOf(request), waiting.projectId, "admin");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                let tokens: GoogleTokens;
                try {
                    tokens = await exchangeCode(
                        { code: body.code, verifier: waiting.verifier, redirectUri },
                        fetchImpl,
                    );
                } catch {
                    return refuse(request, reply, denied);
                }
                const created = await prisma.historyImport.create({
                    data: {
                        projectId: waiting.projectId,
                        source: "ga4",
                        status: "connecting",
                        createdById: userOf(request),
                        credential: {
                            create: {
                                sealed: sealSecret(JSON.stringify({ kind: "google", tokens })),
                            },
                        },
                    },
                });
                return { projectId: waiting.projectId, importId: created.id };
            },
        );

        guarded.get<{ Params: { id: string; importId: string } }>(
            "/api/projects/:id/imports/:importId/properties",
            async (request, reply) => {
                const access = await adminWeb(request, reply);
                if (!access) return reply;
                const held = await connected(access.project.id, request.params.importId);
                if (held?.credential.kind !== "google")
                    return refuse(request, reply, { status: 404, error: "importNoSuch" });
                try {
                    return {
                        properties: await listProperties(
                            await freshTokens(held.credential.tokens, fetchImpl),
                            fetchImpl,
                        ),
                    };
                } catch (error) {
                    if (error instanceof GoogleError)
                        return refuse(request, reply, { status: 400, error: "importGoogleDenied" });
                    throw error;
                }
            },
        );

        guarded.get<{
            Params: { id: string; importId: string };
            Querystring: { property?: string };
        }>("/api/projects/:id/imports/:importId/hostnames", async (request, reply) => {
            const access = await adminWeb(request, reply);
            if (!access) return reply;
            const held = await connected(access.project.id, request.params.importId);
            if (held?.credential.kind !== "google")
                return refuse(request, reply, { status: 404, error: "importNoSuch" });
            if (!request.query.property)
                return refuse(request, reply, { status: 400, error: "importProperty" });
            try {
                return {
                    hostnames: await listHostnames(
                        await freshTokens(held.credential.tokens, fetchImpl),
                        request.query.property,
                        fetchImpl,
                    ),
                };
            } catch (error) {
                if (error instanceof GoogleError)
                    return refuse(request, reply, { status: 400, error: "importProperty" });
                throw error;
            }
        });

        guarded.post<{ Params: { id: string }; Body: { token?: unknown } }>(
            "/api/projects/:id/imports/fathom",
            async (request, reply) => {
                const access = await adminWeb(request, reply);
                if (!access) return reply;
                const refused = await room(access.project.id);
                if (refused) return refuse(request, reply, refused);
                const token =
                    typeof request.body?.token === "string" ? request.body.token.trim() : "";
                let sites: { id: string; name: string }[];
                try {
                    if (!token) throw new FathomError("auth", 401);
                    sites = await listFathomSites(token, fetchImpl);
                } catch (error) {
                    if (error instanceof FathomError)
                        return refuse(request, reply, { status: 400, error: "importFathomToken" });
                    throw error;
                }
                const created = await prisma.historyImport.create({
                    data: {
                        projectId: access.project.id,
                        source: "fathom",
                        status: "connecting",
                        createdById: userOf(request),
                        credential: {
                            create: {
                                sealed: sealSecret(JSON.stringify({ kind: "fathom", token })),
                            },
                        },
                    },
                });
                return { id: created.id, sites };
            },
        );

        guarded.post<{ Params: { id: string; importId: string }; Body: Record<string, unknown> }>(
            "/api/projects/:id/imports/:importId/start",
            async (request, reply) => {
                const access = await adminWeb(request, reply);
                if (!access) return reply;
                const held = await connected(access.project.id, request.params.importId);
                if (!held) return refuse(request, reply, { status: 404, error: "importNoSuch" });
                const body = request.body ?? {};
                const firstDay = parseDay(body.firstDay);
                if (firstDay === null)
                    return refuse(request, reply, { status: 400, error: "importBadDay" });

                // What is imported, checked against what the credential can read.
                let chosen: { externalId: string; label: string; hostname: string | null };
                try {
                    if (held.credential.kind === "google") {
                        const tokens = await freshTokens(held.credential.tokens, fetchImpl);
                        const property = (await listProperties(tokens, fetchImpl)).find(
                            (each) => each.id === body.propertyId,
                        );
                        if (!property)
                            return refuse(request, reply, { status: 400, error: "importProperty" });
                        chosen = {
                            externalId: property.id,
                            label: property.name,
                            hostname:
                                typeof body.hostname === "string" && body.hostname
                                    ? body.hostname
                                    : null,
                        };
                    } else {
                        const site = (await listFathomSites(held.credential.token, fetchImpl)).find(
                            (each) => each.id === body.siteId,
                        );
                        if (!site)
                            return refuse(request, reply, { status: 400, error: "importProperty" });
                        chosen = { externalId: site.id, label: site.name, hostname: null };
                    }
                } catch (error) {
                    if (error instanceof GoogleError || error instanceof FathomError)
                        return refuse(request, reply, { status: 400, error: "importGoogleDenied" });
                    throw error;
                }

                const from =
                    firstDay ??
                    new Date(
                        `${DEFAULT_FIRST_DAY[held.record.source as ImportSource]}T00:00:00.000Z`,
                    );
                const until = await lastImportableDay(access.project.id, new Date());
                if (from > until)
                    return refuse(request, reply, { status: 400, error: "importNoDays" });

                return exclusive(access.project.id, async () => {
                    const busy = await idle(access.project.id);
                    if (busy) return refuse(request, reply, busy);
                    // Replace removes every import these days overlap, so none is counted twice.
                    const overlaps = await overlappingAll(
                        access.project.id,
                        from,
                        until,
                        held.record.id,
                    );
                    if (overlaps.length > 0 && body.replace !== true) {
                        return refuse(request, reply, {
                            status: 409,
                            error: "importOverlaps",
                            extra: { overlaps: overlaps[0] },
                        });
                    }
                    const limited = rate(access.project.accountId);
                    if (limited) return refuse(request, reply, limited);
                    for (const each of overlaps) await deleteImport(each.id);

                    await prisma.historyImport.update({
                        where: { id: held.record.id },
                        data: { status: "queued", firstDay: from, ...chosen },
                    });
                    void options
                        .run(held.record.id)
                        .catch((error: unknown) =>
                            request.log.error(
                                { err: error, importId: held.record.id },
                                "import failed",
                            ),
                        );
                    return { id: held.record.id };
                });
            },
        );

        guarded.post<{
            Params: { id: string };
            Querystring: { firstDay?: string; replace?: string };
        }>("/api/projects/:id/imports/plausible", async (request, reply) => {
            const access = await adminWeb(request, reply);
            if (!access) return reply;
            if (!Buffer.isBuffer(request.body))
                return refuse(request, reply, { status: 400, error: "importUnreadable" });
            const firstDay = parseDay(request.query.firstDay);
            if (firstDay === null)
                return refuse(request, reply, { status: 400, error: "importBadDay" });
            const body = request.body;

            return exclusive(access.project.id, async () => {
                const refused = (await room(access.project.id)) ?? (await idle(access.project.id));
                if (refused) return refuse(request, reply, refused);
                // Taken before the file is read, which is the costly part.
                const limited = rate(access.project.accountId);
                if (limited) return refuse(request, reply, limited);

                const parsed = parsePlausible(new Uint8Array(body));
                if (!parsed.ok)
                    return refuse(request, reply, {
                        status: parsed.error === "importTooLarge" ? 413 : 400,
                        error: parsed.error,
                    });

                const until = new Date(
                    Math.min(
                        parsed.lastDay.getTime(),
                        (await lastImportableDay(access.project.id, new Date())).getTime(),
                    ),
                );
                const from = new Date(
                    Math.max(parsed.firstDay.getTime(), firstDay?.getTime() ?? 0),
                );
                if (from > until)
                    return refuse(request, reply, { status: 400, error: "importNoDays" });
                const overlaps = await overlappingAll(access.project.id, from, until);
                if (overlaps.length > 0 && request.query.replace !== "true") {
                    return refuse(request, reply, {
                        status: 409,
                        error: "importOverlaps",
                        extra: { overlaps: overlaps[0] },
                    });
                }
                for (const each of overlaps) await deleteImport(each.id);

                const created = await prisma.historyImport.create({
                    data: {
                        projectId: access.project.id,
                        source: "plausible",
                        status: "running",
                        firstDay: from,
                        lastDay: until,
                        heartbeatAt: new Date(),
                        createdById: userOf(request),
                        label: parsed.hostnames.join(", ") || null,
                    },
                });
                const inRange = <Row extends { day: Date }>(row: Row) =>
                    row.day >= from && row.day <= until;
                await writeRows(
                    created.id,
                    access.project.id,
                    parsed.days.filter(inRange),
                    parsed.events.filter(inRange),
                );
                await foldDays(created.id, from, until);
                void options
                    .run(created.id)
                    .catch((error: unknown) =>
                        request.log.error({ err: error, importId: created.id }, "import failed"),
                    );
                return { id: created.id, hostnames: parsed.hostnames };
            });
        });

        guarded.delete<{ Params: { id: string; importId: string } }>(
            "/api/projects/:id/imports/:importId",
            async (request, reply) => {
                const access = await adminWeb(request, reply);
                if (!access) return reply;
                const record = await prisma.historyImport.findFirst({
                    where: { id: request.params.importId, projectId: access.project.id },
                    select: { id: true, credential: true },
                });
                if (!record) return refuse(request, reply, { status: 404, error: "importNoSuch" });
                // Google's grant ends too, not only our copy of it.
                if (record.credential) {
                    try {
                        const credential = JSON.parse(
                            openSecret(record.credential.sealed),
                        ) as Credential;
                        if (credential.kind === "google")
                            await revokeGoogle(credential.tokens, fetchImpl);
                    } catch {
                        // An unreadable credential is deleted all the same.
                    }
                }
                await deleteImport(record.id);
                return reply.code(204).send();
            },
        );
    });
}
