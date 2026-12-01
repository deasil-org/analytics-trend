import { requestLocale, t, translateError } from "../i18n/locale.ts";
import type { FastifyInstance } from "fastify";
import { authorizeProject } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { prisma } from "../db.ts";
import { reportBody } from "../analytics/routes.ts";
import { createFunnel, updateFunnel } from "./change.ts";

// Changing a project's funnels. Reading
// them and counting them are reports (PROJECT_REPORTS "funnels" and
// "funnels/report"), so the demo shows its own; changing them is for Write and
// Admin, and has no demo route at all.

// The rules and views live in change.ts, which the MCP tools call too; these
// names stay exported here for the modules that already import them.
export { MAX_FUNNELS, funnelView } from "./change.ts";

export async function funnelRoutes(app: FastifyInstance) {
    app.register(async (guarded) => {
        requireSession(guarded);

        guarded.post<{ Params: { id: string } }>(
            "/api/projects/:id/funnels",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "write",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                const result = await createFunnel(access.project, request.body);
                return reply.code(result.status).send(reportBody(requestLocale(request), result));
            },
        );

        guarded.patch<{ Params: { id: string; funnelId: string } }>(
            "/api/projects/:id/funnels/:funnelId",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "write",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                const result = await updateFunnel(
                    access.project,
                    request.params.funnelId,
                    request.body,
                );
                return reply.code(result.status).send(reportBody(requestLocale(request), result));
            },
        );

        guarded.delete<{ Params: { id: string; funnelId: string } }>(
            "/api/projects/:id/funnels/:funnelId",
            async (request, reply) => {
                const access = await authorizeProject(
                    request.session.get("userId") as string,
                    request.params.id,
                    "write",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                const deleted = await prisma.funnel.deleteMany({
                    where: { id: request.params.funnelId, projectId: access.project.id },
                });
                if (deleted.count === 0)
                    return reply
                        .code(404)
                        .send({ error: t(requestLocale(request), "noSuchFunnel") });
                return reply.code(204).send();
            },
        );
    });
}
