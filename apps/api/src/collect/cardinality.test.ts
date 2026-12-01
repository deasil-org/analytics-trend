import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LIMITS } from "@analyticstrend/event-schema";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { filterByCardinality } from "./cardinality.ts";

const ACCOUNT = "vitest-cardinality";
let projectId: string;

beforeAll(async () => {
    ({ projectId } = await provisionProject(ACCOUNT, "cardinality-project", "extension"));
    // Seed the project right up to the cap with already-known names.
    await prisma.dailyEventCount.createMany({
        data: Array.from({ length: LIMITS.MAX_DISTINCT_EVENT_NAMES }, (_, index) => ({
            projectId,
            day: new Date("2026-09-01T00:00:00.000Z"),
            name: `known_${index}`,
            count: 1,
        })),
    });
});

afterAll(async () => {
    await prisma.dailyEventCount.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("filterByCardinality", () => {
    it("always allows names the project already uses", async () => {
        const result = await filterByCardinality(projectId, ["known_0", "known_1"]);
        expect(result.allowed).toEqual(["known_0", "known_1"]);
        expect(result.rejected).toEqual([]);
    });

    it("rejects new names once the project is at the cap", async () => {
        const result = await filterByCardinality(projectId, ["known_0", "brand_new_name"]);
        expect(result.allowed).toEqual(["known_0"]);
        expect(result.rejected).toEqual(["brand_new_name"]);
    });

    it("allows new names for a project under the cap", async () => {
        const { projectId: freshId } = await provisionProject(
            ACCOUNT,
            "fresh-project",
            "extension",
        );
        const result = await filterByCardinality(freshId, ["first_event"]);
        expect(result.allowed).toEqual(["first_event"]);
    });

    // The cap treats a name as known if it is in DailyEventCount or in raw
    // events inside this lookback. When the lookback was shorter than the
    // acceptance window, a name stamped three to seven days back satisfied
    // neither, never counted against the budget, and the cap could be bypassed
    // by back-dating. The timestamp is derived from MAX_CLOCK_SKEW_MS and
    // asserted to be acceptable, so it pins the real invariant rather than a
    // date that happens to work.
    it("counts a name back-dated to the edge of the acceptance window", async () => {
        const { projectId: backdatedId } = await provisionProject(
            ACCOUNT,
            "backdated-project",
            "extension",
        );
        const now = new Date("2026-09-09T12:00:00.000Z");
        const edge = new Date(now.getTime() - LIMITS.MAX_CLOCK_SKEW_MS + 60_000);
        expect(Math.abs(edge.getTime() - now.getTime())).toBeLessThanOrEqual(
            LIMITS.MAX_CLOCK_SKEW_MS,
        );

        await prisma.event.createMany({
            data: Array.from({ length: LIMITS.MAX_DISTINCT_EVENT_NAMES }, (_, index) => ({
                projectId: backdatedId,
                name: `backdated_${index}`,
                anonymousId: "anon-backdated",
                ts: edge,
                client: "extension",
                clientVersion: "0.1.0",
            })),
        });

        const result = await filterByCardinality(
            backdatedId,
            ["backdated_0", "brand_new_name"],
            now,
        );
        expect(result.allowed).toEqual(["backdated_0"]);
        expect(result.rejected).toEqual(["brand_new_name"]);
    });

    it("counts names from raw events the rollup has not summarised yet", async () => {
        const { projectId: unrolledId } = await provisionProject(
            ACCOUNT,
            "unrolled-project",
            "extension",
        );

        await prisma.event.createMany({
            data: Array.from({ length: LIMITS.MAX_DISTINCT_EVENT_NAMES }, (_, index) => ({
                projectId: unrolledId,
                name: `raw_${index}`,
                anonymousId: "anon-unrolled",
                ts: new Date(),
                client: "extension",
                clientVersion: "0.1.0",
            })),
        });

        const result = await filterByCardinality(unrolledId, ["raw_0", "brand_new_name"]);
        expect(result.allowed).toEqual(["raw_0"]);
        expect(result.rejected).toEqual(["brand_new_name"]);
    });
});

describe("filterByCardinality and page_engagement", () => {
    it("never counts page_engagement toward the name limit, and always allows it", async () => {
        const { allowed, rejected } = await filterByCardinality(projectId, [
            "page_engagement",
            "known_0",
        ]);
        expect(allowed.sort()).toEqual(["known_0", "page_engagement"]);
        expect(rejected).toEqual([]);
    });
});
