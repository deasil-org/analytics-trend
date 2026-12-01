import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ingestBatch } from "../collect/ingest.ts";
import { prisma } from "../db.ts";
import { generateWriteKey } from "../provision.ts";
import { fillDemo } from "./fill.ts";
import { clearDemoHistory, ensureDemo } from "./setup.ts";
import { hourOfTraffic } from "./traffic.ts";

// The demo projects are filled hour by hour, each hour once, through the
// collector's own storage path.

const ACCOUNT = "vitest-demo-fill";
const HOUR = 3_600_000;

async function clean() {
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

async function demoProject(kind: "web" | "extension" | "app", filledUntil: Date) {
    const account = await prisma.account.create({
        data: { name: `${ACCOUNT}-${kind}-${Date.now()}` },
    });
    return prisma.project.create({
        data: {
            name: kind,
            kind,
            writeKey: generateWriteKey(),
            accountId: account.id,
            isDemo: true,
            demoFilledUntil: filledUntil,
            createdAt: new Date(filledUntil.getTime() - 30 * 24 * HOUR),
        },
    });
}

const expected = (
    project: { id: string; kind: "web" | "extension" | "app" },
    from: Date,
    hours: number,
) =>
    Array.from({ length: hours }, (_, index) =>
        hourOfTraffic(project, new Date(from.getTime() + index * HOUR)),
    )
        .flat()
        .reduce((sum, visit) => sum + visit.events.length, 0);

describe("fillDemo", () => {
    it("writes each whole hour since the last one filled, and nothing the second time", async () => {
        const from = new Date("2026-10-07T09:00:00Z");
        const project = await demoProject("web", from);
        const now = new Date("2026-10-07T12:30:00Z");

        await fillDemo({ now, projectIds: [project.id] });

        expect(await prisma.event.count({ where: { projectId: project.id } })).toBe(
            expected({ id: project.id, kind: "web" }, from, 3),
        );
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).demoFilledUntil,
        ).toEqual(new Date("2026-10-07T12:00:00Z"));

        const before = await prisma.event.count({ where: { projectId: project.id } });
        await fillDemo({ now: new Date("2026-10-07T12:59:00Z"), projectIds: [project.id] });
        expect(await prisma.event.count({ where: { projectId: project.id } })).toBe(before);
    });

    it("fills a missed stretch across midnight, each hour once", async () => {
        const from = new Date("2026-10-07T22:00:00Z");
        const project = await demoProject("extension", from);
        await fillDemo({ now: new Date("2026-10-08T02:10:00Z"), projectIds: [project.id] });
        expect(await prisma.event.count({ where: { projectId: project.id } })).toBe(
            expected({ id: project.id, kind: "extension" }, from, 4),
        );
    });

    it("records visitors as the collector would, with location and device families", async () => {
        const project = await demoProject("web", new Date("2026-10-07T14:00:00Z"));
        await fillDemo({ now: new Date("2026-10-07T15:00:00Z"), projectIds: [project.id] });
        const days = await prisma.userDay.findMany({ where: { projectId: project.id } });
        expect(days.length).toBeGreaterThan(0);
        expect(days.every((row) => row.country && row.browser && row.device)).toBe(true);
    });
});

describe("clearDemoHistory", () => {
    it("deletes a demo project's traffic and totals, so the next fill starts again", async () => {
        const project = await demoProject("extension", new Date("2026-10-05T00:00:00Z"));
        await fillDemo({ now: new Date("2026-10-06T00:30:00Z"), projectIds: [project.id] });
        expect(await prisma.event.count({ where: { projectId: project.id } })).toBeGreaterThan(0);

        await clearDemoHistory([project.id]);
        expect(await prisma.event.count({ where: { projectId: project.id } })).toBe(0);
        expect(await prisma.userDay.count({ where: { projectId: project.id } })).toBe(0);
        expect(await prisma.dailyEventCount.count({ where: { projectId: project.id } })).toBe(0);
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).demoFilledUntil,
        ).toBeNull();
    });

    it("never touches a project that is not a demo", async () => {
        const account = await prisma.account.create({
            data: { name: `${ACCOUNT}-customer-${Date.now()}` },
        });
        const customer = await prisma.project.create({
            data: {
                name: "customer",
                kind: "web",
                writeKey: generateWriteKey(),
                accountId: account.id,
            },
        });
        await ingestBatch(
            customer.id,
            {
                writeKey: customer.writeKey,
                client: "web",
                clientVersion: "0.5.0",
                anonymousId: "6f1c2b0e-0a4d-4c1e-9b7a-3d2e1f0a9b8c",
                events: [
                    {
                        id: "customer-1",
                        name: "page_view",
                        ts: new Date().toISOString(),
                        props: { $path: "/" },
                    },
                ],
            },
            {
                location: { country: "CA" },
                device: { browser: "Firefox", os: "Linux", device: "desktop" },
            },
        );

        await clearDemoHistory([customer.id]);
        expect(await prisma.event.count({ where: { projectId: customer.id } })).toBe(1);
        expect(await prisma.userDay.count({ where: { projectId: customer.id } })).toBe(1);
    });
});

