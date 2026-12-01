import { Prisma } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { coverageStart } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { backfillVisits } from "./backfill.ts";

// The one-off fill of the last 90 days.

const ACCOUNT = "vitest-visits-backfill";
const DAY_MS = 86_400_000;
const now = new Date();
const DAY = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 3 * DAY_MS,
);
let projectId: string;

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "backfill", "web"));
});
beforeEach(async () => {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.dailyVisit.deleteMany({ where: { projectId } });
    await prisma.project.update({
        where: { id: projectId },
        data: { visitsFrom: null, createdAt: new Date(now.getTime() - 120 * DAY_MS) },
    });
});
afterAll(async () => {
    await prisma.dailyVisit.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

const page = (ts: Date) =>
    prisma.event.create({
        data: {
            projectId,
            anonymousId: "v",
            ts,
            name: "page_view",
            props: { $path: "/" } as Prisma.InputJsonObject,
            client: "web",
            clientVersion: "0.6.0",
        },
    });
const tenAm = new Date(DAY.getTime() + 10 * 3_600_000);

describe("backfillVisits", () => {
    it("fills the raw-event window and marks where visits are counted from", async () => {
        await page(tenAm);
        const result = await backfillVisits({ now, projectIds: [projectId] });
        expect(await prisma.dailyVisit.count({ where: { projectId, dimension: "all" } })).toBe(1);
        const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
        expect(project.visitsFrom?.toISOString().slice(0, 10)).toBe(result.from);
        expect(result.from).toBe(coverageStart(now).toISOString().slice(0, 10));
    });

    it("is safe to run twice", async () => {
        await page(tenAm);
        await backfillVisits({ now, projectIds: [projectId] });
        const first = await prisma.dailyVisit.findMany({
            where: { projectId },
            orderBy: [{ day: "asc" }, { dimension: "asc" }, { value: "asc" }],
        });
        await backfillVisits({ now, projectIds: [projectId] });
        expect(
            await prisma.dailyVisit.findMany({
                where: { projectId },
                orderBy: [{ day: "asc" }, { dimension: "asc" }, { value: "asc" }],
            }),
        ).toEqual(first);
    });

    it("leaves visitsFrom null on a website created inside the window", async () => {
        await prisma.project.update({ where: { id: projectId }, data: { createdAt: DAY } });
        await backfillVisits({ now, projectIds: [projectId] });
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: projectId } })).visitsFrom,
        ).toBeNull();
    });
});

describe("backfillVisits, run again later", () => {
    it("leaves a website counted since its start unmarked, however late it is run again", async () => {
        // Created 20 days ago, with visits counted from then; a second run 100
        // days on would otherwise find it older than its own window and mark it.
        const created = new Date(DAY.getTime() - 17 * DAY_MS);
        await prisma.project.update({ where: { id: projectId }, data: { createdAt: created } });
        await prisma.dailyVisit.create({
            data: {
                projectId,
                day: created,
                dimension: "all",
                value: "",
                visits: 3,
                bounces: 1,
                seconds: 90n,
            },
        });
        await backfillVisits({
            now: new Date(now.getTime() + 100 * DAY_MS),
            projectIds: [projectId],
        });
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: projectId } })).visitsFrom,
        ).toBeNull();
    });
});
