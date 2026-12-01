import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { runRollup } from "./rollup.ts";

// A failing visits pass must not skip the raw-event prune that follows it
// (privacy promise 1.9; visits final review): the prune runs, and the run
// still fails so the job logs it.
vi.mock("../visits/rollup.ts", () => ({
    rollUpWebsiteVisits: vi.fn(async () => {
        throw new Error("visits pass failed");
    }),
}));

const ACCOUNT = "vitest-rollup-isolation";
const NOW = new Date("2026-09-09T12:00:00.000Z");
let projectId: string;

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "isolation", "web"));
});
afterAll(async () => {
    await prisma.dailyEventCount.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("runRollup when the visits pass fails", () => {
    it("still prunes raw events past retention, then reports the failure", async () => {
        await prisma.event.create({
            data: {
                projectId,
                name: "page_view",
                anonymousId: "old",
                ts: new Date("2026-05-01T10:00:00.000Z"),
                client: "web",
                clientVersion: "0.6.0",
            },
        });
        await expect(runRollup({ now: NOW, projectIds: [projectId] })).rejects.toThrow(
            "visits pass failed",
        );
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
    });
});
