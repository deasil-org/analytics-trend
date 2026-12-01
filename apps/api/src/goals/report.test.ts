import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { parseScope, type Scope, type ScopeQuery } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { getGoalsReport } from "./report.ts";

// The Goals page's numbers: each goal's
// completions, conversions and rate, against the previous period, and the
// busiest goals over time.

// May 2026, far from rollup.test.ts's window: these daily totals are seeded
// by hand, and a concurrent unscoped rollup would rightly delete totals no
// event is behind.
const NOW = new Date("2026-05-20T12:00:00.000Z");
const CREATED = { createdAt: new Date("2025-01-01T00:00:00.000Z") };
const ACCOUNT = "vitest-goal-report";
const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
let projectId = "";

function scope(query: ScopeQuery): Scope {
    const parsed = parseScope(query, CREATED, NOW);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.scope;
}

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    projectId = (
        await prisma.project.create({
            data: { name: "Site", kind: "web", writeKey: "wk_goal_report", accountId: account.id },
        })
    ).id;
});

beforeEach(async () => {
    await prisma.goal.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

async function goal(name: string, filled = true) {
    return prisma.goal.create({
        data: {
            projectId,
            name,
            kind: "event",
            eventName: name.toLowerCase(),
            filledAt: filled ? NOW : null,
        },
    });
}

async function total(goalId: string, on: string, completions: number, conversions: number) {
    await prisma.dailyGoal.create({
        data: {
            goalId,
            projectId,
            day: day(on),
            dimension: "total",
            value: "",
            completions,
            conversions,
        },
    });
}

describe("getGoalsReport", () => {
    it("gives each goal its figures, its previous conversions and whether it is still counting", async () => {
        const signup = await goal("Signup");
        const waiting = await goal("Waiting", false);
        for (const anonymousId of ["a", "b", "c", "d"]) {
            await prisma.userDay.create({
                data: { projectId, anonymousId, day: day("2026-05-15") },
            });
        }
        await total(signup.id, "2026-05-15", 5, 2);
        await total(signup.id, "2026-05-08", 1, 1);

        const report = await getGoalsReport(
            projectId,
            scope({ from: "2026-05-14", to: "2026-05-20" }),
            NOW,
        );

        expect(report.goals).toEqual([
            {
                id: signup.id,
                name: "Signup",
                completions: 5,
                conversions: 2,
                conversionRate: 0.5,
                previousConversions: 1,
                filling: false,
            },
            {
                id: waiting.id,
                name: "Waiting",
                completions: 0,
                conversions: 0,
                conversionRate: 0,
                previousConversions: 0,
                filling: true,
            },
        ]);
        expect(report.goalFrom).toBeNull();
    });

    // A goal with revenue says it, and in which currency.
    it("gives a goal with revenue its revenue, the previous period's and its currency", async () => {
        const purchase = await prisma.goal.create({
            data: {
                projectId,
                name: "Purchase",
                kind: "event",
                eventName: "purchase",
                revenueKey: "amount",
                revenueCurrency: "EUR",
                filledAt: NOW,
            },
        });
        await prisma.dailyGoal.createMany({
            data: [
                {
                    goalId: purchase.id,
                    projectId,
                    day: day("2026-05-15"),
                    dimension: "total",
                    value: "",
                    completions: 6,
                    conversions: 6,
                    revenue: 120,
                },
                {
                    goalId: purchase.id,
                    projectId,
                    day: day("2026-05-08"),
                    dimension: "total",
                    value: "",
                    completions: 2,
                    conversions: 2,
                    revenue: 40,
                },
            ],
        });

        const report = await getGoalsReport(
            projectId,
            scope({ from: "2026-05-14", to: "2026-05-20" }),
            NOW,
        );

        expect(report.goals.find((each) => each.id === purchase.id)).toMatchObject({
            conversions: 6,
            revenue: 120,
            previousRevenue: null,
            currency: "EUR",
        });
    });

    it("draws the busiest goals' conversions over time", async () => {
        const busy = await goal("Busy");
        const quiet = await goal("Quiet");
        await total(busy.id, "2026-05-15", 9, 6);
        await total(quiet.id, "2026-05-16", 1, 1);

        const report = await getGoalsReport(
            projectId,
            scope({ from: "2026-05-14", to: "2026-05-20" }),
            NOW,
        );

        expect(report.series.lines.map((line) => line.value)).toEqual([busy.id, quiet.id]);
        expect(
            report.series.lines[0]!.points.find((point) => point.label === "2026-05-15")?.value,
        ).toBe(6);
    });

    it("has no previous figures for all time", async () => {
        await goal("Signup");
        const report = await getGoalsReport(projectId, scope({ range: "all" }), NOW);
        expect(report.goals[0]!.previousConversions).toBeNull();
    });
});
