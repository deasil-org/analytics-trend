import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { getActiveUsers, getRetentionCohorts, getTopEvents } from "./queries.ts";

const ACCOUNT = "vitest-queries";
let projectId: string;

// Fixture: three users with deliberately different retention shapes.
//   alice  — active in week 0 and week 1 (retained)
//   bob    — active in week 0 only (churned)
//   carol  — first seen in week 1 (a later cohort)
const MONDAY_W0 = "2026-08-31"; // ISO week start
const MONDAY_W1 = "2026-09-07";

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "queries-project", "extension"));

    await prisma.userDay.createMany({
        data: [
            {
                projectId,
                anonymousId: "alice",
                day: new Date(`${MONDAY_W0}T00:00:00.000Z`),
                firstSeen: true,
            },
            { projectId, anonymousId: "alice", day: new Date(`${MONDAY_W1}T00:00:00.000Z`) },
            {
                projectId,
                anonymousId: "bob",
                day: new Date(`${MONDAY_W0}T00:00:00.000Z`),
                firstSeen: true,
            },
            {
                projectId,
                anonymousId: "carol",
                day: new Date(`${MONDAY_W1}T00:00:00.000Z`),
                firstSeen: true,
            },
        ],
    });

    await prisma.dailyEventCount.createMany({
        data: [
            {
                projectId,
                day: new Date(`${MONDAY_W1}T00:00:00.000Z`),
                name: "popup_opened",
                count: 40,
            },
            {
                projectId,
                day: new Date(`${MONDAY_W1}T00:00:00.000Z`),
                name: "session_saved",
                count: 10,
            },
            {
                projectId,
                day: new Date(`${MONDAY_W0}T00:00:00.000Z`),
                name: "popup_opened",
                count: 5,
            },
        ],
    });
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.dailyEventCount.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("getActiveUsers", () => {
    it("counts distinct users for the day, week and month windows", async () => {
        const result = await getActiveUsers(projectId, new Date(`${MONDAY_W1}T12:00:00.000Z`));
        expect(result.dau).toBe(2); // alice + carol
        expect(result.wau).toBe(2);
        expect(result.mau).toBe(3); // + bob, within 30 days
    });
});

describe("getTopEvents", () => {
    it("sums rollup counts across the range, most frequent first", async () => {
        const events = await getTopEvents(
            projectId,
            new Date(`${MONDAY_W0}T00:00:00.000Z`),
            new Date(`${MONDAY_W1}T23:59:59.000Z`),
        );
        expect(events).toEqual([
            { name: "popup_opened", count: 45 },
            { name: "session_saved", count: 10 },
        ]);
    });
});

describe("getRetentionCohorts", () => {
    it("puts users in their first-seen week and counts later activity by offset", async () => {
        const cohorts = await getRetentionCohorts(projectId);

        const week0 = cohorts.filter((row) => row.cohortWeek === MONDAY_W0);
        expect(week0.find((row) => row.weekOffset === 0)?.users).toBe(2); // alice + bob
        expect(week0.find((row) => row.weekOffset === 1)?.users).toBe(1); // alice only

        const week1 = cohorts.filter((row) => row.cohortWeek === MONDAY_W1);
        expect(week1.find((row) => row.weekOffset === 0)?.users).toBe(1); // carol
    });

    it("excludes activity beyond the requested number of weeks", async () => {
        const cohorts = await getRetentionCohorts(projectId, 1);

        const week0 = cohorts.filter((row) => row.cohortWeek === MONDAY_W0);
        expect(week0.find((row) => row.weekOffset === 0)?.users).toBe(2);
        expect(week0.find((row) => row.weekOffset === 1)).toBeUndefined();
    });

    // A fractional `weeks` would otherwise reach SQL as a double and silently
    // produce a 10.5-day boundary; zero and negatives would return an empty
    // grid that looks like real data. A route parsing a query parameter
    // should get an error, not a plausible answer.
    it("rejects a weeks value that is not a positive integer", async () => {
        await expect(getRetentionCohorts(projectId, 1.5)).rejects.toThrow(/positive integer/);
        await expect(getRetentionCohorts(projectId, 0)).rejects.toThrow(/positive integer/);
        await expect(getRetentionCohorts(projectId, -1)).rejects.toThrow(/positive integer/);
    });
});

describe("getTopEvents input validation", () => {
    it("rejects a limit that is not a positive integer", async () => {
        const from = new Date(`${MONDAY_W0}T00:00:00.000Z`);
        const to = new Date(`${MONDAY_W1}T00:00:00.000Z`);

        await expect(getTopEvents(projectId, from, to, 0)).rejects.toThrow(/positive integer/);
        await expect(getTopEvents(projectId, from, to, 2.5)).rejects.toThrow(/positive integer/);
    });
});
