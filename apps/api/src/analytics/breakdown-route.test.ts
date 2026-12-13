import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

async function makeAccount(name: string, email: string): Promise<string> {
    const account = await prisma.account.create({ data: { name } });
    await prisma.user.create({
        data: {
            email,
            passwordHash: await hashPassword("a-long-enough-password"),
            memberships: { create: { accountId: account.id, role: "read" } },
        },
    });
    return account.id;
}

async function sessionFor(app: ReturnType<typeof buildApp>, email: string): Promise<string> {
    const response = await injectSignIn(app, {
        headers: { "content-type": "application/json" },
        payload: { email, password: "a-long-enough-password" },
    });
    return response.headers["set-cookie"] as string;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@breakdown-route.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-breakdown-route" } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function setUp() {
    const accountId = await makeAccount("vitest-breakdown-route-a", "a@breakdown-route.test");
    const project = await prisma.project.create({
        data: {
            name: "Mine",
            kind: "web",
            writeKey: "wk_breakdown_route_a",
            accountId,
            createdAt: new Date("2026-01-01T00:00:00Z"),
        },
    });
    const day = new Date("2026-09-15T00:00:00Z");
    await prisma.userDay.createMany({
        data: [
            {
                projectId: project.id,
                anonymousId: "a",
                day,
                country: "CA",
                region: "Ontario",
                browser: "Chrome",
            },
            {
                projectId: project.id,
                anonymousId: "b",
                day,
                country: "CA",
                region: "Québec",
                browser: "Safari",
            },
            {
                projectId: project.id,
                anonymousId: "c",
                day,
                country: "US",
                region: "Vermont",
                browser: "Chrome",
            },
        ],
    });
    const app = buildTestApp();
    const cookie = await sessionFor(app, "a@breakdown-route.test");
    const get = (query: string) =>
        app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/breakdown?${query}`,
            headers: { cookie },
        });
    await listEveryProject(accountId);
    return { project, app, cookie, get };
}

const WEEK = "from=2026-09-14&to=2026-09-20";

describe("GET /api/projects/:id/breakdown", () => {
    it("requires a session", async () => {
        const response = await buildTestApp().inject({
            method: "GET",
            url: "/api/projects/whatever/breakdown?dimension=country",
        });
        expect(response.statusCode).toBe(401);
    });

    it("answers another account's project as it answers one that does not exist", async () => {
        const { get } = await setUp();
        const otherAccount = await makeAccount(
            "vitest-breakdown-route-b",
            "b@breakdown-route.test",
        );
        const theirs = await prisma.project.create({
            data: {
                name: "Theirs",
                kind: "web",
                writeKey: "wk_breakdown_route_b",
                accountId: otherAccount,
            },
        });
        const app = buildTestApp();
        const cookie = await sessionFor(app, "a@breakdown-route.test");
        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${theirs.id}/breakdown?dimension=country`,
            headers: { cookie },
        });
        const missing = await get("dimension=country").then(() =>
            app.inject({
                method: "GET",
                url: "/api/projects/no-such-project/breakdown?dimension=country",
                headers: { cookie },
            }),
        );

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual(missing.json());
    });

    it("adds a goal's figures to each row, and refuses another project's goal", async () => {
        const { project, get } = await setUp();
        const goal = await prisma.goal.create({
            data: {
                projectId: project.id,
                name: "Clicked",
                kind: "event",
                eventName: "click",
                filledAt: new Date(),
            },
        });
        await prisma.dailyGoal.create({
            data: {
                goalId: goal.id,
                projectId: project.id,
                day: new Date("2026-09-15T00:00:00Z"),
                dimension: "country",
                value: "CA",
                completions: 4,
                conversions: 1,
            },
        });

        const body = (await get(`dimension=country&${WEEK}&goal=${goal.id}`)).json();
        expect(body.goal).toBe(goal.id);
        expect(body.goalFrom).toBeNull();
        expect(body.rows.find((row: { value: string }) => row.value === "CA")).toMatchObject({
            completions: 4,
            conversions: 1,
            conversionRate: 0.5,
        });
        expect(body.rows.find((row: { value: string }) => row.value === "US")).toMatchObject({
            completions: 0,
            conversionRate: 0,
        });

        const otherAccount = await prisma.account.create({
            data: { name: "vitest-breakdown-route-goal" },
        });
        const theirs = await prisma.project.create({
            data: {
                name: "Theirs",
                kind: "web",
                writeKey: "wk_breakdown_route_goal",
                accountId: otherAccount.id,
            },
        });
        const theirGoal = await prisma.goal.create({
            data: { projectId: theirs.id, name: "Theirs", kind: "event", eventName: "x" },
        });
        expect((await get(`dimension=country&${WEEK}&goal=${theirGoal.id}`)).statusCode).toBe(404);
    });

    it("reports a dimension for the scope, under its filters", async () => {
        const { get } = await setUp();
        const response = await get(`dimension=country&${WEEK}&filter=browser:Chrome`);

        expect(response.statusCode).toBe(200);
        const body = response.json();
        expect(body.scope).toEqual({
            from: "2026-09-14",
            to: "2026-09-20",
            previous: { from: "2026-09-07", to: "2026-09-13" },
            filters: [{ dimension: "browser", value: "Chrome" }],
        });
        expect(body.dimension).toBe("country");
        expect(body.rows).toEqual([
            { value: "CA", visitors: 1, newVisitors: 0, previous: 0 },
            { value: "US", visitors: 1, newVisitors: 0, previous: 0 },
        ]);
        expect(body.recorded).toBe(2);
        expect(body.series.bucket).toBe("day");
        expect(body.series.lines.map((line: { value: string }) => line.value)).toEqual([
            "CA",
            "US",
        ]);
        expect(body).not.toHaveProperty("regionsListed");
    });

    it("drills into a country's regions, saying whether they are recorded", async () => {
        const { get } = await setUp();
        const response = await get(`dimension=region&${WEEK}&filter=country:CA`);

        expect(response.statusCode).toBe(200);
        expect(response.json().rows.map((row: { value: string }) => row.value)).toEqual([
            "Ontario",
            "Québec",
        ]);
        expect(response.json().regionsListed).toBe(true);
    });

    it("refuses a dimension it does not know, a region without its country, a bad filter and a backwards range", async () => {
        const { get } = await setUp();

        const city = await get(`dimension=city&${WEEK}`);
        expect(city.statusCode).toBe(400);
        expect(city.json().error).toMatch(/dimension/);

        expect((await get(`${WEEK}`)).statusCode).toBe(400);

        const region = await get(`dimension=region&${WEEK}`);
        expect(region.statusCode).toBe(400);
        expect(region.json().error).toMatch(/country/);

        const filter = await get(`dimension=country&${WEEK}&filter=planet:Mars`);
        expect(filter.statusCode).toBe(400);
        expect(filter.json().error).toMatch(/filter/);
        expect(filter.json().error).not.toContain("Mars");

        const backwards = await get("dimension=country&from=2026-09-20&to=2026-09-14");
        expect(backwards.statusCode).toBe(400);
        expect(backwards.json().error).toMatch(/from/);
    });
});

