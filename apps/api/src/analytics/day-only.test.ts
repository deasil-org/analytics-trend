import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { getVisitorTotals } from "./live.ts";
import { countDayOnlyVisitors, getRetentionCohorts } from "./queries.ts";

// A visitor counted without storing anything is known for one day only, so the
// reports leave them out of retention and new vs returning, and say how many.

const ACCOUNT = "vitest-day-only";
const MONDAY = new Date("2026-11-02T00:00:00Z");
const NEXT_MONDAY = new Date("2026-11-09T00:00:00Z");
const WEEK = { from: MONDAY, to: new Date("2026-11-15T00:00:00Z") };

let mixed: string;
let lasting: string;

function day(projectId: string, anonymousId: string, on: Date, extra: object = {}) {
    return { projectId, anonymousId, day: on, ...extra };
}

beforeAll(async () => {
    ({ projectId: mixed } = await provisionProject(ACCOUNT, "day-only-mixed", "web"));
    ({ projectId: lasting } = await provisionProject(ACCOUNT, "day-only-lasting", "web"));
    await prisma.userDay.createMany({
        data: [
            // One lasting visitor, back the next week.
            day(mixed, "lasting-1", MONDAY, { firstSeen: true, country: "CA" }),
            day(mixed, "lasting-1", NEXT_MONDAY, { country: "CA" }),
            // Three day-only visitors: two in Canada, one in France.
            day(mixed, "d_aaaaaaaaaaaaaaaaaaaaaa", MONDAY, { dayOnly: true, country: "CA" }),
            day(mixed, "d_bbbbbbbbbbbbbbbbbbbbbb", NEXT_MONDAY, { dayOnly: true, country: "CA" }),
            day(mixed, "d_cccccccccccccccccccccc", NEXT_MONDAY, { dayOnly: true, country: "FR" }),
            day(lasting, "lasting-2", MONDAY, { firstSeen: true }),
        ],
    });
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId: { in: [mixed, lasting] } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("day-only visitors in the reports", () => {
    it("retention cohorts leave day-only visitors out", async () => {
        const cohorts = await getRetentionCohorts(mixed, 4);
        expect(cohorts).toEqual([
            { cohortWeek: "2026-11-02", weekOffset: 0, users: 1 },
            { cohortWeek: "2026-11-02", weekOffset: 1, users: 1 },
        ]);
    });

    it("the count of day-only visitors respects the filters", async () => {
        expect(await countDayOnlyVisitors(mixed, WEEK.from, WEEK.to, [])).toBe(3);
        expect(
            await countDayOnlyVisitors(mixed, WEEK.from, WEEK.to, [
                { dimension: "country", value: "CA" },
            ]),
        ).toBe(2);
        expect(await countDayOnlyVisitors(mixed, MONDAY, MONDAY, [])).toBe(1);
    });

    it("new visitors never include day-only visitors", async () => {
        const totals = await getVisitorTotals(mixed, [], WEEK);
        expect(totals).toEqual({ visitors: 4, newVisitors: 1, dayOnlyVisitors: 3 });
    });

    it("a project with no day-only visitors reports zero", async () => {
        expect(await countDayOnlyVisitors(lasting, WEEK.from, WEEK.to, [])).toBe(0);
        const totals = await getVisitorTotals(lasting, [], WEEK);
        expect(totals.dayOnlyVisitors).toBe(0);
    });
});
