import type { Prisma } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { purgeProjectRollups } from "../accounts/purge.ts";
import { DIMENSION_PASS_LOCK, runRollup } from "../analytics/rollup.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { fillGoal, fillUnfilledGoals, rollUpGoalDay, rollUpGoals } from "./rollup.ts";

// A goal's daily totals: completions and
// converting visitor-days per dimension value, with no visitor in them.

const ACCOUNT = "vitest-goal-rollup";
// Near rollup.test.ts's clock, and every run here is scoped to this project,
// so nothing here prunes another file's events.
const NOW = new Date("2026-09-09T12:00:00.000Z");
const DAY = new Date("2026-09-09T00:00:00.000Z");
const NEXT = new Date("2026-09-10T00:00:00.000Z");
let projectId: string;

beforeEach(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "goal-rollup", "web"));
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

async function goal(data: Partial<Prisma.GoalUncheckedCreateInput> = {}) {
    return prisma.goal.create({
        data: {
            projectId,
            name: "Signed up",
            kind: "event",
            eventName: "signup",
            filledAt: NOW,
            ...data,
        },
    });
}

async function visitorDay(
    anonymousId: string,
    fields: {
        source?: string;
        country?: string;
        language?: string;
        appVersion?: string;
        medium?: string;
        content?: string;
        term?: string;
    } = {},
    day = DAY,
) {
    await prisma.userDay.create({ data: { projectId, anonymousId, day, ...fields } });
}

async function event(
    anonymousId: string,
    name = "signup",
    at = new Date(DAY.getTime() + 8 * 3_600_000),
) {
    await prisma.event.create({
        data: { projectId, name, anonymousId, ts: at, client: "web", clientVersion: "0.5.0" },
    });
}

function rows(goalId: string, dimension: string) {
    return prisma.dailyGoal.findMany({
        where: { goalId, day: DAY, dimension },
        orderBy: { value: "asc" },
        select: { value: true, completions: true, conversions: true },
    });
}

