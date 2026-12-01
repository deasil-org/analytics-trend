import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { backfillVersions } from "./backfill.ts";

// The report opens with history, filled once from the raw
// events still held (the last 90 days), from each user-day's latest event that
// carried a version.

const ACCOUNT = "vitest-versions-backfill";
const DAY_MS = 86_400_000;
let withVersions: string;
let without: string;

const today = () => new Date(Math.floor(Date.now() / DAY_MS) * DAY_MS);
const daysAgo = (days: number, hour = 0) =>
    new Date(today().getTime() - days * DAY_MS + hour * 3_600_000);

async function event(projectId: string, anonymousId: string, ts: Date, appVersion: string | null) {
    await prisma.event.create({
        data: {
            projectId,
            name: "app_opened",
            anonymousId,
            ts,
            client: "app",
            clientVersion: "test",
            appVersion,
        },
    });
}

async function userDay(
    projectId: string,
    anonymousId: string,
    day: Date,
    version?: { appVersion: string; appVersionAt: Date },
) {
    await prisma.userDay.create({ data: { projectId, anonymousId, day, ...version } });
}

beforeEach(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId: withVersions } = await provisionProject(ACCOUNT, "backfill-app", "app"));
    ({ projectId: without } = await provisionProject(ACCOUNT, "backfill-site", "web"));
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

const row = (projectId: string, anonymousId: string, day: Date) =>
    prisma.userDay.findUniqueOrThrow({
        where: { projectId_anonymousId_day: { projectId, anonymousId, day } },
    });

describe("backfillVersions", () => {
    it("fills each user-day from its latest versioned event", async () => {
        await userDay(withVersions, "u1", daysAgo(3));
        await event(withVersions, "u1", daysAgo(3, 10), "2.3.0");
        await event(withVersions, "u1", daysAgo(3, 15), "2.4.0");
        await event(withVersions, "u1", daysAgo(3, 16), null);

        await backfillVersions({ projectIds: [withVersions] });

        expect(await row(withVersions, "u1", daysAgo(3))).toMatchObject({
            appVersion: "2.4.0",
            appVersionAt: daysAgo(3, 15),
        });
    });

    it("leaves a day whose stored version is later than the events", async () => {
        await userDay(withVersions, "u2", daysAgo(2), {
            appVersion: "2.5.0",
            appVersionAt: daysAgo(2, 20),
        });
        await event(withVersions, "u2", daysAgo(2, 10), "2.4.0");

        await backfillVersions({ projectIds: [withVersions] });

        expect((await row(withVersions, "u2", daysAgo(2))).appVersion).toBe("2.5.0");
    });

    it("leaves a day with no versioned events empty", async () => {
        await userDay(withVersions, "u3", daysAgo(4));
        await event(withVersions, "u3", daysAgo(4, 9), null);

        await backfillVersions({ projectIds: [withVersions] });

        expect((await row(withVersions, "u3", daysAgo(4))).appVersion).toBeNull();
    });

    it("changes nothing the second time", async () => {
        await userDay(withVersions, "u4", daysAgo(5));
        await event(withVersions, "u4", daysAgo(5, 9), "2.3.0");

        expect((await backfillVersions({ projectIds: [withVersions] })).days).toBe(1);
        expect((await backfillVersions({ projectIds: [withVersions] })).days).toBe(0);
    });

    it("keeps the version's time only for days a batch could still change", async () => {
        await userDay(withVersions, "u5", daysAgo(20));
        await event(withVersions, "u5", daysAgo(20, 9), "2.2.0");
        await userDay(withVersions, "u5", daysAgo(1));
        await event(withVersions, "u5", daysAgo(1, 9), "2.4.0");

        await backfillVersions({ projectIds: [withVersions] });

        expect(await row(withVersions, "u5", daysAgo(20))).toMatchObject({
            appVersion: "2.2.0",
            appVersionAt: null,
        });
        expect(await row(withVersions, "u5", daysAgo(1))).toMatchObject({
            appVersion: "2.4.0",
            appVersionAt: daysAgo(1, 9),
        });
    });

    it("marks a project with versions as having them, and only that one", async () => {
        await userDay(withVersions, "u6", daysAgo(6));
        await event(withVersions, "u6", daysAgo(6, 9), "2.3.0");
        await userDay(without, "w1", daysAgo(6));
        await event(without, "w1", daysAgo(6, 9), null);

        const result = await backfillVersions({ projectIds: [withVersions, without] });

        expect(result.projects).toBe(1);
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: withVersions } }))
                .versionsSeenAt,
        ).toEqual(daysAgo(6, 9));
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: without } })).versionsSeenAt,
        ).toBeNull();
    });
});
