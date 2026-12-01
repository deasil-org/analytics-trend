import type { Prisma } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { rollUpGoals } from "./rollup.ts";
import { parseGoal, REVENUE_CURRENCIES, ruleOf } from "./rule.ts";

// Revenue on goals: an event goal may name the
// property holding an amount and the one currency it is in. The daily totals
// sum it beside completions and conversions, with no conversion between
// currencies.

describe("a goal's revenue", () => {
    const parse = (input: object) =>
        parseGoal(
            { name: "Purchase", kind: "event", eventName: "checkout_completed", ...input },
            "web",
        );

    it("is read from a property, in one currency from the list", () => {
        expect(parse({ revenueKey: "amount", revenueCurrency: "USD" })).toEqual({
            ok: true,
            name: "Purchase",
            rule: {
                kind: "event",
                eventName: "checkout_completed",
                revenue: { key: "amount", currency: "USD" },
            },
        });
        expect(REVENUE_CURRENCIES).toEqual(expect.arrayContaining(["USD", "CAD", "EUR", "GBP"]));
    });

    it("goes with a property match too", () => {
        expect(
            parse({
                propertyKey: "plan",
                propertyValue: "pro",
                revenueKey: "amount",
                revenueCurrency: "EUR",
            }),
        ).toMatchObject({
            ok: true,
            rule: {
                propertyKey: "plan",
                propertyValue: "pro",
                revenue: { key: "amount", currency: "EUR" },
            },
        });
    });

    it.each([
        ["a property without a currency", { revenueKey: "amount" }, "revenueBoth"],
        ["a currency without a property", { revenueCurrency: "USD" }, "revenueBoth"],
        [
            "a currency not on the list",
            { revenueKey: "amount", revenueCurrency: "XYZ" },
            "chooseCurrency",
        ],
        [
            "one of AnalyticsTrend's own properties",
            { revenueKey: "$path", revenueCurrency: "USD" },
            "revenueOwnProperty",
        ],
    ])("refuses %s", (_, input, error) => {
        expect(parse(input)).toEqual({ ok: false, error });
    });

    it("is only for an event goal", () => {
        expect(
            parseGoal(
                {
                    name: "Thanks",
                    kind: "page",
                    path: "/thanks",
                    revenueKey: "amount",
                    revenueCurrency: "USD",
                },
                "web",
            ),
        ).toEqual({
            ok: false,
            error: "revenueEventOnly",
        });
    });

    it("is read back from a stored goal", () => {
        expect(
            ruleOf({
                kind: "event",
                eventName: "x",
                propertyKey: null,
                propertyValue: null,
                path: null,
                revenueKey: "amount",
                revenueCurrency: "CAD",
            }),
        ).toEqual({ kind: "event", eventName: "x", revenue: { key: "amount", currency: "CAD" } });
    });
});

const ACCOUNT = "vitest-goal-revenue";
const DAY = new Date("2026-09-09T00:00:00.000Z");
const NEXT = new Date("2026-09-10T00:00:00.000Z");
let projectId = "";

beforeEach(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "revenue-site", "web"));
});
afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

const buy = (anonymousId: string, props: Prisma.InputJsonObject) =>
    prisma.event.create({
        data: {
            projectId,
            name: "checkout_completed",
            anonymousId,
            ts: new Date(DAY.getTime() + 9 * 3_600_000),
            client: "web",
            clientVersion: "0.7.0",
            props,
        },
    });

describe("rolling up revenue", () => {
    it("sums the amount in total and per dimension, ignoring what is not a number", async () => {
        const goal = await prisma.goal.create({
            data: {
                projectId,
                name: "Purchase",
                kind: "event",
                eventName: "checkout_completed",
                revenueKey: "amount",
                revenueCurrency: "USD",
            },
        });
        await prisma.userDay.createMany({
            data: [
                { projectId, anonymousId: "a", day: DAY, source: "Newsletter" },
                { projectId, anonymousId: "b", day: DAY, source: "Newsletter" },
                { projectId, anonymousId: "c", day: DAY, source: "Google" },
            ],
        });
        await buy("a", { amount: 19.99 });
        await buy("b", { amount: "30" });
        await buy("c", { amount: "a lot" });
        await buy("c", {});

        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId], goalIds: [goal.id] });

        const rows = await prisma.dailyGoal.findMany({
            where: { goalId: goal.id, day: DAY },
            orderBy: [{ dimension: "asc" }, { value: "asc" }],
        });
        const of = (dimension: string, value: string) =>
            rows.find((row) => row.dimension === dimension && row.value === value);
        expect(Number(of("total", "")?.revenue)).toBe(49.99);
        expect(of("total", "")?.conversions).toBe(3);
        expect(Number(of("source", "Newsletter")?.revenue)).toBe(49.99);
        expect(Number(of("source", "Google")?.revenue)).toBe(0);
    });

    it("keeps no revenue for a goal without it", async () => {
        const goal = await prisma.goal.create({
            data: { projectId, name: "Purchase", kind: "event", eventName: "checkout_completed" },
        });
        await prisma.userDay.create({ data: { projectId, anonymousId: "a", day: DAY } });
        await buy("a", { amount: 10 });
        await rollUpGoals(DAY, NEXT, 1000, { projectIds: [projectId], goalIds: [goal.id] });
        const total = await prisma.dailyGoal.findFirstOrThrow({
            where: { goalId: goal.id, dimension: "total" },
        });
        expect(total.revenue).toBeNull();
    });
});