describe("rollUpGoals", () => {
    it("counts completions and converting visitor-days, in total and per dimension", async () => {
        const signup = await goal();
        await visitorDay("a", { source: "Reddit", country: "CA" });
        await visitorDay("b", { source: "Reddit", country: "US" });
        await visitorDay("c", { source: "Google" });
        await event("a");
        await event("a");
        await event("b");
        await event("c");
        await event("c", "page_view");

        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId] });

        expect(await rows(signup.id, "total")).toEqual([
            { value: "", completions: 4, conversions: 3 },
        ]);
        expect(await rows(signup.id, "source")).toEqual([
            { value: "Google", completions: 1, conversions: 1 },
            { value: "Reddit", completions: 3, conversions: 2 },
        ]);
        // A visitor-day with no country is filed under (not set), so every
        // dimension adds up to the total.
        expect(await rows(signup.id, "country")).toEqual([
            { value: "(not set)", completions: 1, conversions: 1 },
            { value: "CA", completions: 2, conversions: 1 },
            { value: "US", completions: 1, conversions: 1 },
        ]);
        const stored = await prisma.dailyGoal.findMany({ where: { goalId: signup.id } });
        expect(JSON.stringify(stored)).not.toMatch(/"a"|"b"|"c"/);
    });

    // A screen goal counts an app's screen views of that screen.
    it("counts a screen goal from screen views", async () => {
        const opened = await goal({
            name: "Opened Settings",
            kind: "screen",
            eventName: null,
            path: "Settings",
        });
        await visitorDay("a");
        await visitorDay("b");
        for (const [id, screen] of [
            ["a", "Settings"],
            ["a", "Settings"],
            ["b", "Notes"],
        ] as const) {
            await prisma.event.create({
                data: {
                    projectId,
                    name: "screen_view",
                    anonymousId: id,
                    ts: new Date(DAY.getTime() + 8 * 3_600_000),
                    client: "app",
                    clientVersion: "t",
                    props: { $screen: screen },
                },
            });
        }

        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId] });

        expect(await rows(opened.id, "total")).toEqual([
            { value: "", completions: 2, conversions: 1 },
        ]);
    });

    it("files each completion under its user-day's version", async () => {
        const signup = await goal();
        await visitorDay("a", { appVersion: "2.4.0" });
        await visitorDay("b", { appVersion: "2.4.0" });
        await visitorDay("c");
        for (const id of ["a", "b", "c"]) await event(id);

        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId] });

        expect(await rows(signup.id, "version")).toEqual([
            { value: "(not set)", completions: 1, conversions: 1 },
            { value: "2.4.0", completions: 2, conversions: 2 },
        ]);
    });

    it("files each completion under its visitor-day's language", async () => {
        const signup = await goal();
        await visitorDay("a", { language: "pt" });
        await visitorDay("b", { language: "pt" });
        await visitorDay("c");
        for (const id of ["a", "b", "c"]) await event(id);

        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId] });

        expect(await rows(signup.id, "language")).toEqual([
            { value: "(not set)", completions: 1, conversions: 1 },
            { value: "pt", completions: 2, conversions: 2 },
        ]);
    });

    // So Sources can show a goal by medium, content or term.
    it("files each completion under its visitor-day's medium, content and term", async () => {
        const signup = await goal();
        await visitorDay("a", { medium: "email", content: "header", term: "soup" });
        await visitorDay("b");
        for (const id of ["a", "b"]) await event(id);

        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId] });

        for (const [dimension, value] of [
            ["medium", "email"],
            ["content", "header"],
            ["term", "soup"],
        ]) {
            expect(await rows(signup.id, dimension)).toEqual([
                { value: "(not set)", completions: 1, conversions: 1 },
                { value, completions: 1, conversions: 1 },
            ]);
        }
    });

    it("folds values beyond the cap into (other), keeping completions and conversions", async () => {
        const signup = await goal();
        for (const [id, source] of [
            ["a", "Alpha"],
            ["b", "Beta"],
            ["c", "Gamma"],
        ] as const) {
            await visitorDay(id, { source });
            await event(id);
        }
        await event("a");

        await rollUpGoals(DAY, NEXT, 1, { projectIds: [projectId] });

        expect(await rows(signup.id, "source")).toEqual([
            { value: "(other)", completions: 2, conversions: 2 },
            { value: "Alpha", completions: 2, conversions: 1 },
        ]);
    });

    it("leaves no stale row when the events behind it are gone", async () => {
        const signup = await goal();
        await visitorDay("a", { source: "Reddit" });
        await event("a");
        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId] });
        await prisma.event.deleteMany({ where: { projectId } });

        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId] });

        expect(await prisma.dailyGoal.count({ where: { goalId: signup.id } })).toBe(0);
    });

    it("skips a goal still waiting for its fill, unless asked for by id", async () => {
        const waiting = await goal({ filledAt: null });
        await visitorDay("a");
        await event("a");

        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId] });
        expect(await prisma.dailyGoal.count({ where: { goalId: waiting.id } })).toBe(0);

        await rollUpGoals(DAY, NEXT, 1000, { goalIds: [waiting.id] });
        expect(await prisma.dailyGoal.count({ where: { goalId: waiting.id } })).toBeGreaterThan(0);
    });
});

describe("runRollup", () => {
    it("keeps filled goals' totals as part of its run", async () => {
        const signup = await goal();
        await visitorDay("a");
        await event("a");
        await runRollup({ now: NOW, projectIds: [projectId] });
        expect(await rows(signup.id, "total")).toEqual([
            { value: "", completions: 1, conversions: 1 },
        ]);
    });
});