describe("the demo's Devices and Locations shares", () => {
    it("add up to every visitor, each counted once", async () => {
        const project = await demoProject("extension", new Date("2026-10-01T00:00:00Z"));
        await fillDemo({ now: new Date("2026-10-08T00:30:00Z"), projectIds: [project.id] });
        const rows = await prisma.userDay.findMany({ where: { projectId: project.id } });
        const visitors = new Set(rows.map((row) => row.anonymousId)).size;
        expect(visitors).toBeGreaterThan(100);
        for (const key of ["browser", "os", "device", "country"] as const) {
            const byValue = new Map<string | null, Set<string>>();
            for (const row of rows)
                byValue.set(
                    row[key],
                    (byValue.get(row[key]) ?? new Set<string>()).add(row.anonymousId),
                );
            const counted = [...byValue.values()].reduce((sum, ids) => sum + ids.size, 0);
            expect(counted, key).toBe(visitors);
        }
    });
});

describe("the demo's App project", () => {
    it("stores events sent as an app, with the declared system and no browser", async () => {
        const project = await demoProject("app", new Date("2026-10-07T00:00:00Z"));
        await fillDemo({ now: new Date("2026-10-08T00:30:00Z"), projectIds: [project.id] });
        const clients = await prisma.event.groupBy({
            by: ["client"],
            where: { projectId: project.id },
        });
        expect(clients.map((row) => row.client)).toEqual(["app"]);
        const days = await prisma.userDay.findMany({ where: { projectId: project.id } });
        expect(days.length).toBeGreaterThan(50);
        expect(
            days.every((row) => row.browser === null && row.os !== null && row.device !== null),
        ).toBe(true);
    });

    // An uninstall is the user leaving: it never makes them active, or an
    // install, that day.
    //
    // Two weeks are filled, hour by hour, so that there are uninstalls to look
    // at: 16 seconds alone, and more than the 60 every other test gets when the
    // whole suite is queued at the same database (all three full runs on
    // 2026-11-13). A test that is given up on keeps writing, as the note in
    // vitest.config.ts says, so this one is given the time it takes.
    it(
        "counts an app's uninstall without making its user active",
        { timeout: 240_000 },
        async () => {
            const project = await demoProject("app", new Date("2026-09-17T00:00:00Z"));
            await fillDemo({ now: new Date("2026-10-01T00:30:00Z"), projectIds: [project.id] });
            const uninstalls = await prisma.event.findMany({
                where: { projectId: project.id, name: "uninstall" },
            });
            expect(uninstalls.length).toBeGreaterThan(5);
            for (const event of uninstalls) {
                expect(event.client).toBe("app");
                expect(event.clientVersion).toBe("demo");
                const others = await prisma.event.count({
                    where: {
                        projectId: project.id,
                        anonymousId: event.anonymousId,
                        name: { not: "uninstall" },
                        ts: {
                            gte: new Date(event.ts.toISOString().slice(0, 10)),
                            lt: new Date(
                                new Date(event.ts.toISOString().slice(0, 10)).getTime() + 24 * HOUR,
                            ),
                        },
                    },
                });
                const day = await prisma.userDay.findFirst({
                    where: {
                        projectId: project.id,
                        anonymousId: event.anonymousId,
                        day: new Date(event.ts.toISOString().slice(0, 10)),
                    },
                });
                if (others === 0) expect(day).toBeNull();
            }
        },
    );
});

describe("the demo's versions", () => {
    // So the demo's summary offers Versions to the app and the extension, and
    // not to the website.
    it("mark the app and the extension as having versions, and not the website", async () => {
        const projects = await Promise.all(
            (["app", "extension", "web"] as const).map((kind) =>
                demoProject(kind, new Date("2026-10-07T00:00:00Z")),
            ),
        );
        await fillDemo({
            now: new Date("2026-10-07T06:30:00Z"),
            projectIds: projects.map((project) => project.id),
        });
        const marked = await prisma.project.findMany({
            where: { id: { in: projects.map((project) => project.id) } },
            select: { kind: true, versionsSeenAt: true },
        });
        expect(
            Object.fromEntries(marked.map((row) => [row.kind, row.versionsSeenAt !== null])),
        ).toEqual({ app: true, extension: true, web: false });
        const days = await prisma.userDay.findMany({ where: { projectId: projects[0]!.id } });
        expect(days.length).toBeGreaterThan(0);
        expect(days.every((row) => row.appVersion !== null)).toBe(true);
    });
});

