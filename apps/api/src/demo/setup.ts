import { purgeProjectRollups } from "../accounts/purge.ts";
import { isEntrypoint } from "../cli.ts";
import { demoOn } from "../edition.ts";
import { prisma } from "../db.ts";
import { generateWriteKey } from "../provision.ts";
import { fillGoal, fillUnfilledGoals } from "../goals/rollup.ts";
import { DEMO_HISTORY_DAYS, fillDemo } from "./fill.ts";

// Creates the public demo: an account with no members and
// three projects of made-up data: a website, an extension and an app. The only place a project is marked as a demo,
// so no customer project can ever be shown there.
//
//   docker compose exec api node dist/demo/setup.js
//   docker compose exec api node dist/demo/setup.js --regenerate
//
// Safe to run again: it creates nothing twice, and fills only missing hours.
// --regenerate throws the demo's stored history away and writes it again,
// for when the generator has changed; the projects keep their ids.

export const DEMO_ACCOUNT = "AnalyticsTrend demo";
const DEMO_PROJECTS = [
    { name: "Recipe Box", kind: "web" },
    { name: "Tab Tidy", kind: "extension" },
    { name: "Field Notes", kind: "app" },
] as const;

// Each project's goals and funnel, from the
// events and pages the made-up traffic already sends.
// A screen goal's screen goes in path.
type DemoGoal = {
    name: string;
    kind: "event" | "page" | "screen";
    eventName?: string;
    path?: string;
};
const DEMO_GOALS: Record<
    (typeof DEMO_PROJECTS)[number]["name"],
    { goals: DemoGoal[]; funnel: { name: string; steps: string[]; window: string } }
> = {
    "Recipe Box": {
        goals: [
            { name: "Opened a recipe", kind: "page", path: "/recipes/*" },
            { name: "Saved a recipe", kind: "event", eventName: "recipe_saved" },
            { name: "Viewed saved recipes", kind: "page", path: "/saved" },
        ],
        funnel: {
            name: "Recipe to save",
            steps: ["Opened a recipe", "Saved a recipe"],
            window: "1d",
        },
    },
    "Tab Tidy": {
        goals: [
            { name: "Grouped tabs", kind: "event", eventName: "tabs_grouped" },
            { name: "Saved a session", kind: "event", eventName: "session_saved" },
        ],
        funnel: {
            name: "Group then save",
            steps: ["Grouped tabs", "Saved a session"],
            window: "7d",
        },
    },
    "Field Notes": {
        goals: [
            { name: "Created a note", kind: "event", eventName: "note_created" },
            { name: "Synced", kind: "event", eventName: "sync_finished" },
            { name: "Opened Settings", kind: "screen", path: "Settings" },
        ],
        funnel: { name: "Note to sync", steps: ["Created a note", "Synced"], window: "1d" },
    },
};

// Creates what is missing, by name, and returns the goals still to be counted.
async function ensureGoals(projectId: string, projectName: keyof typeof DEMO_GOALS) {
    const plan = DEMO_GOALS[projectName];
    const created: { id: string; updatedAt: Date }[] = [];
    const ids = new Map<string, string>();
    for (const goal of plan.goals) {
        const existing = await prisma.goal.findFirst({
            where: { projectId, name: goal.name },
            select: { id: true },
        });
        const row =
            existing ??
            (await prisma.goal.create({
                data: {
                    projectId,
                    name: goal.name,
                    kind: goal.kind,
                    eventName: goal.eventName ?? null,
                    path: goal.path ?? null,
                },
                select: { id: true, updatedAt: true },
            }));
        if (!existing) created.push(row as { id: string; updatedAt: Date });
        ids.set(goal.name, row.id);
    }
    if (
        !(await prisma.funnel.findFirst({
            where: { projectId, name: plan.funnel.name },
            select: { id: true },
        }))
    ) {
        await prisma.funnel.create({
            data: {
                projectId,
                name: plan.funnel.name,
                goalIds: plan.funnel.steps.map((name) => ids.get(name)!),
                window: plan.funnel.window,
            },
        });
    }
    return created;
}

export async function ensureDemo(
    options: {
        accountName?: string;
        fill?: boolean;
        regenerate?: boolean;
        log?: (message: string) => void;
    } = {},
): Promise<{ accountId: string; projectIds: string[] }> {
    const name = options.accountName ?? DEMO_ACCOUNT;
    const account =
        (await prisma.account.findFirst({
            where: { name, projects: { some: { isDemo: true } } },
            select: { id: true },
        })) ?? (await prisma.account.create({ data: { name }, select: { id: true } }));

    // Created before the history it is filled with, so every range back to 90
    // days ago is one the reports accept.
    const createdAt = new Date(Date.now() - (DEMO_HISTORY_DAYS + 1) * 86_400_000);
    const projectIds: string[] = [];
    const unfilled: { id: string; updatedAt: Date }[] = [];
    for (const spec of DEMO_PROJECTS) {
        const existing = await prisma.project.findFirst({
            where: { accountId: account.id, name: spec.name, isDemo: true },
            select: { id: true },
        });
        const project =
            existing ??
            (await prisma.project.create({
                data: {
                    ...spec,
                    accountId: account.id,
                    writeKey: generateWriteKey(),
                    isDemo: true,
                    storage: true,
                    createdAt,
                },
                select: { id: true },
            }));
        projectIds.push(project.id);
        unfilled.push(...(await ensureGoals(project.id, spec.name)));
    }

    if (options.regenerate) await clearDemoHistory(projectIds);
    if (options.fill !== false) {
        await fillDemo({ projectIds, log: options.log });
        // Counted after the history they count is in place.
        if (options.regenerate) await fillUnfilledGoals(new Date(), { projectIds });
        else for (const goal of unfilled) await fillGoal(goal);
    }
    return { accountId: account.id, projectIds };
}

/**
 * Deletes the demo projects' stored traffic, every total counted from it, and
 * their goals' counts, so the next fill writes the whole history again from the
 * generator. Only projects marked as demos are touched, whatever ids are
 * passed: this must never reach a customer's data.
 */
export async function clearDemoHistory(projectIds: string[]): Promise<void> {
    const demos = await prisma.project.findMany({
        where: { id: { in: projectIds }, isDemo: true },
        select: { id: true },
    });
    const ids = demos.map((project) => project.id);
    if (ids.length === 0) return;
    await prisma.event.deleteMany({ where: { projectId: { in: ids }, project: { isDemo: true } } });
    await purgeProjectRollups(ids);
    await prisma.goal.updateMany({ where: { projectId: { in: ids } }, data: { filledAt: null } });
    await prisma.project.updateMany({
        where: { id: { in: ids }, isDemo: true },
        data: { demoFilledUntil: null },
    });
}

if (isEntrypoint(import.meta.filename)) {
    if (!demoOn()) {
        console.error("The demo is off. Set DEMO=on to create it.");
        process.exit(1);
    }
    const regenerate = process.argv.includes("--regenerate");
    console.log(
        regenerate
            ? "Deleting the demo's stored history and writing 90 days of it again. This takes a few minutes."
            : "Creating the demo and filling 90 days of made-up history. This takes a few minutes.",
    );
    const result = await ensureDemo({ regenerate, log: (message) => console.log(message) });
    console.log(
        `Demo ready: account ${result.accountId}, projects ${result.projectIds.join(", ")}.`,
    );
    await prisma.$disconnect();
}