describe("GET /api/projects/:id/breakdown by language", () => {
    // a and b in Canada read French and English, c in the US English; d in
    // Brazil Portuguese, and e in Brazil sent no language.
    async function withLanguages() {
        const context = await setUp();
        const { project } = context;
        const day = new Date("2026-09-15T00:00:00Z");
        await prisma.userDay.update({
            where: { projectId_anonymousId_day: { projectId: project.id, anonymousId: "a", day } },
            data: { language: "fr" },
        });
        await prisma.userDay.updateMany({
            where: { projectId: project.id, anonymousId: { in: ["b", "c"] } },
            data: { language: "en" },
        });
        await prisma.userDay.createMany({
            data: [
                { projectId: project.id, anonymousId: "d", day, country: "BR", language: "pt" },
                { projectId: project.id, anonymousId: "e", day, country: "BR" },
            ],
        });
        return context;
    }
    const rowsOf = (body: { rows: { value: string; visitors: number }[] }) =>
        body.rows.map((row) => [row.value, row.visitors]);

    it("breaks visitors down by language, leaving the unrecorded out", async () => {
        const { get } = await withLanguages();
        const body = (await get(`dimension=language&${WEEK}`)).json();
        expect(rowsOf(body)[0]).toEqual(["en", 2]);
        expect(rowsOf(body).slice(1).sort()).toEqual([
            ["fr", 1],
            ["pt", 1],
        ]);
        expect(body.unrecorded).toBe(1);
    });

    it("lists a country's languages, and a language's countries", async () => {
        const { get } = await withLanguages();
        expect(
            rowsOf((await get(`dimension=language&${WEEK}&filter=country:CA`)).json()).sort(),
        ).toEqual([
            ["en", 1],
            ["fr", 1],
        ]);
        expect(
            rowsOf((await get(`dimension=country&${WEEK}&filter=language:en`)).json()).sort(),
        ).toEqual([
            ["CA", 1],
            ["US", 1],
        ]);
    });

    it("still needs a country for regions, whatever language is chosen", async () => {
        const { get } = await withLanguages();
        expect((await get(`dimension=region&${WEEK}&filter=language:en`)).statusCode).toBe(400);
    });

    it("adds a goal's figures by language, and zeros where none were rolled up", async () => {
        const { project, get } = await withLanguages();
        const goal = await prisma.goal.create({
            data: {
                projectId: project.id,
                name: "Clicked",
                kind: "event",
                eventName: "click",
                filledAt: new Date(),
            },
        });
        await prisma.dailyGoal.create({
            data: {
                goalId: goal.id,
                projectId: project.id,
                day: new Date("2026-09-15T00:00:00Z"),
                dimension: "language",
                value: "en",
                completions: 3,
                conversions: 1,
            },
        });
        const response = await get(`dimension=language&${WEEK}&goal=${goal.id}`);
        expect(response.statusCode).toBe(200);
        const rows = response.json().rows as {
            value: string;
            conversions: number;
            completions: number;
        }[];
        expect(rows.find((row) => row.value === "en")).toMatchObject({
            completions: 3,
            conversions: 1,
        });
        expect(rows.find((row) => row.value === "pt")).toMatchObject({ completions: 0 });
    });
});