describe("fillGoal and fillUnfilledGoals", () => {
    it("fills the last 90 days, then marks the goal filled", async () => {
        const signup = await goal({ filledAt: null });
        const old = new Date(DAY.getTime() - 89 * 86_400_000);
        await visitorDay("a", {}, old);
        await event("a", "signup", new Date(old.getTime() + 3_600_000));

        await fillGoal(signup, NOW);

        expect(
            await prisma.dailyGoal.count({
                where: { goalId: signup.id, day: old, dimension: "total" },
            }),
        ).toBe(1);
        expect(
            (await prisma.goal.findUniqueOrThrow({ where: { id: signup.id } })).filledAt,
        ).not.toBeNull();
    });

    it("does not mark a goal filled whose rule changed while it was being counted", async () => {
        // The fill was started for the goal as it stood; a change since then
        // starts a fill of its own, so this one must not claim the goal is done.
        const signup = await goal({ filledAt: null });
        await prisma.goal.update({ where: { id: signup.id }, data: { eventName: "other" } });
        await fillGoal(signup, NOW);
        expect(
            (await prisma.goal.findUniqueOrThrow({ where: { id: signup.id } })).filledAt,
        ).toBeNull();
    });

    it("fills every goal left unfilled, such as one interrupted by a restart", async () => {
        const signup = await goal({ filledAt: null });
        await visitorDay("a");
        await event("a");
        // Another project's waiting goal, which a run scoped to this one leaves be.
        const { projectId: otherId } = await provisionProject(ACCOUNT, "goal-rollup-other", "web");
        const other = await prisma.goal.create({
            data: { projectId: otherId, name: "Other", kind: "event", eventName: "signup" },
        });

        await fillUnfilledGoals(NOW, { projectIds: [projectId] });

        expect(
            (await prisma.goal.findUniqueOrThrow({ where: { id: signup.id } })).filledAt,
        ).not.toBeNull();
        expect(
            (await prisma.goal.findUniqueOrThrow({ where: { id: other.id } })).filledAt,
        ).toBeNull();
        expect(await rows(signup.id, "total")).toHaveLength(1);
    });
});

describe("deleting", () => {
    it("removes a goal's totals with the goal, and with a project's purge", async () => {
        const first = await goal();
        const second = await goal({ name: "Second" });
        await visitorDay("a");
        await event("a");
        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId] });

        await prisma.goal.delete({ where: { id: first.id } });
        expect(await prisma.dailyGoal.count({ where: { goalId: first.id } })).toBe(0);

        await purgeProjectRollups([projectId]);
        expect(await prisma.dailyGoal.count({ where: { goalId: second.id } })).toBe(0);
    });
});

describe("locking", () => {
    it("writes a goal's day without waiting for the dimension pass, which shares nothing with it", async () => {
        const signup = await goal();
        await visitorDay("a");
        await event("a");
        // Hold the dimension pass's lock in another transaction while the goal's
        // day is written: only work on the same goal may make it wait.
        let release!: () => void;
        const held = new Promise<void>((resolve) => (release = resolve));
        const holder = prisma.$transaction(
            async (tx) => {
                await tx.$executeRaw`SELECT pg_advisory_xact_lock(${DIMENSION_PASS_LOCK})`;
                await held;
            },
            { timeout: 20_000 },
        );
        try {
            const written = rollUpGoals(DAY, NEXT, 1000, { goalIds: [signup.id] }).then(
                () => "written",
            );
            const timeout = new Promise((resolve) => setTimeout(() => resolve("waited"), 3_000));
            expect(await Promise.race([written, timeout])).toBe("written");
        } finally {
            release();
            await holder;
        }
    });
});

describe("a goal deleted mid-run", () => {
    it("is skipped, without failing the rollup it was read by", async () => {
        // As when a member deletes a goal after the hourly run read the list of
        // goals and before it reached that one.
        const signup = await goal();
        await visitorDay("a");
        await event("a");
        await prisma.goal.delete({ where: { id: signup.id } });

        await expect(rollUpGoalDay(signup, DAY, NEXT, 1000)).resolves.toBeUndefined();
        expect(await prisma.dailyGoal.count({ where: { goalId: signup.id } })).toBe(0);
    });
});
