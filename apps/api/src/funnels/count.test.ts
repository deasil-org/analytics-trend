import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { coverageStart, parseScope, type Scope, type ScopeQuery } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { countFunnel } from "./count.ts";

// Funnels: each step's visitors, counted
// from raw events in order and within the window, as totals only, with small
// numbers withheld.

const NOW = new Date("2026-09-20T12:00:00.000Z");
const CREATED = { createdAt: new Date("2025-01-01T00:00:00.000Z") };
const ACCOUNT = "vitest-funnel-count";
const WEEK = { from: "2026-09-14", to: "2026-09-20" };
let projectId = "";
let viewed = "";
let saved = "";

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
            data: { name: "Site", kind: "web", writeKey: "wk_funnel_count", accountId: account.id },
        })
    ).id;
    viewed = (
        await prisma.goal.create({
            data: { projectId, name: "Viewed", kind: "page", path: "/recipe" },
        })
    ).id;
    saved = (
        await prisma.goal.create({
            data: { projectId, name: "Saved", kind: "event", eventName: "saved" },
        })
    ).id;
});

beforeEach(async () => {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

async function view(anonymousId: string, at: string) {
    await prisma.event.create({
        data: {
            projectId,
            name: "page_view",
            anonymousId,
            ts: new Date(at),
            client: "web",
            clientVersion: "0.5.0",
            props: { $path: "/recipe" },
        },
    });
}

async function save(anonymousId: string, at: string) {
    await prisma.event.create({
        data: {
            projectId,
            name: "saved",
            anonymousId,
            ts: new Date(at),
            client: "web",
            clientVersion: "0.5.0",
        },
    });
}

// Five visitors who view then save within the hour, enough to show counts.
async function fiveConverting(prefix = "v") {
    for (let index = 0; index < 5; index += 1) {
        await view(`${prefix}${index}`, "2026-09-15T10:00:00Z");
        await save(`${prefix}${index}`, "2026-09-15T10:30:00Z");
    }
}

const funnel = (window = "1d", goalIds = [viewed, saved]) => ({
    id: "f",
    name: "Recipe to save",
    goalIds,
    window,
});

describe("countFunnel", () => {
    it("counts the visitors reaching each step, in order", async () => {
        await fiveConverting();
        for (let index = 0; index < 3; index += 1)
            await view(`only${index}`, "2026-09-16T10:00:00Z");
        // Saved before viewing: does not reach step 2 through step 1.
        for (let index = 0; index < 5; index += 1) {
            await save(`early${index}`, "2026-09-17T09:00:00Z");
            await view(`early${index}`, "2026-09-17T10:00:00Z");
        }

        const result = await countFunnel(projectId, funnel(), scope(WEEK), NOW);

        expect(result.steps).toEqual([
            { goalId: viewed, name: "Viewed", visitors: 13, withheld: false },
            { goalId: saved, name: "Saved", visitors: 5, withheld: false },
        ]);
        expect(result.window).toBe("1d");
        expect(result.from).toBe("2026-09-14");
    });

    it("counts a later step only within the window of the first", async () => {
        await fiveConverting();
        for (let index = 0; index < 5; index += 1) {
            await view(`slow${index}`, "2026-09-15T10:00:00Z");
            await save(`slow${index}`, "2026-09-15T12:00:00Z");
        }
        const hour = await countFunnel(projectId, funnel("1h"), scope(WEEK), NOW);
        expect(hour.steps[1]!.visitors).toBe(5);
        const day = await countFunnel(projectId, funnel("1d"), scope(WEEK), NOW);
        expect(day.steps[1]!.visitors).toBe(10);
    });

    it("starts each visitor at their first completion of step 1", async () => {
        // A first view outside the window of the save, and a second inside it:
        // only the first view starts the funnel, so the save is too late.
        for (let index = 0; index < 5; index += 1) {
            await view(`v${index}`, "2026-09-15T08:00:00Z");
            await view(`v${index}`, "2026-09-15T10:00:00Z");
            await save(`v${index}`, "2026-09-15T10:30:00Z");
        }
        const result = await countFunnel(projectId, funnel("1h"), scope(WEEK), NOW);
        expect(result.steps.map((step) => step.visitors)).toEqual([5, 0]);
    });

    it("withholds a step reached by fewer than 5, and shows nobody as 0", async () => {
        for (let index = 0; index < 6; index += 1) await view(`v${index}`, "2026-09-15T10:00:00Z");
        for (let index = 0; index < 3; index += 1) await save(`v${index}`, "2026-09-15T10:30:00Z");

        const some = await countFunnel(projectId, funnel(), scope(WEEK), NOW);
        expect(some.steps[1]).toEqual({
            goalId: saved,
            name: "Saved",
            visitors: null,
            withheld: true,
        });

        await prisma.event.deleteMany({ where: { projectId, name: "saved" } });
        const none = await countFunnel(projectId, funnel(), scope(WEEK), NOW);
        expect(none.steps[1]).toEqual({
            goalId: saved,
            name: "Saved",
            visitors: 0,
            withheld: false,
        });
    });

    it("holds no visitor identifier anywhere", async () => {
        await fiveConverting("visitor-identifier-");
        const result = await countFunnel(projectId, funnel(), scope(WEEK), NOW);
        expect(JSON.stringify(result)).not.toContain("visitor-identifier-");
    });

    it("covers the last 90 days at most, and says from when", async () => {
        await fiveConverting();
        const result = await countFunnel(projectId, funnel(), scope({ range: "365" }), NOW);
        expect(result.from).toBe(coverageStart(NOW).toISOString().slice(0, 10));
        expect(result.steps[0]!.visitors).toBe(5);
    });

    it("applies filters to the visitor-day of step 1", async () => {
        await fiveConverting("ca");
        await fiveConverting("us");
        for (let index = 0; index < 5; index += 1) {
            await prisma.userDay.create({
                data: {
                    projectId,
                    anonymousId: `ca${index}`,
                    day: new Date("2026-09-15"),
                    country: "CA",
                },
            });
            await prisma.userDay.create({
                data: {
                    projectId,
                    anonymousId: `us${index}`,
                    day: new Date("2026-09-15"),
                    country: "US",
                },
            });
        }
        const result = await countFunnel(
            projectId,
            funnel(),
            scope({ ...WEEK, filter: "country:CA" }),
            NOW,
        );
        expect(result.steps.map((step) => step.visitors)).toEqual([5, 5]);
    });
});
