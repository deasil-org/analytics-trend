import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { parseScope, type ScopeQuery } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { getVersions } from "./report.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// The Versions report: each bucket's users split by
// version, every user once per bucket, and the newest version by the day it
// was first seen, never by comparing version strings.

const ACCOUNT = "vitest-versions-report";
const EMAIL = "member@versions-report.test";
const NOW = new Date("2026-09-20T12:00:00Z");
let projectId: string;
const apps: ReturnType<typeof buildApp>[] = [];

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

async function seen(
    anonymousId: string,
    iso: string,
    appVersion: string | null,
    extra: { country?: string } = {},
) {
    await prisma.userDay.create({
        data: { projectId, anonymousId, day: day(iso), appVersion, ...extra },
    });
}

async function versions(query: ScopeQuery) {
    const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
    const parsed = parseScope(query, project, NOW);
    if (!parsed.ok) throw new Error(parsed.error);
    return getVersions(projectId, parsed.scope);
}

const sharesOf = (result: Awaited<ReturnType<typeof versions>>, label: string) =>
    Object.fromEntries(
        result.adoption.lines.map((line) => [
            line.value,
            line.points.find((point) => point.label === label)?.value ?? null,
        ]),
    );

async function clean() {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
}

beforeEach(async () => {
    await clean();
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const project = await prisma.project.create({
        data: {
            name: "Field Notes",
            kind: "app",
            writeKey: `wk_versions_report_${Date.now()}`,
            accountId: account.id,
            createdAt: day("2026-01-01"),
        },
    });
    projectId = project.id;
});

afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

describe("getVersions", () => {
    it("splits each day's users by version, as shares of those with one", async () => {
        await seen("a", "2026-09-15", "2.3.0");
        await seen("b", "2026-09-15", "2.3.0");
        await seen("c", "2026-09-15", "2.4.0");
        await seen("d", "2026-09-15", null);

        const result = await versions({ from: "2026-09-14", to: "2026-09-20" });

        expect(result.adoption.bucket).toBe("day");
        expect(sharesOf(result, "2026-09-15")).toEqual({ "2.4.0": 33.3, "2.3.0": 66.7 });
        expect(result.recorded).toBe(3);
        expect(result.unrecorded).toBe(1);
    });

    it("counts a user once in a week, on their latest day's version", async () => {
        // A 120-day range is counted by week.
        await seen("a", "2026-09-14", "2.3.0");
        await seen("a", "2026-09-16", "2.4.0");
        await seen("b", "2026-09-15", "2.3.0");

        const result = await versions({ from: "2026-05-24", to: "2026-09-20" });

        expect(result.adoption.bucket).toBe("week");
        expect(sharesOf(result, "2026-09-14")).toEqual({ "2.4.0": 50, "2.3.0": 50 });
    });

    it("keeps the five with most users and folds the rest into Other, every bucket adding up to 100", async () => {
        const counts: [string, number][] = [
            ["1.0", 6],
            ["1.1", 5],
            ["1.2", 4],
            ["1.3", 3],
            ["1.4", 2],
            ["1.5", 1],
            ["1.6", 1],
        ];
        let user = 0;
        for (const [version, n] of counts)
            for (let i = 0; i < n; i += 1) await seen(`u${(user += 1)}`, "2026-09-15", version);

        const result = await versions({ from: "2026-09-14", to: "2026-09-20" });

        expect(result.top.map((row) => row.value)).toEqual(["1.0", "1.1", "1.2", "1.3", "1.4"]);
        const shown = Object.values(sharesOf(result, "2026-09-15")).reduce(
            (sum: number, value) => sum + (value ?? 0),
            0,
        );
        const other =
            result.adoption.other?.find((point) => point.label === "2026-09-15")?.value ?? 0;
        expect(Math.abs(shown + other - 100)).toBeLessThanOrEqual(0.1);
        expect(other).toBeCloseTo(9.1, 1);
    });

    it("has no Other when five versions or fewer were seen", async () => {
        await seen("a", "2026-09-15", "2.3.0");
        expect(
            (await versions({ from: "2026-09-14", to: "2026-09-20" })).adoption.other,
        ).toBeNull();
    });

    it("calls the latest first seen the newest, however the strings sort", async () => {
        // 2.10.0 sorts before 2.9.0 as a string, and is newer by when it appeared.
        await seen("a", "2026-09-01", "2.9.0");
        await seen("a", "2026-09-15", "2.9.0");
        await seen("b", "2026-09-15", "2.10.0");

        const result = await versions({ from: "2026-09-14", to: "2026-09-20" });

        expect(result.newest).toBe("2.10.0");
        // First seen in the project, even before the range.
        expect(result.top.find((row) => row.value === "2.9.0")?.firstSeen).toBe("2026-09-01");
        expect(result.adoption.lines.map((line) => line.value)).toEqual(["2.10.0", "2.9.0"]);
    });

    it("breaks a tie on the first day by users, then by the later string", async () => {
        await seen("a", "2026-09-15", "3.0.0-a");
        await seen("b", "2026-09-15", "3.0.0-b");
        await seen("c", "2026-09-15", "3.0.0-b");
        expect((await versions({ from: "2026-09-14", to: "2026-09-20" })).newest).toBe("3.0.0-b");

        await seen("d", "2026-09-15", "3.0.0-a");
        expect((await versions({ from: "2026-09-14", to: "2026-09-20" })).newest).toBe("3.0.0-b");
        await seen("e", "2026-09-15", "3.0.0-c");
        await seen("f", "2026-09-15", "3.0.0-c");
        expect((await versions({ from: "2026-09-14", to: "2026-09-20" })).newest).toBe("3.0.0-c");
    });

    it("orders the chart's lines by first seen, newest first, whatever their users", async () => {
        await seen("a", "2026-09-10", "2.3.0");
        for (const id of ["b", "c", "d"]) await seen(id, "2026-09-15", "2.3.0");
        await seen("e", "2026-09-15", "2.4.0");

        const result = await versions({ from: "2026-09-14", to: "2026-09-20" });

        expect(result.top.map((row) => row.value)).toEqual(["2.3.0", "2.4.0"]);
        expect(result.adoption.lines.map((line) => line.value)).toEqual(["2.4.0", "2.3.0"]);
    });

    it("draws one version at 100, and a day with no versions as no data", async () => {
        await seen("a", "2026-09-15", "2.4.0");
        await seen("b", "2026-09-16", null);

        const result = await versions({ from: "2026-09-14", to: "2026-09-20" });

        expect(sharesOf(result, "2026-09-15")).toEqual({ "2.4.0": 100 });
        expect(sharesOf(result, "2026-09-16")).toEqual({ "2.4.0": null });
    });

    it("answers an empty range with no newest and nothing drawn", async () => {
        await seen("a", "2026-09-15", null);
        const result = await versions({ from: "2026-09-14", to: "2026-09-20" });
        expect(result).toMatchObject({ newest: null, top: [], recorded: 0, unrecorded: 1 });
        expect(result.adoption.lines).toEqual([]);
    });

    it("is narrowed by filters, a version filter included", async () => {
        await seen("a", "2026-09-15", "2.3.0", { country: "CA" });
        await seen("b", "2026-09-15", "2.4.0", { country: "US" });

        expect(
            (
                await versions({ from: "2026-09-14", to: "2026-09-20", filter: "country:CA" })
            ).top.map((row) => row.value),
        ).toEqual(["2.3.0"]);
        expect(
            (
                await versions({ from: "2026-09-14", to: "2026-09-20", filter: "version:2.4.0" })
            ).top.map((row) => row.value),
        ).toEqual(["2.4.0"]);
    });
});

