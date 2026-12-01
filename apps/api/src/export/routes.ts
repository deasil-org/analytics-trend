import { requestLocale, t, translateError } from "../i18n/locale.ts";
import { PassThrough } from "node:stream";
import type { FastifyInstance } from "fastify";
import { authorizeProject } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { coverageStart, parseScope, type ScopeQuery } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { fileSlug } from "./csv.ts";
import { exportEvents } from "./events.ts";

// The raw events download, for Admins. There is no demo
// route: the demo's events are made up, and this export is the one that could
// rebuild a visitor's journey, so it exists only behind the Admin role.

// One export per project at a time: a second while one is streaming would only
// double the load for the same file.
const running = new Set<string>();

export function claimExport(projectId: string): boolean {
    if (running.has(projectId)) return false;
    running.add(projectId);
    return true;
}

export function releaseExport(projectId: string): void {
    running.delete(projectId);
}

/**
 * Writes to the download, waiting when the browser is slower than the
 * database. Fails, rather than waiting forever, once the stream is gone: a
 * browser that went away part-way would otherwise leave the export waiting for
 * a drain that never comes.
 */
export function writerFor(stream: PassThrough): (chunk: string) => Promise<void> {
    return (chunk) =>
        new Promise<void>((resolve, reject) => {
            const closed = () => reject(new Error("The export's connection closed."));
            if (stream.destroyed) return closed();
            if (stream.write(chunk)) return resolve();
            const drained = () => {
                stream.off("close", gone);
                resolve();
            };
            const gone = () => {
                stream.off("drain", drained);
                closed();
            };
            stream.once("drain", drained);
            stream.once("close", gone);
        });
}

export async function exportRoutes(app: FastifyInstance) {
    app.register(async (guarded) => {
        requireSession(guarded);

        guarded.get<{ Params: { id: string }; Querystring: Record<string, unknown> }>(
            "/api/projects/:id/export/events.csv",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeProject(userId, request.params.id, "admin");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                const now = new Date();
                const parsed = parseScope(request.query as ScopeQuery, access.project, now);
                if (!parsed.ok)
                    return reply
                        .code(400)
                        .send({ error: translateError(requestLocale(request), parsed) });

                const projectId = access.project.id;
                if (!claimExport(projectId))
                    return reply
                        .code(409)
                        .send({ error: t(requestLocale(request), "exportRunning") });
                // Released once, whether the file finishes, fails, or the browser
                // goes away part-way: a flag left set would refuse every later export.
                let released = false;
                const release = () => {
                    if (released) return;
                    released = true;
                    releaseExport(projectId);
                };
                const project = await prisma.project.findUniqueOrThrow({
                    where: { id: projectId },
                    select: { name: true },
                });
                const stream = new PassThrough();
                const write = writerFor(stream);
                // The response's close, not the request's: a GET's request closes as
                // soon as it is read, while the download is only beginning. This one
                // fires when the file is done or the browser goes away, and in the
                // second case stops the export writing to nobody.
                reply.raw.on("close", () => {
                    if (!reply.raw.writableFinished) stream.destroy();
                    release();
                });

                void exportEvents(projectId, parsed.scope, now, write)
                    .then((result) => {
                        // Who exported what, never the data, a key or a token (§2.5).
                        request.log.info(
                            {
                                userId,
                                projectId,
                                from: result.from,
                                to: result.to,
                                rows: result.rows,
                            },
                            "events exported",
                        );
                        stream.end();
                    })
                    .catch((error: unknown) => {
                        request.log.error({ err: error, projectId }, "events export failed");
                        stream.destroy(error as Error);
                    })
                    .finally(release);

                // Named for the days it holds: the range, cut to the 90 days kept.
                const earliest = coverageStart(now);
                const from = parsed.scope.from > earliest ? parsed.scope.from : earliest;
                const name = `${fileSlug(project.name)}-events-${from.toISOString().slice(0, 10)}-to-${parsed.scope.to.toISOString().slice(0, 10)}.csv`;
                return reply
                    .header("content-type", "text/csv; charset=utf-8")
                    .header("cache-control", "no-store")
                    .header("content-disposition", `attachment; filename="${name}"`)
                    .send(stream);
            },
        );
    });
}