describe("the demo's screens after a fill", () => {
    it("count Field Notes' screens and keep its first screens", async () => {
        const project = await demoProject("app", new Date("2026-10-07T00:00:00Z"));
        await fillDemo({ now: new Date("2026-10-08T00:30:00Z"), projectIds: [project.id] });
        const screens = await prisma.dailyDimension.findMany({
            where: { projectId: project.id, dimension: "screen" },
            select: { value: true },
        });
        expect(new Set(screens.map((row) => row.value))).toContain("Notes");
        const first = await prisma.userDay.findMany({
            where: { projectId: project.id },
            select: { entryPath: true },
        });
        expect(new Set(first.map((row) => row.entryPath))).toEqual(
            new Set(["Notes", "Onboarding"]),
        );
    });
});

describe("ensureDemo", () => {
    it("creates the demo account and its three projects once, with no members", async () => {
        const first = await ensureDemo({ accountName: `${ACCOUNT}-setup`, fill: false });
        const second = await ensureDemo({ accountName: `${ACCOUNT}-setup`, fill: false });
        expect(second).toEqual(first);
        const account = await prisma.account.findFirstOrThrow({
            where: { name: `${ACCOUNT}-setup` },
            include: { projects: true, memberships: true },
        });
        expect(account.memberships).toEqual([]);
        expect(
            account.projects.map((project) => [project.name, project.kind, project.isDemo]).sort(),
        ).toEqual([
            ["Field Notes", "app", true],
            ["Recipe Box", "web", true],
            ["Tab Tidy", "extension", true],
        ]);
    });

    it("gives each project its goals and a funnel, once", async () => {
        await ensureDemo({ accountName: `${ACCOUNT}-goals`, fill: false });
        await ensureDemo({ accountName: `${ACCOUNT}-goals`, fill: false });
        const projects = await prisma.project.findMany({
            where: { account: { name: `${ACCOUNT}-goals` } },
            include: { goals: { orderBy: { name: "asc" } }, funnels: true },
            orderBy: { name: "asc" },
        });
        const recipeBox = projects.find((project) => project.name === "Recipe Box")!;
        const tabTidy = projects.find((project) => project.name === "Tab Tidy")!;
        const fieldNotes = projects.find((project) => project.name === "Field Notes")!;
        expect(
            recipeBox.goals.map((goal) => [goal.name, goal.kind, goal.eventName ?? goal.path]),
        ).toEqual([
            ["Opened a recipe", "page", "/recipes/*"],
            ["Saved a recipe", "event", "recipe_saved"],
            ["Viewed saved recipes", "page", "/saved"],
        ]);
        expect(tabTidy.goals.map((goal) => [goal.name, goal.eventName])).toEqual([
            ["Grouped tabs", "tabs_grouped"],
            ["Saved a session", "session_saved"],
        ]);
        expect(
            fieldNotes.goals.map((goal) => [goal.name, goal.kind, goal.eventName ?? goal.path]),
        ).toEqual([
            ["Created a note", "event", "note_created"],
            ["Opened Settings", "screen", "Settings"],
            ["Synced", "event", "sync_finished"],
        ]);
        const byName = (goals: { id: string; name: string }[], name: string) =>
            goals.find((goal) => goal.name === name)!.id;
        expect(
            recipeBox.funnels.map((funnel) => [funnel.name, funnel.goalIds, funnel.window]),
        ).toEqual([
            [
                "Recipe to save",
                [
                    byName(recipeBox.goals, "Opened a recipe"),
                    byName(recipeBox.goals, "Saved a recipe"),
                ],
                "1d",
            ],
        ]);
        expect(
            tabTidy.funnels.map((funnel) => [funnel.name, funnel.goalIds, funnel.window]),
        ).toEqual([
            [
                "Group then save",
                [byName(tabTidy.goals, "Grouped tabs"), byName(tabTidy.goals, "Saved a session")],
                "7d",
            ],
        ]);
        expect(
            fieldNotes.funnels.map((funnel) => [funnel.name, funnel.goalIds, funnel.window]),
        ).toEqual([
            [
                "Note to sync",
                [byName(fieldNotes.goals, "Created a note"), byName(fieldNotes.goals, "Synced")],
                "1d",
            ],
        ]);
    });
});
