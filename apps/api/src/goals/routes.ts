import { requestLocale, t, translateError } from "../i18n/locale.ts";
import type { FastifyInstance } from "fastify";
import { authorizeProject } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { prisma } from "../db.ts";
import { reportBody } from "../analytics/routes.ts";
import { createGoal, updateGoal, type GoalRecord } from "./change.ts";
import type { GoalFill } from "./rollup.ts";

// Changing a project's goals. Reading them
// is a report (PROJECT_REPORTS "goals"), so the demo shows its own; changing
// them is for Write and Admin, and has no demo route at all.

// The rules and views live in change.ts, which the MCP tools call too; these
// names stay exported here for the modules that already import them.
export { MAX_GOALS, goalView } from "./change.ts";

export async function goalRoutes(app: FastifyInstance, options: { fillGoal: GoalFill }) {
    // Counted in the background: the request answers at once, and a fill a
    // restart cuts short is finished by the hourly run.
    const startFill = (goal: GoalRecord) =>
        void options
            .fillGoal(goal)
            .catch((error: unknown) =>
                app.log.error({ err: error, goalId: goal.id }, "goal fill failed"),
            );

    app.register(async (guarded) => {
        requireSession(guarded);

        guarded.post<{ Params: { id: string } }>(
            "/api/projects/:id/goals",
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
                const result = await createGoal(access.project, request.body, startFill);
                return reply.code(result.status).send(reportBody(requestLocale(request), result));
            },
        );

        guarded.patch<{ Params: { id: string; goalId: string } }>(
            "/api/projects/:id/goals/:goalId",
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
                const result = await updateGoal(
                    access.project,
                    request.params.goalId,
                    request.body,
                    startFill,
                );
                return reply.code(result.status).send(reportBody(requestLocale(request), result));
            },
        );

        guarded.delete<{ Params: { id: string; goalId: string } }>(
            "/api/projects/:id/goals/:goalId",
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
                const goal = await prisma.goal.findFirst({
                    where: { id: request.params.goalId, projectId: access.project.id },
                    select: { id: true },
                });
                if (!goal)
                    return reply.code(404).send({ error: t(requestLocale(request), "noSuchGoal") });

                // A funnel never silently loses a step (§4.1).
                const funnel = await prisma.funnel.findFirst({
                    where: { projectId: access.project.id, goalIds: { has: goal.id } },
                    select: { name: true },
                });
                if (funnel)
                    return reply.code(409).send({
                        error: t(requestLocale(request), "goalInFunnel", { name: funnel.name }),
                    });

                await prisma.goal.delete({ where: { id: goal.id } });
                return reply.code(204).send();
            },
        );
    });
}