// The version is a dimension like any other, from the
// user-day's own version.
describe("GET /api/projects/:id/breakdown by version", () => {
    // a and b in Canada run 2.4.0, c in the US 2.3.0; d sent no version.
    async function withVersions() {
        const context = await setUp();
        const { project } = context;
        await prisma.userDay.updateMany({
            where: { projectId: project.id, anonymousId: { in: ["a", "b"] } },
            data: { appVersion: "2.4.0" },
        });
        await prisma.userDay.updateMany({
            where: { projectId: project.id, anonymousId: "c" },
            data: { appVersion: "2.3.0" },
        });
        await prisma.userDay.create({
            data: {
                projectId: project.id,
                anonymousId: "d",
                day: new Date("2026-09-15T00:00:00Z"),
                country: "US",
            },
        });
        return context;
    }
    const rowsOf = (body: { rows: { value: string; visitors: number }[] }) =>
        body.rows.map((row) => [row.value, row.visitors]);

    it("breaks users down by version, counting those with none apart", async () => {
        const { get } = await withVersions();
        const body = (await get(`dimension=version&${WEEK}`)).json();
        expect(rowsOf(body)).toEqual([
            ["2.4.0", 2],
            ["2.3.0", 1],
        ]);
        expect(body.unrecorded).toBe(1);
    });

    // The newest by when it first appeared, as the Versions report says, so the
    // table and an AI client mark the same one.
    it("names the newest version, and no newest for another dimension", async () => {
        const { project, get } = await withVersions();
        await prisma.userDay.create({
            data: {
                projectId: project.id,
                anonymousId: "c",
                day: new Date("2026-09-01T00:00:00Z"),
                appVersion: "2.3.0",
            },
        });
        expect((await get(`dimension=version&${WEEK}`)).json().newest).toBe("2.4.0");
        expect((await get(`dimension=country&${WEEK}`)).json().newest).toBeUndefined();
    });

    it("narrows any report to one version", async () => {
        const { get } = await withVersions();
        expect(
            rowsOf((await get(`dimension=country&${WEEK}&filter=version:2.4.0`)).json()),
        ).toEqual([["CA", 2]]);
        expect(rowsOf((await get(`dimension=version&${WEEK}&filter=country:US`)).json())).toEqual([
            ["2.3.0", 1],
        ]);
    });

    it("adds a goal's figures by version", async () => {
        const { project, get } = await withVersions();
        const goal = await prisma.goal.create({
            data: {
                projectId: project.id,
                name: "Synced",
                kind: "event",
                eventName: "sync_finished",
                filledAt: new Date(),
            },
        });
        await prisma.dailyGoal.create({
            data: {
                goalId: goal.id,
                projectId: project.id,
                day: new Date("2026-09-15T00:00:00Z"),
                dimension: "version",
                value: "2.4.0",
                completions: 4,
                conversions: 2,
            },
        });
        const rows = (await get(`dimension=version&${WEEK}&goal=${goal.id}`)).json().rows as {
            value: string;
            conversions: number;
            completions: number;
        }[];
        expect(rows.find((row) => row.value === "2.4.0")).toMatchObject({
            completions: 4,
            conversions: 2,
        });
        expect(rows.find((row) => row.value === "2.3.0")).toMatchObject({ completions: 0 });
    });

    // With a goal, the trend above the table charts it: each charted value's
    // conversions and rate per day.
    it("charts a goal's conversions and rate for the values it draws", async () => {
        const { project, get } = await withVersions();
        const goal = await prisma.goal.create({
            data: {
                projectId: project.id,
                name: "Synced",
                kind: "event",
                eventName: "sync_finished",
                filledAt: new Date(),
            },
        });
        await prisma.dailyGoal.create({
            data: {
                goalId: goal.id,
                projectId: project.id,
                day: new Date("2026-09-15T00:00:00Z"),
                dimension: "version",
                value: "2.4.0",
                completions: 4,
                conversions: 1,
            },
        });
        const body = (await get(`dimension=version&${WEEK}&goal=${goal.id}`)).json();
        const line = body.goalSeries.lines.find(
            (each: { value: string }) => each.value === "2.4.0",
        );
        expect(
            line.points.find((point: { label: string }) => point.label === "2026-09-15"),
        ).toEqual({ label: "2026-09-15", conversions: 1, rate: 50 });
        expect((await get(`dimension=version&${WEEK}`)).json().goalSeries).toBeUndefined();
    });
});
