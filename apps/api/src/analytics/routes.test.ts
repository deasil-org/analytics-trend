import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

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
            memberships: { create: { accountId: account.id, role: "admin" } },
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
    await prisma.user.deleteMany({ where: { email: { endsWith: "@analytics.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-analytics" } } });
}

beforeEach(clean);

afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

describe("analytics read API", () => {
    it("requires a session", async () => {
        const response = await buildTestApp().inject({
            method: "GET",
            url: "/api/projects/whatever/overview",
        });

        expect(response.statusCode).toBe(401);
    });

    it("returns an overview for the session account's own project", async () => {
        const accountId = await makeAccount("vitest-analytics-a", "a@analytics.test");
        const project = await prisma.project.create({
            data: {
                name: "Mine",
                kind: "web",
                writeKey: "wk_analytics_a",
                accountId,
                createdAt: new Date(Date.UTC(2026, 8, 1)),
            },
        });
        const day = new Date(Date.UTC(2026, 8, 9));
        await prisma.userDay.create({
            data: { projectId: project.id, anonymousId: "u1", day, firstSeen: true },
        });
        await prisma.dailyEventCount.create({
            data: { projectId: project.id, day, name: "page_view", count: 4 },
        });
        await prisma.event.create({
            data: {
                projectId: project.id,
                name: "uninstall",
                anonymousId: "u1",
                ts: day,
                client: "extension",
                clientVersion: "0.1.0",
            },
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "a@analytics.test");
        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/overview?from=2026-09-03&to=2026-09-09`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        const body = response.json();
        expect(body.activeUsers.dau).toBe(1);
        expect(body.topEvents).toContainEqual({ name: "page_view", count: 4 });
        expect(body.installs).toBe(1);
        expect(body.uninstalls).toBe(1);
    });

    it("404s another account's project rather than revealing it exists", async () => {
        await makeAccount("vitest-analytics-owner", "owner@analytics.test");
        const other = await makeAccount("vitest-analytics-other", "other@analytics.test");
        const theirs = await prisma.project.create({
            data: {
                name: "Theirs",
                kind: "web",
                writeKey: "wk_analytics_theirs",
                accountId: other,
            },
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "owner@analytics.test");

        // One customer reading another's numbers is the same class of failure as
        // reading their write key, and 403 would confirm the project exists.
        for (const path of ["overview", "events", "retention"]) {
            const response = await app.inject({
                method: "GET",
                url: `/api/projects/${theirs.id}/${path}`,
                headers: { cookie },
            });
            expect(response.statusCode).toBe(404);
        }
    });

    it("returns event counts with their daily series", async () => {
        const accountId = await makeAccount("vitest-analytics-ev", "ev@analytics.test");
        const project = await prisma.project.create({
            data: {
                name: "Events",
                kind: "web",
                writeKey: "wk_analytics_ev",
                accountId,
                createdAt: new Date(Date.UTC(2026, 7, 1)),
            },
        });
        await prisma.dailyEventCount.createMany({
            data: [
                {
                    projectId: project.id,
                    day: new Date(Date.UTC(2026, 8, 8)),
                    name: "page_view",
                    count: 2,
                },
                {
                    projectId: project.id,
                    day: new Date(Date.UTC(2026, 8, 9)),
                    name: "page_view",
                    count: 5,
                },
            ],
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "ev@analytics.test");
        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/events?from=2026-09-01&to=2026-09-09`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        const body = response.json();
        expect(body.scope).toMatchObject({ from: "2026-09-01", to: "2026-09-09" });
        expect(body.rows).toEqual([{ name: "page_view", count: 7, previous: 0 }]);
        expect(body.total).toBe(7);
        // The chart needs the shape over time, not just the total.
        const points = body.series.lines[0].points;
        expect(points).toHaveLength(9);
        expect(points.slice(-2)).toEqual([
            { label: "2026-09-08", value: 2 },
            { label: "2026-09-09", value: 5 },
        ]);
    });

    it("counts events under a filter from the visitor-days that match it", async () => {
        const accountId = await makeAccount("vitest-analytics-evf", "evf@analytics.test");
        const project = await prisma.project.create({
            // Created well before the range, so its previous period has something to compare.
            data: {
                name: "Filtered",
                kind: "web",
                writeKey: "wk_analytics_evf",
                accountId,
                createdAt: new Date(Date.now() - 60 * 86_400_000),
            },
        });
        const now = new Date();
        const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        await prisma.userDay.createMany({
            data: [
                { projectId: project.id, anonymousId: "ca", day: today, country: "CA" },
                { projectId: project.id, anonymousId: "us", day: today, country: "US" },
            ],
        });
        await prisma.event.createMany({
            data: ["ca", "us", "us"].map((anonymousId) => ({
                projectId: project.id,
                name: "page_view",
                anonymousId,
                ts: today,
                client: "web",
                clientVersion: "0.3.0",
            })),
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "evf@analytics.test");
        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/events?range=7&filter=country:CA`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        expect(response.json().rows).toEqual([{ name: "page_view", count: 1, previous: 0 }]);
        expect(response.json().eventsFrom).toBeNull();
    });

    it("builds retention cohorts from the visitor-days that match the filters", async () => {
        const accountId = await makeAccount("vitest-analytics-retf", "retf@analytics.test");
        const project = await prisma.project.create({
            data: { name: "Retention", kind: "web", writeKey: "wk_analytics_retf", accountId },
        });
        await prisma.userDay.createMany({
            data: [
                {
                    projectId: project.id,
                    anonymousId: "alice",
                    day: new Date(Date.UTC(2026, 7, 31)),
                    firstSeen: true,
                    country: "CA",
                },
                {
                    projectId: project.id,
                    anonymousId: "alice",
                    day: new Date(Date.UTC(2026, 8, 7)),
                    country: "CA",
                },
                {
                    projectId: project.id,
                    anonymousId: "bob",
                    day: new Date(Date.UTC(2026, 7, 31)),
                    firstSeen: true,
                    country: "US",
                },
            ],
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "retf@analytics.test");
        const get = (query: string) =>
            app.inject({
                method: "GET",
                url: `/api/projects/${project.id}/retention?${query}`,
                headers: { cookie },
            });

        const cohorts = (await get("filter=country:CA")).json().cohorts;
        expect(cohorts).toEqual([
            { cohortWeek: "2026-08-31", weekOffset: 0, users: 1 },
            { cohortWeek: "2026-08-31", weekOffset: 1, users: 1 },
        ]);
        expect((await get("filter=planet:Mars")).statusCode).toBe(400);
    });

    it("returns retention cohorts", async () => {
        const accountId = await makeAccount("vitest-analytics-ret", "ret@analytics.test");
        const project = await prisma.project.create({
            data: { name: "Retention", kind: "web", writeKey: "wk_analytics_ret", accountId },
        });
        await prisma.userDay.createMany({
            data: [
                {
                    projectId: project.id,
                    anonymousId: "alice",
                    day: new Date(Date.UTC(2026, 7, 31)),
                    firstSeen: true,
                },
                {
                    projectId: project.id,
                    anonymousId: "alice",
                    day: new Date(Date.UTC(2026, 8, 7)),
                },
                {
                    projectId: project.id,
                    anonymousId: "bob",
                    day: new Date(Date.UTC(2026, 7, 31)),
                    firstSeen: true,
                },
            ],
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "ret@analytics.test");
        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/retention`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        const cohorts = response.json().cohorts;
        const week0 = cohorts.filter((c: { cohortWeek: string }) => c.cohortWeek === "2026-08-31");
        expect(week0.find((c: { weekOffset: number }) => c.weekOffset === 0).users).toBe(2);
        expect(week0.find((c: { weekOffset: number }) => c.weekOffset === 1).users).toBe(1);
    });

    it("rejects a malformed date rather than silently querying a wrong range", async () => {
        const accountId = await makeAccount("vitest-analytics-bad", "bad@analytics.test");
        const project = await prisma.project.create({
            data: { name: "Bad", kind: "web", writeKey: "wk_analytics_bad", accountId },
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "bad@analytics.test");
        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/events?from=not-a-date&to=2026-09-09`,
            headers: { cookie },
        });

        // Date.parse on nonsense yields NaN, which would reach Prisma and produce
        // either an error or, worse, a range nobody asked for.
        expect(response.statusCode).toBe(400);
    });
});

describe("GET /api/projects/:id/sources", () => {
    // May 2026, far from rollup.test.ts's window: these DailyDimension rows are
    // seeded by hand and no concurrent rollup should ever recompute them.
    const ON = "2026-05-20";
    const day = (date: string) => new Date(`${date}T00:00:00.000Z`);

    async function seededSite(email: string, account: string) {
        const accountId = await makeAccount(account, email);
        const project = await prisma.project.create({
            data: {
                name: "Site",
                kind: "web",
                writeKey: `wk_${account}`,
                accountId,
                createdAt: day("2026-04-01"),
            },
        });
        const id = project.id;

        await prisma.userDay.createMany({
            data: [
                {
                    projectId: id,
                    anonymousId: "early",
                    day: day("2026-05-01"),
                    firstSeen: true,
                    source: "Google",
                    channel: "Organic Search",
                },
                {
                    projectId: id,
                    anonymousId: "a",
                    day: day("2026-05-18"),
                    firstSeen: true,
                    source: "Reddit",
                    channel: "Social",
                },
                {
                    projectId: id,
                    anonymousId: "b",
                    day: day("2026-05-19"),
                    firstSeen: true,
                    source: "Reddit",
                    channel: "Social",
                },
                {
                    projectId: id,
                    anonymousId: "c",
                    day: day("2026-05-19"),
                    firstSeen: true,
                    source: "(direct)",
                    channel: "Direct",
                },
            ],
        });
        await prisma.dailyEventCount.createMany({
            data: [
                { projectId: id, day: day("2026-05-18"), name: "page_view", count: 40 },
                { projectId: id, day: day("2026-05-19"), name: "affiliate_click", count: 3 },
            ],
        });
        // A goal's daily totals, seeded by hand.
        const goal = await prisma.goal.create({
            data: {
                projectId: id,
                name: "Clicked",
                kind: "event",
                eventName: "affiliate_click",
                filledAt: new Date(),
            },
        });
        await prisma.dailyGoal.createMany({
            data: [
                {
                    goalId: goal.id,
                    projectId: id,
                    day: day("2026-05-19"),
                    dimension: "source",
                    value: "Reddit",
                    completions: 3,
                    conversions: 1,
                },
            ],
        });

        return { id, goalId: goal.id };
    }

    async function get(cookie: string, url: string) {
        return buildTestApp().inject({ method: "GET", url, headers: { cookie } });
    }

    it("requires a session", async () => {
        const response = await buildTestApp().inject({
            method: "GET",
            url: "/api/projects/x/sources",
        });
        expect(response.statusCode).toBe(401);
    });

    it("reports sources for the range, with no goal figures until a goal is chosen", async () => {
        const { id } = await seededSite("src-a@analytics.test", "vitest-analytics-src-a");
        const app = buildTestApp();
        const cookie = await sessionFor(app, "src-a@analytics.test");

        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${id}/sources?from=2026-05-14&to=${ON}&dimension=source`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        const body = response.json();
        expect(body.scope).toMatchObject({ from: "2026-05-14", to: ON });
        expect(body.dimension).toBe("source");
        expect(body.goal).toBeNull();
        expect(body.rows[0]).toMatchObject({
            value: "Reddit",
            visitors: 2,
            completions: null,
            conversions: null,
            conversionRate: null,
        });
        expect(body.series.lines[0].points).toHaveLength(7);
        // No goal, so nothing for the chart to draw about one.
        expect(body.goalSeries).toBeUndefined();
    });

    it("adds a chosen goal's figures to each row, rated per visitor-day", async () => {
        const { id, goalId } = await seededSite("src-b@analytics.test", "vitest-analytics-src-b");
        const app = buildTestApp();
        const cookie = await sessionFor(app, "src-b@analytics.test");
        const url = (extra: string) =>
            `/api/projects/${id}/sources?from=2026-05-14&to=${ON}&dimension=source&${extra}`;

        const body = (await get(cookie, url(`goal=${goalId}`))).json();
        expect(body.goal).toBe(goalId);
        expect(body.rows[0]).toMatchObject({
            value: "Reddit",
            completions: 3,
            conversions: 1,
            conversionRate: 0.5,
        });
        expect(body.goalFrom).toBeNull();
        // The chart's figures for the same goal, per day, for the rows it draws.
        const reddit = body.goalSeries.lines.find(
            (line: { value: string }) => line.value === "Reddit",
        );
        expect(
            reddit.points.find((point: { label: string }) => point.label === "2026-05-19"),
        ).toMatchObject({ conversions: 1 });
        expect(body.goalSeries.lines.map((line: { value: string }) => line.value)).toEqual(
            body.series.lines.map((line: { value: string }) => line.value),
        );

        // The retired event parameter is ignored, and a goal not in the project is not found.
        expect((await get(cookie, url("event=affiliate_click"))).json().goal).toBeNull();
        expect((await get(cookie, url("goal=not-a-goal"))).statusCode).toBe(404);
    });

    it("spans all time from the project's creation day", async () => {
        const { id } = await seededSite("src-c@analytics.test", "vitest-analytics-src-c");
        const app = buildTestApp();
        const cookie = await sessionFor(app, "src-c@analytics.test");

        const body = (
            await app.inject({
                method: "GET",
                url: `/api/projects/${id}/sources?range=all`,
                headers: { cookie },
            })
        ).json();

        expect(body.scope.from).toBe("2026-04-01");
    });

    it("answers all time on a project with no visitors as an empty report", async () => {
        const accountId = await makeAccount("vitest-analytics-src-d", "src-d@analytics.test");
        const project = await prisma.project.create({
            data: { name: "New", kind: "web", writeKey: "wk_vitest_src_d", accountId },
        });
        const app = buildTestApp();
        const cookie = await sessionFor(app, "src-d@analytics.test");

        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/sources?range=all`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject({ rows: [], goal: null });
        expect(response.json().scope.from).toBe(response.json().scope.to);
    });

    it("rejects ranges and dimensions it does not support", async () => {
        const { id } = await seededSite("src-e@analytics.test", "vitest-analytics-src-e");
        const app = buildTestApp();
        const cookie = await sessionFor(app, "src-e@analytics.test");

        for (const query of ["range=45", "filter=planet:Mars", "dimension=browser"]) {
            const response = await app.inject({
                method: "GET",
                url: `/api/projects/${id}/sources?${query}`,
                headers: { cookie },
            });
            expect(response.statusCode, query).toBe(400);
        }
    });

    it("is a 404 for another account's project and for an extension", async () => {
        const { id } = await seededSite("src-f@analytics.test", "vitest-analytics-src-f");
        const otherAccount = await makeAccount("vitest-analytics-src-g", "src-g@analytics.test");
        const extension = await prisma.project.create({
            data: {
                name: "Ext",
                kind: "extension",
                writeKey: "wk_vitest_src_ext",
                accountId: otherAccount,
            },
        });
        const app = buildTestApp();
        const cookie = await sessionFor(app, "src-g@analytics.test");

        expect((await get(cookie, `/api/projects/${id}/sources`)).statusCode).toBe(404);
        expect((await get(cookie, `/api/projects/${extension.id}/sources`)).statusCode).toBe(404);
    });

    // A filter set on another report follows the reader here (the menu keeps
    // the scope); when it matches nothing, the report is empty, not a 500.
    // Sources reads /sources; Referrals reads /breakdown by referrer.
    it.each([
        ["sources", "sources?dimension=source"],
        ["referrals", "breakdown?dimension=referrer"],
    ])("answers %s with no rows when a filter matches nothing", async (report, path) => {
        const { id } = await seededSite(
            `src-empty-${report}@analytics.test`,
            `vitest-analytics-src-empty-${report}`,
        );
        const app = buildTestApp();
        const cookie = await sessionFor(app, `src-empty-${report}@analytics.test`);
        const response = await get(
            cookie,
            `/api/projects/${id}/${path}&range=7&filter=source:Nowhere`,
        );
        expect(response.statusCode).toBe(200);
        expect(response.json().rows).toEqual([]);
    });

    it("narrows the rows to the filters, and converts from the matching visitor-days", async () => {
        const accountId = await makeAccount("vitest-analytics-src-h", "src-h@analytics.test");
        const project = await prisma.project.create({
            data: { name: "Filtered", kind: "web", writeKey: "wk_vitest_src_h", accountId },
        });
        const now = new Date();
        const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        await prisma.userDay.createMany({
            data: [
                {
                    projectId: project.id,
                    anonymousId: "a",
                    day: today,
                    source: "Reddit",
                    channel: "Social",
                    country: "CA",
                },
                {
                    projectId: project.id,
                    anonymousId: "b",
                    day: today,
                    source: "Reddit",
                    channel: "Social",
                    country: "US",
                },
                {
                    projectId: project.id,
                    anonymousId: "c",
                    day: today,
                    source: "Google",
                    channel: "Organic Search",
                    country: "CA",
                },
            ],
        });
        await prisma.event.createMany({
            data: ["a", "b"].map((anonymousId) => ({
                projectId: project.id,
                name: "affiliate_click",
                anonymousId,
                ts: today,
                client: "web",
                clientVersion: "0.3.0",
            })),
        });
        const goal = await prisma.goal.create({
            data: {
                projectId: project.id,
                name: "Clicked",
                kind: "event",
                eventName: "affiliate_click",
                filledAt: new Date(),
            },
        });
        const app = buildTestApp();
        const cookie = await sessionFor(app, "src-h@analytics.test");

        const body = (
            await get(
                cookie,
                `/api/projects/${project.id}/sources?range=7&dimension=source&goal=${goal.id}&filter=country:CA`,
            )
        ).json();

        expect(body.scope.filters).toEqual([{ dimension: "country", value: "CA" }]);
        expect(body.rows.map((row: { value: string }) => row.value)).toEqual(["Google", "Reddit"]);
        expect(body.rows[1]).toMatchObject({
            visitors: 1,
            completions: 1,
            conversions: 1,
            conversionRate: 1,
        });
        expect(body.rows[0]).toMatchObject({ completions: 0, conversionRate: 0 });
        expect(body.series.lines.map((line: { value: string }) => line.value)).toEqual([
            "Google",
            "Reddit",
        ]);
        expect(body.goalFrom).toBeNull();
    });
});

describe("visits in the reports", () => {
    // May 2026, outside any rollup's window: DailyVisit is seeded by hand.
    const day = (date: string) => new Date(`${date}T00:00:00.000Z`);

    async function seeded(suffix: string) {
        const accountId = await makeAccount(
            `vitest-analytics-visits-${suffix}`,
            `visits-${suffix}@analytics.test`,
        );
        const site = await prisma.project.create({
            data: {
                name: "Site",
                kind: "web",
                writeKey: `wk_visits_${suffix}`,
                accountId,
                createdAt: day("2026-04-01"),
            },
        });
        const extension = await prisma.project.create({
            data: {
                name: "Ext",
                kind: "extension",
                writeKey: `wk_visits_ext_${suffix}`,
                accountId,
                createdAt: day("2026-04-01"),
            },
        });
        await prisma.userDay.createMany({
            data: [
                {
                    projectId: site.id,
                    anonymousId: "a",
                    day: day("2026-05-19"),
                    firstSeen: true,
                    source: "Google",
                    channel: "Organic Search",
                    entryPath: "/",
                    referrer: "google.com",
                },
            ],
        });
        await prisma.dailyVisit.createMany({
            data: [
                {
                    projectId: site.id,
                    day: day("2026-05-19"),
                    dimension: "all",
                    value: "",
                    visits: 8,
                    bounces: 2,
                    seconds: 400n,
                },
                {
                    projectId: site.id,
                    day: day("2026-05-19"),
                    dimension: "channel",
                    value: "Organic Search",
                    visits: 6,
                    bounces: 3,
                    seconds: 60n,
                },
                {
                    projectId: site.id,
                    day: day("2026-05-19"),
                    dimension: "landing",
                    value: "/",
                    visits: 5,
                    bounces: 5,
                    seconds: 0n,
                },
            ],
        });
        const app = buildTestApp();
        const cookie = await sessionFor(app, `visits-${suffix}@analytics.test`);
        const get = async (id: string, path: string) =>
            (
                await app.inject({
                    method: "GET",
                    url: `/api/projects/${id}/${path}`,
                    headers: { cookie },
                })
            ).json();
        return { site, extension, get };
    }

    afterAll(async () => {
        const projects = await prisma.project.findMany({
            where: { account: { name: { startsWith: "vitest-analytics-visits" } } },
            select: { id: true },
        });
        await prisma.dailyVisit.deleteMany({
            where: { projectId: { in: projects.map((row) => row.id) } },
        });
    });

    it("answers a website's overview with its visits, and an extension's with none", async () => {
        const { site, extension, get } = await seeded("overview");
        const body = await get(site.id, "overview?from=2026-05-14&to=2026-05-20");
        expect(body.visits.current).toEqual({
            visits: 8,
            bounces: 2,
            bounceRate: 0.25,
            averageSeconds: 50,
        });
        expect(body.visits.from).toBeNull();
        expect(
            (await get(extension.id, "overview?from=2026-05-14&to=2026-05-20")).visits,
        ).toBeNull();
    });

    it("gives each source row its visits", async () => {
        const { site, get } = await seeded("sources");
        const body = await get(site.id, "sources?from=2026-05-14&to=2026-05-20");
        expect(
            body.rows.find((row: { value: string }) => row.value === "Organic Search").visits,
        ).toEqual({ visits: 6, bounces: 3, bounceRate: 0.5, averageSeconds: 10 });
        expect(body.visitsFrom).toBeNull();
    });

    it("gives entry rows their visits, and country rows none", async () => {
        const { site, get } = await seeded("breakdown");
        const entry = await get(site.id, "breakdown?dimension=entry&from=2026-05-14&to=2026-05-20");
        expect(entry.rows.find((row: { value: string }) => row.value === "/").visits).toMatchObject(
            { visits: 5, bounceRate: 1 },
        );
        expect(entry.visitsFrom).toBeNull();
        const country = await get(
            site.id,
            "breakdown?dimension=country&from=2026-05-14&to=2026-05-20",
        );
        expect(country).not.toHaveProperty("visitsFrom");
        for (const row of country.rows) expect(row).not.toHaveProperty("visits");
    });
});
