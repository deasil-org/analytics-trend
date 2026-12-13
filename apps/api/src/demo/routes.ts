import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { demoOn } from "../edition.ts";
import { getProjectSummaries } from "../analytics/live.ts";
import { PROJECT_REPORTS, reportBody, type ReportResult } from "../analytics/routes.ts";
import { requestLocale, t } from "../i18n/locale.ts";
import { prisma } from "../db.ts";
import { cachedDemo, storeDemo } from "./cache.ts";
import { DemoBusy, type DemoGate } from "./gate.ts";

// The public demo's reports: the same report code as the
// member routes, for projects marked as demo projects and nothing else. Any
// other id, real or not, answers 404, as a project that does not exist does.
// Nothing here writes.

function cacheKey(path: string, id: string, query: Record<string, unknown>): string {
    const pairs = Object.entries(query)
        .flatMap(([key, value]) =>
            Array.isArray(value)
                ? value.map((item) => [key, String(item)])
                : [[key, String(value)]],
        )
        .sort(([a, x], [b, y]) => a!.localeCompare(b!) || x!.localeCompare(y!));
    return `${path}:${id}:${new URLSearchParams(pairs as [string, string][]).toString()}`;
}

// Answered before any work, so a crowd costs the database nothing. A person
// reloads in a moment; a crawler is told when to come back.
function busy(request: FastifyRequest, reply: FastifyReply) {
    return reply
        .code(503)
        .header("retry-after", "30")
        .send({ error: t(requestLocale(request), "demoBusy") });
}

export async function demoRoutes(app: FastifyInstance, options: { gate: DemoGate }) {
    const { gate } = options;

    // Only where the demo is on: off, its routes answer as unknown ones do.
    // Scoped to this plugin, so no other route is touched.
    app.addHook("onRequest", async (request, reply) => {
        if (!demoOn())
            return reply.code(404).send({ error: t(requestLocale(request), "notFound") });
    });

    app.get("/api/demo/projects", async (request, reply) => {
        const cached = cachedDemo<{ projects: unknown[] }>("projects");
        if (cached) return cached;
        try {
            // Not counted against the demo's starts or its time: every screen needs
            // this list first, cached screens too (demo/gate.ts).
            return await gate.run(
                "projects",
                async () => {
                    const demos = await prisma.project.findMany({
                        where: { isDemo: true },
                        select: { id: true, accountId: true },
                    });
                    const ids = new Set(demos.map((project) => project.id));
                    const accounts = [...new Set(demos.map((project) => project.accountId))];
                    const summaries = (
                        await Promise.all(
                            accounts.map((accountId) => getProjectSummaries({ accountId })),
                        )
                    ).flat();
                    const body = { projects: summaries.filter((summary) => ids.has(summary.id)) };
                    storeDemo("projects", body);
                    return body;
                },
                { counted: false },
            );
        } catch (error) {
            if (error instanceof DemoBusy) return busy(request, reply);
            throw error;
        }
    });

    for (const report of PROJECT_REPORTS) {
        app.get<{ Params: { id: string }; Querystring: Record<string, unknown> }>(
            `/api/demo/projects/:id/${report.path}`,
            async (request, reply) => {
                // Only demo projects ever enter the cache, so a hit needs no lookup.
                const key = cacheKey(report.path, request.params.id, request.query);
                const cached = cachedDemo<ReportResult>(key);
                if (cached)
                    return reply
                        .code(cached.status)
                        .send(reportBody(requestLocale(request), cached));

                let result: ReportResult;
                try {
                    result = await gate.run(key, async (): Promise<ReportResult> => {
                        const project = await prisma.project.findFirst({
                            where: { id: request.params.id, isDemo: true },
                            select: { id: true, kind: true, createdAt: true, visitsFrom: true },
                        });
                        if (!project) return { status: 404, error: "noSuchProject" };

                        const built = await report.build(project, request.query);
                        storeDemo(key, built);
                        return built;
                    });
                } catch (error) {
                    if (error instanceof DemoBusy) return busy(request, reply);
                    throw error;
                }
                return reply.code(result.status).send(reportBody(requestLocale(request), result));
            },
        );
    }
}
