import type { ReportResult } from "../analytics/routes.ts";
import { prisma } from "../db.ts";
import type { Refused } from "../i18n/locale.ts";
import { MAX_FUNNEL_STEPS, MAX_FUNNELS, MIN_FUNNEL_STEPS } from "../product-limits.ts";
import { FUNNEL_WINDOWS } from "./count.ts";

// Creating and changing a funnel: one place for
// the dashboard's routes and the MCP tools, so both answer the
// same, limits and messages included.

export { MAX_FUNNELS };
const MAX_NAME = 60;

export function funnelView(funnel: {
    id: string;
    name: string;
    goalIds: string[];
    window: string;
}) {
    return { id: funnel.id, name: funnel.name, goalIds: funnel.goalIds, window: funnel.window };
}

type Parsed =
    | { ok: true; name: string; goalIds: string[]; window: string }
    | ({ ok: false } & Refused);

async function parseFunnel(input: unknown, projectId: string): Promise<Parsed> {
    const body = (typeof input === "object" && input !== null ? input : {}) as Record<
        string,
        unknown
    >;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name.length === 0 || name.length > MAX_NAME)
        return { ok: false, error: "nameLength", params: { max: MAX_NAME } };
    if (typeof body.window !== "string" || !Object.hasOwn(FUNNEL_WINDOWS, body.window)) {
        return { ok: false, error: "funnelWindow" };
    }
    const goalIds = Array.isArray(body.goalIds) ? body.goalIds : [];
    if (
        goalIds.length < MIN_FUNNEL_STEPS ||
        goalIds.length > MAX_FUNNEL_STEPS ||
        !goalIds.every((id) => typeof id === "string")
    ) {
        return {
            ok: false,
            error: "funnelSteps",
            params: { min: MIN_FUNNEL_STEPS, max: MAX_FUNNEL_STEPS },
        };
    }
    if (new Set(goalIds).size !== goalIds.length) return { ok: false, error: "differentGoals" };
    // Every step one of this project's goals: never another project's.
    const found = await prisma.goal.count({
        where: { projectId, id: { in: goalIds as string[] } },
    });
    if (found !== goalIds.length) return { ok: false, error: "projectGoals" };
    return { ok: true, name, goalIds: goalIds as string[], window: body.window };
}

type Project = { id: string };

export async function createFunnel(project: Project, body: unknown): Promise<ReportResult> {
    const parsed = await parseFunnel(body, project.id);
    if (!parsed.ok) return { status: 400, error: parsed.error, params: parsed.params };
    if ((await prisma.funnel.count({ where: { projectId: project.id } })) >= MAX_FUNNELS) {
        return { status: 400, error: "maxFunnels", params: { max: MAX_FUNNELS } };
    }
    if (
        await prisma.funnel.findFirst({
            where: { projectId: project.id, name: parsed.name },
            select: { id: true },
        })
    ) {
        return { status: 400, error: "funnelExists", params: { name: parsed.name } };
    }
    const funnel = await prisma.funnel.create({
        data: {
            projectId: project.id,
            name: parsed.name,
            goalIds: parsed.goalIds,
            window: parsed.window,
        },
    });
    return { status: 201, body: funnelView(funnel) };
}

export async function updateFunnel(
    project: Project,
    funnelId: string,
    body: unknown,
): Promise<ReportResult> {
    const funnel = await prisma.funnel.findFirst({
        where: { id: funnelId, projectId: project.id },
    });
    if (!funnel) return { status: 404, error: "noSuchFunnel" };
    const parsed = await parseFunnel(body, project.id);
    if (!parsed.ok) return { status: 400, error: parsed.error, params: parsed.params };
    const clash = await prisma.funnel.findFirst({
        where: { projectId: project.id, name: parsed.name, id: { not: funnel.id } },
        select: { id: true },
    });
    if (clash) return { status: 400, error: "funnelExists", params: { name: parsed.name } };
    const changed = await prisma.funnel.update({
        where: { id: funnel.id },
        data: { name: parsed.name, goalIds: parsed.goalIds, window: parsed.window },
    });
    return { status: 200, body: funnelView(changed) };
}
