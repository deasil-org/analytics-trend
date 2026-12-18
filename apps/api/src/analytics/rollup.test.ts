import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { LIMITS, validateBatch } from "@analyticstrend/event-schema";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { daySecret } from "../collect/day-visitor.ts";
import { runRollup } from "./rollup.ts";

const ACCOUNT = "vitest-rollup";
const NOW = new Date("2026-09-09T12:00:00.000Z");
let projectId: string;

beforeEach(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "rollup-project", "extension"));
});

afterAll(async () => {
    await prisma.dailyEventCount.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

async function seedEvent(name: string, ts: string) {
    await prisma.event.create({
        data: {
            projectId,
            name,
            anonymousId: "aaaa-bbbb",
            ts: new Date(ts),
            client: "extension",
            clientVersion: "0.1.0",
        },
    });
}

describe("runRollup", () => {
    it("counts today's events into DailyEventCount", async () => {
        await seedEvent("popup_opened", "2026-09-09T08:00:00.000Z");
        await seedEvent("popup_opened", "2026-09-09T09:00:00.000Z");
        await seedEvent("session_saved", "2026-09-09T10:00:00.000Z");

        await runRollup({ now: NOW });

        const rows = await prisma.dailyEventCount.findMany({
            where: { projectId, day: new Date("2026-09-09T00:00:00.000Z") },
            orderBy: { name: "asc" },
        });
        expect(rows.map((row) => [row.name, row.count])).toEqual([
            ["popup_opened", 2],
            ["session_saved", 1],
        ]);
    });

    it("is idempotent — running twice does not double the counts", async () => {
        await seedEvent("popup_opened", "2026-09-09T08:00:00.000Z");

        await runRollup({ now: NOW });
        await runRollup({ now: NOW });

        const row = await prisma.dailyEventCount.findFirst({
            where: { projectId, name: "popup_opened" },
        });
        expect(row?.count).toBe(1);
    });

    it("overlapping runs for the same day do not error", async () => {
        await seedEvent("popup_opened", "2026-09-09T08:00:00.000Z");

        await Promise.all([runRollup({ now: NOW }), runRollup({ now: NOW })]);

        const row = await prisma.dailyEventCount.findFirst({
            where: { projectId, name: "popup_opened" },
        });
        expect(row?.count).toBe(1);
    });

    it("recomputes a day rather than accumulating when new events arrive", async () => {
        await seedEvent("popup_opened", "2026-09-09T08:00:00.000Z");
        await runRollup({ now: NOW });

        await seedEvent("popup_opened", "2026-09-09T09:00:00.000Z");
        await runRollup({ now: NOW });

        const row = await prisma.dailyEventCount.findFirst({
            where: { projectId, name: "popup_opened" },
        });
        expect(row?.count).toBe(2);
    });

    // The rollup window and the wire contract's acceptance window must agree.
    // validateBatch accepts a timestamp up to MAX_CLOCK_SKEW_MS old, so an
    // offline laptop's replayed queue lands events that far back; if the rollup
    // does not reach them they are persisted, counted as activity in UserDay,
    // and yet invisible to getTopEvents forever. The timestamp below is derived
    // from the acceptance window rather than hardcoded, and asserted to be
    // inside it, so this test cannot pass by sitting in a window the collector
    // would have rejected anyway.
    it("rolls up an event dated at the far edge of the acceptance window", async () => {
        const edge = new Date(NOW.getTime() - LIMITS.MAX_CLOCK_SKEW_MS + 60_000);
        expect(
            validateBatch(
                {
                    writeKey: "wk_test",
                    client: "extension",
                    clientVersion: "0.1.0",
                    anonymousId: "aaaa-bbbb",
                    events: [{ name: "offline_replay", ts: edge.toISOString() }],
                },
                NOW.getTime(),
            ).ok,
        ).toBe(true);

        await seedEvent("offline_replay", edge.toISOString());

        await runRollup({ now: NOW });

        const row = await prisma.dailyEventCount.findFirst({
            where: { projectId, name: "offline_replay" },
        });
        expect(row?.count).toBe(1);
    });

    // The window above is evaluated when the rollup RUNS, but coverage has to
    // hold from the moment of INGEST, and those differ by up to one scheduling
    // interval. This is the case that falls through that gap: an event accepted
    // at 23:30 UTC, dated near the edge of the acceptance window, whose next
    // hourly rollup does not run until 00:00 — by which time the window has
    // rolled forward a day and stepped over it permanently. Same invisible loss
    // as the test above, reached through rollup latency rather than through the
    // calendar edge.
    it("still rolls up an edge-dated event when the rollup runs after midnight", async () => {
        const ingestedAt = new Date("2026-09-09T23:30:00.000Z");
        const edge = new Date(ingestedAt.getTime() - LIMITS.MAX_CLOCK_SKEW_MS + 60_000);
        const rollupRanAt = new Date("2026-09-10T00:00:00.000Z");

        expect(
            validateBatch(
                {
                    writeKey: "wk_test",
                    client: "extension",
                    clientVersion: "0.1.0",
                    anonymousId: "aaaa-bbbb",
                    events: [{ name: "late_scheduled_rollup", ts: edge.toISOString() }],
                },
                ingestedAt.getTime(),
            ).ok,
        ).toBe(true);

        await seedEvent("late_scheduled_rollup", edge.toISOString());

        await runRollup({ now: rollupRanAt });

        const row = await prisma.dailyEventCount.findFirst({
            where: { projectId, name: "late_scheduled_rollup" },
        });
        expect(row?.count).toBe(1);
    });

    it("prunes raw events past the retention window but keeps the rollups", async () => {
        await seedEvent("old_event", "2026-01-01T08:00:00.000Z");
        await prisma.dailyEventCount.create({
            data: {
                projectId,
                day: new Date("2026-01-01T00:00:00.000Z"),
                name: "old_event",
                count: 1,
            },
        });

        // Scoped to this file's project: the prune is database-wide otherwise, and
        // an ancient event another file has seeded at that moment (purge.test.ts
        // keeps one on purpose) would be counted here too.
        const result = await runRollup({ now: NOW, rawRetentionDays: 90, projectIds: [projectId] });

        expect(result.eventsPruned).toBe(1);
        expect(await prisma.event.count({ where: { projectId, name: "old_event" } })).toBe(0);
        expect(
            await prisma.dailyEventCount.count({ where: { projectId, name: "old_event" } }),
        ).toBe(1);
    });
});

// The time of a day's latest versioned event is kept
// only while a batch for that day can still arrive (7 days of clock skew), so
// no time of activity outlives the raw events.
describe("runRollup and the version's time", () => {
    it("clears it on days older than 8 days, and keeps the version", async () => {
        const day = (daysAgo: number) => new Date(Date.UTC(2026, 8, 9) - daysAgo * 86_400_000);
        await prisma.userDay.createMany({
            data: [
                {
                    projectId,
                    anonymousId: "old",
                    day: day(9),
                    appVersion: "2.3.0",
                    appVersionAt: new Date(day(9).getTime() + 3_600_000),
                },
                {
                    projectId,
                    anonymousId: "recent",
                    day: day(3),
                    appVersion: "2.4.0",
                    appVersionAt: new Date(day(3).getTime() + 3_600_000),
                },
            ],
        });
        await runRollup({ now: NOW, projectIds: [projectId] });
        const rows = await prisma.userDay.findMany({
            where: { projectId },
            orderBy: { anonymousId: "asc" },
        });
        expect(
            rows.map((row) => [row.anonymousId, row.appVersion, row.appVersionAt === null]),
        ).toEqual([
            ["old", "2.3.0", true],
            ["recent", "2.4.0", false],
        ]);
    });
});

describe("runRollup, the dimension pass", () => {
    const WEB_ACCOUNT = "vitest-rollup-web";
    const DAY = new Date("2026-09-09T00:00:00.000Z");
    let webId: string;

    beforeEach(async () => {
        const old = await prisma.project.findMany({
            where: { account: { name: WEB_ACCOUNT } },
            select: { id: true },
        });
        await prisma.dailyDimension.deleteMany({
            where: { projectId: { in: old.map((row) => row.id) } },
        });
        await prisma.account.deleteMany({ where: { name: WEB_ACCOUNT } });
        ({ projectId: webId } = await provisionProject(WEB_ACCOUNT, "rollup-web", "web"));
    });

    afterAll(async () => {
        await prisma.dailyDimension.deleteMany({ where: { projectId: webId } });
        await prisma.dailyEventCount.deleteMany({ where: { projectId: webId } });
        await prisma.account.deleteMany({ where: { name: WEB_ACCOUNT } });
    });

    async function visitorDay(
        anonymousId: string,
        source: string | null,
        campaign: string | null = null,
    ) {
        await prisma.userDay.create({
            data: {
                projectId: webId,
                anonymousId,
                day: DAY,
                firstSeen: true,
                source,
                channel: source === null ? null : source === "(direct)" ? "Direct" : "Referral",
                campaign,
            },
        });
    }

    async function event(anonymousId: string, name: string, hour = 8) {
        await prisma.event.create({
            data: {
                projectId: webId,
                name,
                anonymousId,
                ts: new Date(Date.UTC(2026, 8, 9, hour)),
                client: "web",
                clientVersion: "0.2.0",
            },
        });
    }

    function rows(dimension: string, name = "page_view") {
        return prisma.dailyDimension.findMany({
            where: { projectId: webId, day: DAY, dimension, name },
            orderBy: { value: "asc" },
            select: { value: true, events: true, visitors: true },
        });
    }

    it("attributes each event to its visitor-day's source, counting distinct visitors", async () => {
        await visitorDay("a", "Reddit");
        await visitorDay("b", "Reddit");
        await visitorDay("c", "(direct)");
        await event("a", "page_view");
        await event("a", "page_view", 9);
        await event("b", "page_view");
        await event("c", "page_view");

        await runRollup({ now: NOW });

        expect(await rows("source")).toEqual([
            { value: "(direct)", events: 1, visitors: 1 },
            { value: "Reddit", events: 3, visitors: 2 },
        ]);
    });

    it("reconciles each dimension's totals with DailyEventCount", async () => {
        // The LEFT JOIN is what makes this hold: an event whose visitor has no
        // visitor-day row still counts, under (not set).
        await visitorDay("a", "Reddit", "spring");
        await event("a", "page_view");
        await event("a", "affiliate_click");
        await event("orphan", "page_view");

        await runRollup({ now: NOW });

        const daily = await prisma.dailyEventCount.findFirstOrThrow({
            where: { projectId: webId, day: DAY, name: "page_view" },
        });
        for (const dimension of ["channel", "source", "campaign"]) {
            const total = (await rows(dimension)).reduce((sum, row) => sum + row.events, 0);
            expect(total, dimension).toBe(daily.count);
        }
        expect((await rows("source")).find((row) => row.value === "(not set)")).toEqual({
            value: "(not set)",
            events: 1,
            visitors: 1,
        });
    });

    it("leaves no stale row when a visitor-day's source is upgraded after a run", async () => {
        // A day that began (direct) and later learned it came from Reddit moves
        // its events between values. An upsert alone would leave the (direct) row
        // holding numbers that no longer exist.
        await visitorDay("a", "(direct)");
        await event("a", "page_view");
        await runRollup({ now: NOW });
        expect((await rows("source")).map((row) => row.value)).toEqual(["(direct)"]);

        await prisma.userDay.update({
            where: { projectId_anonymousId_day: { projectId: webId, anonymousId: "a", day: DAY } },
            data: { source: "Reddit", channel: "Social" },
        });
        await runRollup({ now: NOW });

        expect(await rows("source")).toEqual([{ value: "Reddit", events: 1, visitors: 1 }]);
    });

    it("changes nothing when run twice", async () => {
        await visitorDay("a", "Reddit");
        await event("a", "page_view");

        await runRollup({ now: NOW });
        const first = await rows("source");
        await runRollup({ now: NOW });

        expect(await rows("source")).toEqual(first);
    });

    async function view(anonymousId: string, path: unknown, hour = 8, name = "page_view") {
        await prisma.event.create({
            data: {
                projectId: webId,
                name,
                anonymousId,
                ts: new Date(Date.UTC(2026, 8, 9, hour)),
                client: "web",
                clientVersion: "0.5.0",
                ...(path === undefined ? {} : { props: { $path: path } as never }),
            },
        });
    }

    it("counts page views per path, with the day's distinct visitors", async () => {
        await view("a", "/a");
        await view("a", "/a", 9);
        await view("b", "/a");
        await view("a", "/b");
        await view("a", "/a", 10, "signup");

        await runRollup({ now: NOW });

        expect(await rows("path")).toEqual([
            { value: "/a", events: 3, visitors: 2 },
            { value: "/b", events: 1, visitors: 1 },
        ]);
        // Page views only: an event sent on a page is not a view of it.
        expect(await rows("path", "signup")).toEqual([]);
    });

    it("files a path it cannot trust under (not set), and clips a long one", async () => {
        await view("a", "(other)");
        await view("a", "nopath", 9);
        await view("a", undefined, 10);
        await view("b", `/${"x".repeat(299)}`);

        await runRollup({ now: NOW });

        const stored = await rows("path");
        expect(stored.find((row) => row.value === "(not set)")).toEqual({
            value: "(not set)",
            events: 3,
            visitors: 1,
        });
        expect(stored.find((row) => row.value.startsWith("/x"))?.value).toHaveLength(128);
    });

    it("folds paths beyond the cap into (other)", async () => {
        await view("a", "/one");
        await view("a", "/one", 9);
        await view("a", "/one", 10);
        await view("b", "/two");
        await view("b", "/two", 9);
        await view("c", "/three");

        await runRollup({ now: NOW, dimensionCap: 2 });

        expect(await rows("path")).toEqual([
            { value: "(other)", events: 1, visitors: null },
            { value: "/one", events: 3, visitors: 1 },
            { value: "/two", events: 2, visitors: 1 },
        ]);
    });

    it("leaves no stale path row when a path's events are gone", async () => {
        await view("a", "/kept");
        await view("a", "/gone", 9);
        await runRollup({ now: NOW });
        await prisma.event.deleteMany({
            where: { projectId: webId, props: { path: ["$path"], equals: "/gone" } },
        });

        await runRollup({ now: NOW });

        expect((await rows("path")).map((row) => row.value)).toEqual(["/kept"]);
    });

    it("folds values beyond the cap into (other), keeping the event total", async () => {
        await visitorDay("a", "Alpha");
        await visitorDay("b", "Beta");
        await visitorDay("c", "Gamma");
        await event("a", "page_view");
        await event("a", "page_view", 9);
        await event("a", "page_view", 10);
        await event("b", "page_view");
        await event("b", "page_view", 9);
        await event("c", "page_view");

        await runRollup({ now: NOW, dimensionCap: 2 });

        expect(await rows("source")).toEqual([
            // Distinct counts do not fold, so the fold row has no visitors.
            { value: "(other)", events: 1, visitors: null },
            { value: "Alpha", events: 3, visitors: 1 },
            { value: "Beta", events: 2, visitors: 1 },
        ]);
    });

    it("counts a stored (other) under (not set) rather than colliding with the fold row", async () => {
        await visitorDay("a", "Reddit", "(other)");
        await event("a", "page_view");

        await runRollup({ now: NOW, dimensionCap: 1 });

        expect(await rows("campaign")).toEqual([{ value: "(not set)", events: 1, visitors: 1 }]);
    });

    it("touches only the named projects when scoped", async () => {
        // How the repair command rebuilds one site without recomputing, or
        // pruning, anybody else's.
        await visitorDay("a", "Reddit");
        await event("a", "page_view");
        await seedEvent("old_event", "2026-01-01T08:00:00.000Z");

        const result = await runRollup({ now: NOW, projectIds: [webId] });

        expect(await rows("source")).toEqual([{ value: "Reddit", events: 1, visitors: 1 }]);
        expect(await prisma.event.count({ where: { projectId, name: "old_event" } })).toBe(1);
        expect(result.eventsPruned).toBe(0);
    });

    it("does nothing for an empty scope", async () => {
        await seedEvent("old_event", "2026-01-01T08:00:00.000Z");

        expect(await runRollup({ now: NOW, projectIds: [] })).toEqual({
            daysRecomputed: 0,
            eventsPruned: 0,
        });
        expect(await prisma.event.count({ where: { projectId, name: "old_event" } })).toBe(1);
    });

    it("writes nothing for an extension project", async () => {
        // An extension has no sources; a (not set) row for every event name of
        // every extension would be pure waste.
        await seedEvent("popup_opened", "2026-09-09T08:00:00.000Z");

        await runRollup({ now: NOW });

        expect(await prisma.dailyDimension.count({ where: { projectId } })).toBe(0);
    });
});

describe("runRollup and the email record", () => {
    it("deletes email records older than 90 days and keeps newer ones", async () => {
        const now = new Date("2026-10-06T12:00:00Z");
        const old = await prisma.emailLog.create({
            data: {
                to: "old@rollup.test",
                kind: "reset",
                outcome: "sent",
                createdAt: new Date("2026-07-01T00:00:00Z"),
            },
        });
        const recent = await prisma.emailLog.create({
            data: {
                to: "new@rollup.test",
                kind: "reset",
                outcome: "sent",
                createdAt: new Date("2026-09-01T00:00:00Z"),
            },
        });
        try {
            await runRollup({ now });
            expect(await prisma.emailLog.findUnique({ where: { id: old.id } })).toBeNull();
            expect(await prisma.emailLog.findUnique({ where: { id: recent.id } })).not.toBeNull();
        } finally {
            await prisma.emailLog.deleteMany({ where: { to: { endsWith: "@rollup.test" } } });
        }
    });

    it("leaves the email record alone on a run scoped to some projects", async () => {
        const old = await prisma.emailLog.create({
            data: {
                to: "scoped@rollup.test",
                kind: "reset",
                outcome: "sent",
                createdAt: new Date("2026-07-01T00:00:00Z"),
            },
        });
        try {
            await runRollup({
                now: new Date("2026-10-06T12:00:00Z"),
                projectIds: ["no-such-project"],
            });
            expect(await prisma.emailLog.findUnique({ where: { id: old.id } })).not.toBeNull();
        } finally {
            await prisma.emailLog.deleteMany({ where: { to: { endsWith: "@rollup.test" } } });
        }
    });
});

describe("runRollup and the day secrets", () => {
    // A quiet site may send nothing after midnight, so the hourly run deletes
    // a finished day's secret rather than waiting for the next day's first batch.
    it("deletes the secret of a day that is over, and keeps today's", async () => {
        const today = await daySecret(new Date());
        const over = new Date("2000-06-01T00:00:00Z");
        await prisma.daySecret.create({ data: { day: over, secret: Buffer.alloc(32, 1) } });

        await runRollup({ now: new Date("2026-10-06T12:00:00Z") });

        expect(await prisma.daySecret.count({ where: { day: over } })).toBe(0);
        expect(
            await prisma.daySecret.findMany({ where: { secret: Uint8Array.from(today) } }),
        ).toHaveLength(1);
    });
});

describe("runRollup and the origins seen", () => {
    it("forgets an origin not seen for 30 days, keeps a recent one, and leaves other projects to their own runs", async () => {
        const now = new Date("2026-10-06T12:00:00Z");
        const { projectId, accountId } = await provisionProject(
            "vitest-rollup-origins",
            "origins",
            "web",
        );
        const other = await provisionProject("vitest-rollup-origins", "other", "web");
        const old = new Date(now.getTime() - 31 * 86_400_000);
        const recent = new Date(now.getTime() - 29 * 86_400_000);
        await prisma.projectOrigin.createMany({
            data: [
                { projectId, origin: "old.test", lastSeenAt: old },
                { projectId, origin: "recent.test", lastSeenAt: recent },
                { projectId: other.projectId, origin: "old.test", lastSeenAt: old },
            ],
        });
        try {
            await runRollup({ now, projectIds: [projectId] });
            const left = await prisma.projectOrigin.findMany({
                where: { projectId: { in: [projectId, other.projectId] } },
            });
            expect(
                left
                    .map((row) => `${row.projectId === projectId ? "this" : "other"}:${row.origin}`)
                    .sort(),
            ).toEqual(["other:old.test", "this:recent.test"]);
        } finally {
            await prisma.account.deleteMany({
                where: { id: { in: [accountId, other.accountId] } },
            });
        }
    });
});

describe("runRollup and the return emails' records", () => {
    it("prunes report sends and recovered silences after 90 days, keeping a silence still open", async () => {
        const now = new Date("2026-10-07T12:00:00Z");
        const old = new Date(now.getTime() - 91 * 86_400_000);
        const { projectId, accountId } = await provisionProject("vitest-rollup-return", "p", "web");
        const user = await prisma.user.create({
            data: { email: "return@rollup.test", passwordHash: "x" },
        });
        await prisma.membership.create({ data: { userId: user.id, accountId, role: "admin" } });
        try {
            await prisma.reportSend.create({
                data: {
                    userId: user.id,
                    accountId,
                    week: new Date("2026-06-29T00:00:00Z"),
                    sentAt: old,
                },
            });
            const recovered = await prisma.projectSilence.create({
                data: { projectId, since: old, alertedAt: old, recoveredAt: old },
            });
            const open = await prisma.projectSilence.create({
                data: { projectId, since: old, alertedAt: old },
            });
            await runRollup({ now });
            expect(await prisma.reportSend.count({ where: { userId: user.id } })).toBe(0);
            expect(
                await prisma.projectSilence.findUnique({ where: { id: recovered.id } }),
            ).toBeNull();
            expect(
                await prisma.projectSilence.findUnique({ where: { id: open.id } }),
            ).not.toBeNull();
        } finally {
            await prisma.user.delete({ where: { id: user.id } });
            await prisma.account.delete({ where: { id: accountId } });
        }
    });
});

// An app's screen views are counted per day by $screen, as a
// website's page views are by $path. A name that is no name at all, or a
// reserved label, is counted as (not set).
describe("runRollup, screens", () => {
    const SCREENS_ACCOUNT = "vitest-rollup-screens";
    const DAY = new Date("2026-09-09T00:00:00.000Z");
    let appId: string;
    let siteId: string;

    beforeEach(async () => {
        await prisma.account.deleteMany({ where: { name: SCREENS_ACCOUNT } });
        ({ projectId: appId } = await provisionProject(SCREENS_ACCOUNT, "rollup-app", "app"));
        ({ projectId: siteId } = await provisionProject(SCREENS_ACCOUNT, "rollup-site", "web"));
    });

    afterAll(async () => {
        await prisma.dailyDimension.deleteMany({ where: { projectId: { in: [appId, siteId] } } });
        await prisma.account.deleteMany({ where: { name: SCREENS_ACCOUNT } });
    });

    async function view(projectId: string, name: string, props?: Record<string, unknown>) {
        await prisma.event.create({
            data: {
                projectId,
                name,
                anonymousId: "u1",
                ts: new Date(Date.UTC(2026, 8, 9, 8)),
                client: "app",
                clientVersion: "t",
                props: props as never,
            },
        });
    }
    const rows = (projectId: string, dimension: string) =>
        prisma.dailyDimension.findMany({
            where: { projectId, dimension, day: DAY },
            orderBy: { value: "asc" },
            select: { name: true, value: true, events: true },
        });

    it("counts an app's screen views by screen", async () => {
        await view(appId, "screen_view", { $screen: "Notes" });
        await view(appId, "screen_view", { $screen: "Notes" });
        await view(appId, "screen_view", { $screen: "Settings" });
        await runRollup({ now: NOW, projectIds: [appId] });
        expect(await rows(appId, "screen")).toEqual([
            { name: "screen_view", value: "Notes", events: 2 },
            { name: "screen_view", value: "Settings", events: 1 },
        ]);
    });

    it("counts a screen view with no usable name as (not set)", async () => {
        await view(appId, "screen_view");
        await view(appId, "screen_view", { $screen: "" });
        await view(appId, "screen_view", { $screen: 42 });
        await view(appId, "screen_view", { $screen: "(other)" });
        await runRollup({ now: NOW, projectIds: [appId] });
        expect(await rows(appId, "screen")).toEqual([
            { name: "screen_view", value: "(not set)", events: 4 },
        ]);
    });

    it("clips a long name as a path is clipped", async () => {
        await view(appId, "screen_view", { $screen: "S".repeat(300) });
        await runRollup({ now: NOW, projectIds: [appId] });
        expect((await rows(appId, "screen"))[0]!.value).toHaveLength(
            LIMITS.MAX_CAPTURED_PATH_LENGTH,
        );
    });

    it("files a website's page views under path only, and its screen views under screen", async () => {
        await view(siteId, "page_view", { $path: "/home" });
        await view(siteId, "screen_view", { $screen: "Main" });
        await runRollup({ now: NOW, projectIds: [siteId] });
        expect(await rows(siteId, "path")).toEqual([
            { name: "page_view", value: "/home", events: 1 },
        ]);
        expect(await rows(siteId, "screen")).toEqual([
            { name: "screen_view", value: "Main", events: 1 },
        ]);
    });
});

describe("runRollup and page_engagement", () => {
    const SIGNAL_ACCOUNT = "vitest-rollup-signal";
    afterAll(async () => {
        await prisma.account.deleteMany({ where: { name: SIGNAL_ACCOUNT } });
    });

    it("leaves page_engagement out of the daily event counts and the source dimensions", async () => {
        await prisma.account.deleteMany({ where: { name: SIGNAL_ACCOUNT } });
        const { projectId: siteId } = await provisionProject(SIGNAL_ACCOUNT, "signal", "web");
        const ts = new Date("2026-09-09T08:00:00.000Z");
        await prisma.userDay.create({
            data: {
                projectId: siteId,
                anonymousId: "v",
                day: new Date("2026-09-09T00:00:00.000Z"),
                source: "(direct)",
                channel: "Direct",
            },
        });
        await prisma.event.createMany({
            data: [
                {
                    projectId: siteId,
                    name: "page_view",
                    anonymousId: "v",
                    ts,
                    props: { $path: "/" },
                    client: "web",
                    clientVersion: "0.6.0",
                },
                {
                    projectId: siteId,
                    name: "page_engagement",
                    anonymousId: "v",
                    ts,
                    props: { $engaged_ms: 4000, $path: "/" },
                    client: "web",
                    clientVersion: "0.6.0",
                },
            ],
        });
        await runRollup({ now: NOW, projectIds: [siteId] });
        const names = (await prisma.dailyEventCount.findMany({ where: { projectId: siteId } })).map(
            (row) => row.name,
        );
        expect(names).toEqual(["page_view"]);
        const dimensionNames = new Set(
            (await prisma.dailyDimension.findMany({ where: { projectId: siteId } })).map(
                (row) => row.name,
            ),
        );
        expect(dimensionNames.has("page_engagement")).toBe(false);
        await prisma.dailyDimension.deleteMany({ where: { projectId: siteId } });
        await prisma.dailyEventCount.deleteMany({ where: { projectId: siteId } });
    });
});