describe("getVersions with a goal", () => {
    it("charts the goal's conversions and rate for each version and Other", async () => {
        const goal = await prisma.goal.create({
            data: {
                projectId,
                name: "Synced",
                kind: "event",
                eventName: "sync_finished",
                filledAt: NOW,
            },
        });
        const counts: [string, number][] = [
            ["1.0", 2],
            ["1.1", 2],
            ["1.2", 2],
            ["1.3", 2],
            ["1.4", 2],
            ["1.5", 2],
        ];
        let user = 0;
        for (const [version, n] of counts)
            for (let i = 0; i < n; i += 1) await seen(`u${(user += 1)}`, "2026-09-15", version);
        await prisma.dailyGoal.createMany({
            data: [
                {
                    goalId: goal.id,
                    projectId,
                    day: day("2026-09-15"),
                    dimension: "version",
                    value: "1.0",
                    completions: 1,
                    conversions: 1,
                },
                {
                    goalId: goal.id,
                    projectId,
                    day: day("2026-09-15"),
                    dimension: "version",
                    value: "1.5",
                    completions: 2,
                    conversions: 2,
                },
            ],
        });
        const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
        const parsed = parseScope({ from: "2026-09-14", to: "2026-09-20" }, project, NOW);
        if (!parsed.ok) throw new Error(parsed.error);

        const result = await getVersions(projectId, parsed.scope, {
            goal: { id: goal.id, rule: { kind: "event", eventName: "sync_finished" } },
            now: NOW,
        });

        const at = (points: { label: string }[] | undefined) =>
            points?.find((point) => point.label === "2026-09-15");
        expect(result.goalSeries?.lines.map((line) => line.value)).toEqual(
            result.adoption.lines.map((line) => line.value),
        );
        expect(
            at(result.goalSeries?.lines.find((line) => line.value === "1.0")?.points),
        ).toMatchObject({ conversions: 1, rate: 50 });
        // 1.5 is the sixth version, so it is Other.
        expect(at(result.goalSeries?.other ?? undefined)).toMatchObject({
            conversions: 2,
            rate: 100,
        });
        expect(
            (await versions({ from: "2026-09-14", to: "2026-09-20" })).goalSeries,
        ).toBeUndefined();
    });
});

describe("GET /api/projects/:id/versions", () => {
    it("answers a member, and no one else", async () => {
        await seen("a", "2026-09-15", "2.4.0");
        await prisma.user.create({
            data: {
                email: EMAIL,
                passwordHash: await hashPassword("a-long-enough-password"),
                memberships: {
                    create: {
                        accountId: (
                            await prisma.project.findUniqueOrThrow({ where: { id: projectId } })
                        ).accountId,
                        role: "read",
                    },
                },
            },
        });
        await listEveryProject(
            (await prisma.project.findUniqueOrThrow({ where: { id: projectId } })).accountId,
        );
        const app = buildApp();
        apps.push(app);
        const cookie = (
            await injectSignIn(app, {
                payload: { email: EMAIL, password: "a-long-enough-password" },
            })
        ).headers["set-cookie"] as string;

        const member = await app.inject({
            method: "GET",
            url: `/api/projects/${projectId}/versions?from=2026-09-14&to=2026-09-20`,
            headers: { cookie },
        });
        expect(member.statusCode).toBe(200);
        expect(member.json()).toMatchObject({
            newest: "2.4.0",
            scope: { from: expect.any(String) },
        });

        expect(
            (
                await app.inject({
                    method: "GET",
                    url: `/api/projects/${projectId}/versions?range=30`,
                })
            ).statusCode,
        ).toBe(401);
        expect(
            (
                await app.inject({
                    method: "GET",
                    url: `/api/projects/${projectId}/versions?range=nope`,
                    headers: { cookie },
                })
            ).statusCode,
        ).toBe(400);
    });
});
