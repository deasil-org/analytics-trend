import type { ReportResult } from "../analytics/routes.ts";
import { prisma } from "../db.ts";
import { MAX_GOALS } from "../product-limits.ts";
import { parseGoal, type GoalRule } from "./rule.ts";

// Creating and changing a goal: one place
// for the dashboard's routes and the MCP tools, so both answer
// the same and both start the same 90-day count.

export { MAX_GOALS };

export type GoalRecord = {
    id: string;
    name: string;
    kind: string;
    eventName: string | null;
    propertyKey: string | null;
    propertyValue: string | null;
    path: string | null;
    revenueKey: string | null;
    revenueCurrency: string | null;
    filledAt: Date | null;
    updatedAt: Date;
};

/** A goal as the API shows it: its rule, and whether it is still being counted. */
export function goalView(goal: GoalRecord) {
    return {
        id: goal.id,
        name: goal.name,
        kind: goal.kind,
        eventName: goal.eventName,
        propertyKey: goal.propertyKey,
        propertyValue: goal.propertyValue,
        // A screen goal's screen lives in the path column,
        // and reads as screen.
        path: goal.kind === "screen" ? null : goal.path,
        screen: goal.kind === "screen" ? goal.path : null,
        revenueKey: goal.revenueKey,
        revenueCurrency: goal.revenueCurrency,
        filling: goal.filledAt === null,
    };
}

function columns(rule: GoalRule) {
    const none = { revenueKey: null, revenueCurrency: null };
    if (rule.kind === "page")
        return {
            kind: "page",
            path: rule.path,
            eventName: null,
            propertyKey: null,
            propertyValue: null,
            ...none,
        };
    if (rule.kind === "screen")
        return {
            kind: "screen",
            path: rule.screen,
            eventName: null,
            propertyKey: null,
            propertyValue: null,
            ...none,
        };
    return {
        kind: "event",
        eventName: rule.eventName,
        propertyKey: rule.propertyKey ?? null,
        propertyValue: rule.propertyValue ?? null,
        path: null,
        revenueKey: rule.revenue?.key ?? null,
        revenueCurrency: rule.revenue?.currency ?? null,
    };
}

const sameRule = (goal: GoalRecord, rule: GoalRule) => {
    const next = columns(rule);
    return (
        goal.kind === next.kind &&
        goal.eventName === next.eventName &&
        goal.propertyKey === next.propertyKey &&
        goal.propertyValue === next.propertyValue &&
        goal.path === next.path &&
        goal.revenueKey === next.revenueKey &&
        goal.revenueCurrency === next.revenueCurrency
    );
};

type Project = { id: string; kind: string };
type StartFill = (goal: GoalRecord) => void;

export async function createGoal(
    project: Project,
    body: unknown,
    startFill: StartFill,
): Promise<ReportResult> {
    const parsed = parseGoal(body, project.kind);
    if (!parsed.ok) return { status: 400, error: parsed.error, params: parsed.params };
    if ((await prisma.goal.count({ where: { projectId: project.id } })) >= MAX_GOALS) {
        return { status: 400, error: "maxGoals", params: { max: MAX_GOALS } };
    }
    if (
        await prisma.goal.findFirst({
            where: { projectId: project.id, name: parsed.name },
            select: { id: true },
        })
    ) {
        return { status: 400, error: "goalExists", params: { name: parsed.name } };
    }

    const goal = await prisma.goal.create({
        data: { projectId: project.id, name: parsed.name, ...columns(parsed.rule) },
    });
    startFill(goal);
    return { status: 201, body: goalView(goal) };
}

export async function updateGoal(
    project: Project,
    goalId: string,
    body: unknown,
    startFill: StartFill,
): Promise<ReportResult> {
    const goal = await prisma.goal.findFirst({ where: { id: goalId, projectId: project.id } });
    if (!goal) return { status: 404, error: "noSuchGoal" };

    const parsed = parseGoal(body, project.kind);
    if (!parsed.ok) return { status: 400, error: parsed.error, params: parsed.params };
    const clash = await prisma.goal.findFirst({
        where: { projectId: project.id, name: parsed.name, id: { not: goal.id } },
        select: { id: true },
    });
    if (clash) return { status: 400, error: "goalExists", params: { name: parsed.name } };

    // A rename keeps every total. A new rule means the old totals count
    // something else, and only the raw window can be counted again (§1.4).
    if (sameRule(goal, parsed.rule)) {
        const renamed = await prisma.goal.update({
            where: { id: goal.id },
            data: { name: parsed.name },
        });
        return { status: 200, body: goalView(renamed) };
    }
    const changed = await prisma.$transaction(async (tx) => {
        await tx.dailyGoal.deleteMany({ where: { goalId: goal.id } });
        return tx.goal.update({
            where: { id: goal.id },
            data: { name: parsed.name, ...columns(parsed.rule), filledAt: null },
        });
    });
    startFill(changed);
    return { status: 200, body: goalView(changed) };
}
