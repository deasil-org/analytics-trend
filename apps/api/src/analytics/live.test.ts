import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// The endpoints the dashboard needs to be usable the moment data arrives:
// everything here reads raw events and UserDay, both written at ingest, rather
// than the hourly rollup — a new customer should see their first event within
// seconds, not wonder for an hour whether the install worked.

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp({ sendMail: async () => "sent" as const });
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
    await prisma.user.deleteMany({ where: { email: { endsWith: "@live.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-live" } } });
}

beforeEach(clean);

afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function utcDay(ms: number): Date {
    const date = new Date(ms);
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

async function event(
    projectId: string,
    name: string,
    anonymousId: string,
    agoMs: number,
    extra = {},
) {
    await prisma.event.create({
        data: {
            projectId,
            name,
            anonymousId,
            ts: new Date(Date.now() - agoMs),
            client: "web",
            clientVersion: "0.1.2",
            ...extra,
        },
    });
}

async function setup(suffix: string) {
    const accountId = await makeAccount(`vitest-live-${suffix}`, `${suffix}@live.test`);
    const project = await prisma.project.create({
        data: { name: `Site ${suffix}`, kind: "web", writeKey: `wk_live_${suffix}`, accountId },
    });
    const app = buildTestApp();
    const cookie = await sessionFor(app, `${suffix}@live.test`);
    return { accountId, project, app, cookie };
}

describe("GET /api/projects/summary", () => {
    it("requires a session", async () => {
        const response = await buildTestApp().inject({
            method: "GET",
            url: "/api/projects/summary",
        });
        expect(response.statusCode).toBe(401);
    });

    it("gives each project its last event, its week's totals and a daily trend", async () => {
        const { project, app, cookie } = await setup("sum");
        await event(project.id, "page_view", "u1", 5 * 60_000);
        await event(project.id, "page_view", "u1", 2 * HOUR);
        await event(project.id, "page_view", "u2", 3 * DAY);
        // Outside the seven days, inside the fourteen-day trend.
        await event(project.id, "page_view", "u3", 10 * DAY);
        for (const [anonymousId, ago] of [
            ["u1", 0],
            ["u2", 3 * DAY],
            ["u3", 10 * DAY],
        ] as const) {
            await prisma.userDay.create({
                data: { projectId: project.id, anonymousId, day: utcDay(Date.now() - ago) },
            });
        }

        const response = await app.inject({
            method: "GET",
            url: "/api/projects/summary",
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        const [summary] = response.json().projects;
        expect(summary).toMatchObject({
            id: project.id,
            name: "Site sum",
            kind: "web",
            events7d: 3,
            visitors7d: 2,
        });
        expect(Date.now() - Date.parse(summary.lastEventAt)).toBeLessThan(10 * 60_000);
        expect(summary.series).toHaveLength(14);
        expect(
            summary.series.reduce(
                (total: number, point: { count: number }) => total + point.count,
                0,
            ),
        ).toBe(4);
    });

    it("reports a project that has never received an event as such", async () => {
        // The dashboard shows "waiting for your first event" from this, which is
        // the one message a customer mid-install most needs to see.
        const { app, cookie } = await setup("empty");

        const response = await app.inject({
            method: "GET",
            url: "/api/projects/summary",
            headers: { cookie },
        });

        const [summary] = response.json().projects;
        expect(summary).toMatchObject({ lastEventAt: null, events7d: 0, visitors7d: 0 });
        expect(summary.series.every((point: { count: number }) => point.count === 0)).toBe(true);
    });

    // An app or an extension always offers Versions; a
    // website once it has sent a version.
    it("says whether a project has versions", async () => {
        const { project, app, cookie } = await setup("ver");
        const summary = async () =>
            (
                await app.inject({
                    method: "GET",
                    url: "/api/projects/summary",
                    headers: { cookie },
                })
            ).json().projects[0];
        expect((await summary()).hasVersions).toBe(false);
        await prisma.project.update({
            where: { id: project.id },
            data: { versionsSeenAt: new Date() },
        });
        expect((await summary()).hasVersions).toBe(true);
        await prisma.project.update({
            where: { id: project.id },
            data: { versionsSeenAt: null, kind: "app" },
        });
        expect((await summary()).hasVersions).toBe(true);
        await prisma.project.update({ where: { id: project.id }, data: { kind: "extension" } });
        expect((await summary()).hasVersions).toBe(true);
    });

    it("lists only the session account's projects", async () => {
        const { app, cookie } = await setup("mine");
        await setup("theirs");

        const response = await app.inject({
            method: "GET",
            url: "/api/projects/summary",
            headers: { cookie },
        });

        expect(response.json().projects.map((project: { name: string }) => project.name)).toEqual([
            "Site mine",
        ]);
    });
});

describe("GET /api/projects/:id/activity", () => {
    it("returns the most recent events, newest first", async () => {
        const { project, app, cookie } = await setup("act");
        await event(project.id, "page_view", "visitor-one-abcdef", 3 * 60_000, {
            props: { path: "/" },
            country: "CA",
        });
        await event(project.id, "affiliate_click", "visitor-one-abcdef", 60_000, {
            props: { path: "/" },
        });

        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/activity`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        const { events } = response.json();
        expect(events.map((row: { name: string }) => row.name)).toEqual([
            "affiliate_click",
            "page_view",
        ]);
        expect(events[1]).toMatchObject({ props: { path: "/" }, country: "CA", client: "web" });
        // A short visitor label groups one person's events without printing the
        // whole identifier on screen.
        expect(events[1].visitor).toBe("visitor-");
        expect(typeof events[0].id).toBe("string");
    });

    it("caps the list at the requested limit", async () => {
        const { project, app, cookie } = await setup("limit");
        for (let i = 0; i < 5; i += 1) await event(project.id, "page_view", "u1", i * 1000);

        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/activity?limit=2`,
            headers: { cookie },
        });

        expect(response.json().events).toHaveLength(2);
    });

    it("refuses another account's project", async () => {
        const { app, cookie } = await setup("own");
        const other = await setup("other");

        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${other.project.id}/activity`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(404);
    });
});

describe("GET /api/projects/:id/overview with a scope", () => {
    async function overview(
        app: Awaited<ReturnType<typeof setup>>["app"],
        cookie: string,
        projectId: string,
        query: string,
    ) {
        return app.inject({
            method: "GET",
            url: `/api/projects/${projectId}/overview?${query}`,
            headers: { cookie },
        });
    }

    it("totals events, visitors, new visitors and countries within the range", async () => {
        const { project, app, cookie } = await setup("range");
        const today = utcDay(Date.now());
        await prisma.userDay.createMany({
            data: [
                {
                    projectId: project.id,
                    anonymousId: "u1",
                    day: today,
                    firstSeen: true,
                    country: "CA",
                },
                {
                    projectId: project.id,
                    anonymousId: "u2",
                    day: today,
                    firstSeen: false,
                    country: "US",
                },
                {
                    projectId: project.id,
                    anonymousId: "u3",
                    day: utcDay(Date.now() - 20 * DAY),
                    firstSeen: true,
                    country: "US",
                },
            ],
        });
        await prisma.dailyEventCount.createMany({
            data: [
                { projectId: project.id, day: today, name: "page_view", count: 3 },
                {
                    projectId: project.id,
                    day: utcDay(Date.now() - 20 * DAY),
                    name: "page_view",
                    count: 9,
                },
            ],
        });

        const response = await overview(app, cookie, project.id, "range=7");

        expect(response.statusCode).toBe(200);
        const body = response.json();
        expect(body.scope).toMatchObject({ to: today.toISOString().slice(0, 10), filters: [] });
        expect(body.totals).toEqual({ events: 3, visitors: 2, newVisitors: 1, dayOnlyVisitors: 0 });
        // Most visitors first, ties alphabetical, so the order is stable.
        expect(body.countries).toEqual([
            { value: "CA", visitors: 1 },
            { value: "US", visitors: 1 },
        ]);
        expect(body.series.bucket).toBe("day");
        expect(body.series.lines[0].points).toHaveLength(7);
        // Today is still arriving, so its day is partial.
        expect(body.series.lines[0].points[6]).toEqual({
            label: today.toISOString().slice(0, 10),
            value: 2,
            partial: true,
        });
        expect(body.eventsFrom).toBeNull();
    });

    it("narrows every visitor figure to the filters", async () => {
        const { project, app, cookie } = await setup("filtered");
        const today = utcDay(Date.now());
        await prisma.userDay.createMany({
            data: [
                {
                    projectId: project.id,
                    anonymousId: "c1",
                    day: today,
                    firstSeen: true,
                    country: "CA",
                    browser: "Chrome",
                    os: "macOS",
                    device: "desktop",
                },
                {
                    projectId: project.id,
                    anonymousId: "c2",
                    day: today,
                    country: "CA",
                    browser: "Safari",
                    os: "iOS",
                    device: "mobile",
                },
                {
                    projectId: project.id,
                    anonymousId: "u1",
                    day: today,
                    country: "US",
                    browser: "Chrome",
                    os: "Windows",
                    device: "desktop",
                },
            ],
        });
        // Now rather than an hour ago: the visitor rows above are today's, and an
        // hour ago is yesterday for the first hour after midnight UTC.
        await event(project.id, "page_view", "c1", 0);
        await event(project.id, "page_view", "u1", 0);

        const body = (
            await overview(
                app,
                cookie,
                project.id,
                "range=7&filter=country:CA&filter=browser:Chrome",
            )
        ).json();

        expect(body.scope.filters).toEqual([
            { dimension: "country", value: "CA" },
            { dimension: "browser", value: "Chrome" },
        ]);
        expect(body.totals).toEqual({ events: 1, visitors: 1, newVisitors: 1, dayOnlyVisitors: 0 });
        expect(body.countries).toEqual([{ value: "CA", visitors: 1 }]);
        expect(body.devices.browsers).toEqual([{ value: "Chrome", visitors: 1 }]);
        expect(body.devices.systems).toEqual([{ value: "macOS", visitors: 1 }]);
        expect(body.activeUsers.dau).toBe(1);
        expect(body.topEvents).toEqual([{ name: "page_view", count: 1 }]);
    });

    it("still reports countries and events from beyond the raw-event prune", async () => {
        // Countries used to be read from raw events and stopped at 90 days; the
        // event total did too. Both now come from tables that are never pruned.
        const { project, app, cookie } = await setup("old");
        const longAgo = utcDay(Date.now() - 150 * DAY);
        await prisma.userDay.create({
            data: {
                projectId: project.id,
                anonymousId: "old",
                day: longAgo,
                firstSeen: true,
                country: "JP",
            },
        });
        await prisma.dailyEventCount.create({
            data: { projectId: project.id, day: longAgo, name: "page_view", count: 6 },
        });

        const body = (await overview(app, cookie, project.id, "range=365")).json();

        expect(body.countries).toEqual([{ value: "JP", visitors: 1 }]);
        expect(body.totals.events).toBe(6);
        expect(body.series.bucket).toBe("week");
    });

    it("rejects a range the dashboard does not offer, and a malformed filter", async () => {
        const { project, app, cookie } = await setup("badrange");

        expect((await overview(app, cookie, project.id, "range=5")).statusCode).toBe(400);
        expect((await overview(app, cookie, project.id, "filter=planet:Mars")).statusCode).toBe(
            400,
        );
    });

    it("no longer reads the old days parameter", async () => {
        const { project, app, cookie } = await setup("olddays");

        const body = (await overview(app, cookie, project.id, "days=7")).json();
        const thirty = utcDay(Date.now() - 29 * DAY)
            .toISOString()
            .slice(0, 10);
        expect(body.scope.from).toBe(thirty);
    });

    it("returns the previous period's visitors and new visitors, for comparison, and none for all time", async () => {
        // Events are left out on purpose: the period before a 90-day range is
        // older than the raw-event prune, so its count would read as a collapse.
        const { project, app, cookie } = await setup("previous");
        // Created well before the range, so its previous period has something to compare.
        await prisma.project.update({
            where: { id: project.id },
            data: { createdAt: new Date(Date.now() - 60 * DAY) },
        });
        await prisma.userDay.createMany({
            data: [
                {
                    projectId: project.id,
                    anonymousId: "now",
                    day: utcDay(Date.now()),
                    firstSeen: true,
                },
                {
                    projectId: project.id,
                    anonymousId: "before-1",
                    day: utcDay(Date.now() - 8 * DAY),
                    firstSeen: true,
                },
                {
                    projectId: project.id,
                    anonymousId: "before-2",
                    day: utcDay(Date.now() - 10 * DAY),
                },
                {
                    projectId: project.id,
                    anonymousId: "long-ago",
                    day: utcDay(Date.now() - 20 * DAY),
                },
            ],
        });

        expect((await overview(app, cookie, project.id, "range=7")).json().previousTotals).toEqual({
            visitors: 2,
            newVisitors: 1,
            dayOnlyVisitors: 0,
        });
        expect(
            (await overview(app, cookie, project.id, "range=all")).json().previousTotals,
        ).toBeNull();
    });

    it("says how many countries and events lie beyond the lists it returns, and what they add up to", async () => {
        // The lists stop at ten countries and twenty events. Without the rest, a
        // page folding rows into "N others" could only ever count what was sent.
        const { project, app, cookie } = await setup("rest");
        const today = utcDay(Date.now());
        const countries = ["CA", "US", "GB", "AU", "DE", "FR", "BR", "IN", "JP", "MX", "ES", "IT"];
        await prisma.userDay.createMany({
            // CA has 12 visitors, US 11, … IT has 1: the last two are beyond ten.
            data: countries.flatMap((country, index) =>
                Array.from({ length: countries.length - index }, (_, visitor) => ({
                    projectId: project.id,
                    anonymousId: `${country}-${visitor}`,
                    day: today,
                    country,
                })),
            ),
        });
        await prisma.dailyEventCount.createMany({
            data: Array.from({ length: 23 }, (_, index) => ({
                projectId: project.id,
                day: today,
                name: `event_${index}`,
                count: 30 - index,
            })),
        });

        const body = (await overview(app, cookie, project.id, "range=7")).json();

        expect(body.countries).toHaveLength(10);
        expect(body.countriesRest).toEqual({ rows: 2, value: 2 + 1 });
        expect(body.topEvents).toHaveLength(20);
        expect(body.topEventsRest).toEqual({ rows: 3, value: 10 + 9 + 8 });
    });
});

describe("GET /api/projects/:id/overview devices", () => {
    it("counts visitors per browser, OS and device over the range", async () => {
        const { project, app, cookie } = await setup("devices");
        const today = utcDay(Date.now());
        const yesterday = utcDay(Date.now() - DAY);
        await prisma.userDay.createMany({
            data: [
                {
                    projectId: project.id,
                    anonymousId: "u1",
                    day: today,
                    browser: "Chrome",
                    os: "Windows",
                    device: "desktop",
                },
                {
                    projectId: project.id,
                    anonymousId: "u2",
                    day: today,
                    browser: "Firefox",
                    os: "Linux",
                    device: "desktop",
                },
                // The same visitor on another browser the day before counts under both.
                {
                    projectId: project.id,
                    anonymousId: "u2",
                    day: yesterday,
                    browser: "Chrome",
                    os: "Linux",
                    device: "desktop",
                },
                // Before devices were recorded.
                { projectId: project.id, anonymousId: "u3", day: today },
                // Outside a 7-day range.
                {
                    projectId: project.id,
                    anonymousId: "u4",
                    day: utcDay(Date.now() - 20 * DAY),
                    browser: "Safari",
                    os: "iOS",
                    device: "mobile",
                },
            ],
        });

        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/overview?range=7`,
            headers: { cookie },
        });

        expect(response.json().devices).toEqual({
            browsers: [
                { value: "Chrome", visitors: 2 },
                { value: "Firefox", visitors: 1 },
            ],
            // Ties alphabetical, so the order is stable.
            systems: [
                { value: "Linux", visitors: 1 },
                { value: "Windows", visitors: 1 },
            ],
            devices: [{ value: "desktop", visitors: 2 }],
            recorded: 2,
            unrecorded: 1,
        });
    });

    it("counts a visitor with a device on one day and none on another as recorded, once", async () => {
        // A returning visitor whose first day predates devices being recorded, or
        // who once sent from a server. They are recorded; they are not also
        // unrecorded, so recorded + unrecorded still equals the visitor total.
        const { project, app, cookie } = await setup("devices-mixed");
        await prisma.userDay.createMany({
            data: [
                { projectId: project.id, anonymousId: "m1", day: utcDay(Date.now() - DAY) },
                {
                    projectId: project.id,
                    anonymousId: "m1",
                    day: utcDay(Date.now()),
                    browser: "Firefox",
                    os: "Linux",
                    device: "desktop",
                },
            ],
        });

        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/overview?range=7`,
            headers: { cookie },
        });

        expect(response.json().devices).toMatchObject({
            browsers: [{ value: "Firefox", visitors: 1 }],
            recorded: 1,
            unrecorded: 0,
        });
    });

    it("counts a native app's user as recorded by the system it declared, with no browser", async () => {
        const { project, app, cookie } = await setup("devices-app");
        await prisma.userDay.createMany({
            data: [
                {
                    projectId: project.id,
                    anonymousId: "a1",
                    day: utcDay(Date.now()),
                    os: "iOS",
                    device: "mobile",
                },
                {
                    projectId: project.id,
                    anonymousId: "a2",
                    day: utcDay(Date.now()),
                    browser: "Chrome",
                    os: "Windows",
                    device: "desktop",
                },
            ],
        });

        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/overview?range=7`,
            headers: { cookie },
        });

        expect(response.json().devices).toEqual({
            browsers: [{ value: "Chrome", visitors: 1 }],
            // Ties in the database collation order, capitals first.
            systems: [
                { value: "Windows", visitors: 1 },
                { value: "iOS", visitors: 1 },
            ],
            devices: [
                { value: "desktop", visitors: 1 },
                { value: "mobile", visitors: 1 },
            ],
            recorded: 2,
            unrecorded: 0,
        });
    });
});

describe("GET /api/projects/:id/activity and page_engagement", () => {
    it("shows no page_engagement in the latest events", async () => {
        const { project, app, cookie } = await setup("signal");
        await event(project.id, "page_view", "u1", 60_000);
        await event(project.id, "page_engagement", "u1", 30_000, { props: { $engaged_ms: 2000 } });
        const response = await app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/activity`,
            headers: { cookie },
        });
        expect(response.json().events.map((row: { name: string }) => row.name)).toEqual([
            "page_view",
        ]);
    });
});

describe("GET /api/projects/summary and page_engagement", () => {
    it("counts no page_engagement in a project's week or its trend", async () => {
        const { project, app, cookie } = await setup("sumsignal");
        await event(project.id, "page_view", "u1", 5 * 60_000);
        await event(project.id, "page_engagement", "u1", 4 * 60_000, {
            props: { $engaged_ms: 3000 },
        });
        const [summary] = (
            await app.inject({ method: "GET", url: "/api/projects/summary", headers: { cookie } })
        ).json().projects;
        expect(summary.events7d).toBe(1);
        expect(
            summary.series.reduce(
                (total: number, point: { count: number }) => total + point.count,
                0,
            ),
        ).toBe(1);
    });
});
