import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { coverageStart, type Filter, type Scope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { clearJourneyCache, countJourney, journeyGroups, type JourneyOptions } from "./count.ts";

// Visits and steps from the raw events. Checked on
// the grouped visits themselves: the 5-visit floor is buildJourney's, tested
// in build.test.ts, and would hide every count of a test this small.

const ACCOUNT = "vitest-journeys";
const NOW = new Date();
const DAY_MS = 86_400_000;
const today = new Date(Date.UTC(NOW.getUTCFullYear(), NOW.getUTCMonth(), NOW.getUTCDate()));
const DAY = new Date(today.getTime() - 3 * DAY_MS);
let projectId: string;

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "journeys", "web"));
});

beforeEach(async () => {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

const at = (day: Date, time: string) => new Date(`${day.toISOString().slice(0, 10)}T${time}:00Z`);

async function page(visitor: string, when: Date, path: string | null) {
    await prisma.event.create({
        data: {
            projectId,
            anonymousId: visitor,
            ts: when,
            name: "page_view",
            props: path === null ? {} : { $path: path },
            client: "web",
            clientVersion: "0.5.0",
        },
    });
}

async function event(visitor: string, when: Date, name: string) {
    await prisma.event.create({
        data: {
            projectId,
            anonymousId: visitor,
            ts: when,
            name,
            client: "web",
            clientVersion: "0.5.0",
        },
    });
}

function scope(from = DAY, to = DAY, filters: Filter[] = []): Scope {
    return { from, to, previous: null, filters, all: false, today };
}

const ENTRY: JourneyOptions = { mode: "entry", through: [], pagesOnly: false };

async function groups(options: JourneyOptions = ENTRY, range = scope()) {
    return (await journeyGroups(projectId, range, options, NOW))
        .map((group) => [group.steps, group.visits])
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
}

describe("journeyGroups: visits", () => {
    it("keeps events 29 minutes apart in one visit, and splits them at 31", async () => {
        await page("a", at(DAY, "10:00"), "/");
        await page("a", at(DAY, "10:29"), "/pricing");
        await page("b", at(DAY, "10:00"), "/");
        await page("b", at(DAY, "10:31"), "/pricing");
        expect(await groups()).toEqual([
            [["/", "/pricing", null, null, null], 1],
            [["/", null, null, null, null], 1],
            [["/pricing", null, null, null, null], 1],
        ]);
    });

    it("does not split a visit at midnight", async () => {
        const next = new Date(DAY.getTime() + DAY_MS);
        await page("a", at(DAY, "23:50"), "/");
        await page("a", at(next, "00:10"), "/pricing");
        expect(await groups(ENTRY, scope(DAY, next))).toEqual([
            [["/", "/pricing", null, null, null], 1],
        ]);
    });

    it("counts a visit by its first event, so one begun before the range is not counted", async () => {
        const before = new Date(DAY.getTime() - DAY_MS);
        await page("a", at(before, "23:55"), "/");
        await page("a", at(DAY, "00:05"), "/pricing");
        expect(await groups()).toEqual([]);
    });

    it("counts only the visitors whose first-event day meets the filters", async () => {
        await page("a", at(DAY, "10:00"), "/ca");
        await page("b", at(DAY, "10:00"), "/us");
        await prisma.userDay.createMany({
            data: [
                { projectId, anonymousId: "a", day: DAY, country: "CA" },
                { projectId, anonymousId: "b", day: DAY, country: "US" },
            ],
        });
        expect(
            await groups(ENTRY, scope(DAY, DAY, [{ dimension: "country", value: "CA" }])),
        ).toEqual([[["/ca", null, null, null, null], 1]]);
    });
});

describe("journeyGroups: steps", () => {
    it("names pages by path and events by name, merging repeats", async () => {
        await page("a", at(DAY, "10:00"), "/");
        await page("a", at(DAY, "10:01"), "/");
        await page("a", at(DAY, "10:02"), "/pricing");
        await event("a", at(DAY, "10:03"), "signup");
        expect(await groups()).toEqual([[["/", "/pricing", "signup", null, null], 1]]);
        expect(await groups({ ...ENTRY, pagesOnly: true })).toEqual([
            [["/", "/pricing", null, null, null], 1],
        ]);
    });

    it("skips a page view without a path, and cuts a long one to 200 characters", async () => {
        const long = `/${"x".repeat(299)}`;
        await page("a", at(DAY, "10:00"), null);
        await page("a", at(DAY, "10:01"), long);
        expect(await groups()).toEqual([[[long.slice(0, 200), null, null, null, null], 1]]);
    });
});

// An app's screen views are steps named by their screen,
// and "views only" keeps the screens alone.
describe("journeyGroups: screens", () => {
    async function screen(visitor: string, when: Date, name: string | null) {
        await prisma.event.create({
            data: {
                projectId,
                anonymousId: visitor,
                ts: when,
                name: "screen_view",
                props: name === null ? {} : { $screen: name },
                client: "app",
                clientVersion: "t",
            },
        });
    }

    it("names screen views by their screen, and keeps only screens when asked", async () => {
        await screen("a", at(DAY, "10:00"), "Notes");
        await screen("a", at(DAY, "10:01"), "Note editor");
        await event("a", at(DAY, "10:02"), "note_created");
        await screen("a", at(DAY, "10:03"), null);
        expect(await groups()).toEqual([[["Notes", "Note editor", "note_created", null, null], 1]]);
        expect(await groups({ ...ENTRY, pagesOnly: true, viewKind: "screen" })).toEqual([
            [["Notes", "Note editor", null, null, null], 1],
        ]);
    });
});

describe("journeyGroups: anchors", () => {
    beforeEach(async () => {
        for (const [minute, step] of [
            ["00", "/"],
            ["01", "/pricing"],
            ["02", "/docs/a"],
            ["03", "/pricing"],
            ["04", "signup"],
        ] as const) {
            if (step === "signup") await event("a", at(DAY, `10:${minute}`), step);
            else await page("a", at(DAY, `10:${minute}`), step);
        }
    });

    it("follows a visit from the first time it reaches a step", async () => {
        expect(
            await groups({
                mode: "after",
                anchor: { step: "/pricing" },
                through: [],
                pagesOnly: false,
            }),
        ).toEqual([[["/pricing", "/docs/a", "/pricing", "signup", null], 1]]);
    });

    it("reads a visit backwards from the first time it reaches a step", async () => {
        expect(
            await groups({
                mode: "before",
                anchor: { step: "signup" },
                through: [],
                pagesOnly: false,
            }),
        ).toEqual([[["/", "/pricing", "/docs/a", "/pricing", "signup"], 1]]);
    });

    it("anchors on a goal by its own rule, a page goal under a prefix included", async () => {
        const goal = await prisma.goal.create({
            data: { projectId, name: "Docs", kind: "page", path: "/docs/*" },
        });
        expect(
            await groups({ mode: "before", anchor: { goal }, through: [], pagesOnly: false }),
        ).toEqual([[[null, null, "/", "/pricing", "/docs/a"], 1]]);
    });

    it("leaves out visits that never reach the step", async () => {
        expect(
            await groups({
                mode: "after",
                anchor: { step: "/nowhere" },
                through: [],
                pagesOnly: false,
            }),
        ).toEqual([]);
    });
});

describe("countJourney", () => {
    it("answers nothing, from the first day held, for a range older than the raw events", async () => {
        const old = new Date(today.getTime() - 200 * DAY_MS);
        const journey = await countJourney(
            projectId,
            scope(old, new Date(old.getTime() + 6 * DAY_MS)),
            ENTRY,
            NOW,
        );
        expect(journey.visits).toBe(0);
        expect(journey.from).toBe(coverageStart(NOW).toISOString().slice(0, 10));
    });
});

describe("countJourney's cache", () => {
    it("counts a journey once, whatever is chosen in it, until the cache is cleared", async () => {
        clearJourneyCache();
        for (const visitor of ["a", "b", "c", "d", "e", "f"]) {
            await page(visitor, at(DAY, "10:00"), "/");
            await page(visitor, at(DAY, "10:01"), "/pricing");
        }
        const spy = vi.spyOn(prisma, "$queryRaw");
        const first = await countJourney(projectId, scope(), ENTRY, NOW);
        const chosen = await countJourney(projectId, scope(), { ...ENTRY, through: ["/"] }, NOW);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(first.columns[1]!.steps[0]).toMatchObject({ step: "/pricing", visits: 6 });
        expect(chosen.columns[0]!.steps[0]).toMatchObject({ step: "/", chosen: true });

        await countJourney(projectId, scope(), { ...ENTRY, pagesOnly: true }, NOW);
        expect(spy).toHaveBeenCalledTimes(2);
        clearJourneyCache();
        await countJourney(projectId, scope(), ENTRY, NOW);
        expect(spy).toHaveBeenCalledTimes(3);
        spy.mockRestore();
    });
});

describe("journeyGroups: depth and hidden steps", () => {
    it("counts as many steps as asked", async () => {
        await page("v1", at(DAY, "10:00"), "/");
        for (const [index, path] of ["/a", "/b", "/c", "/d", "/e", "/f", "/g"].entries()) {
            await page("v1", at(DAY, `10:0${index + 1}`), path);
        }
        expect(await groups({ ...ENTRY, depth: 8 })).toEqual([
            [["/", "/a", "/b", "/c", "/d", "/e", "/f", "/g"], 1],
        ]);
        expect(await groups({ ...ENTRY, depth: 3 })).toEqual([[["/", "/a", "/b"], 1]]);
    });

    it("drops a hidden step before numbering, so the next moves up and repeats merge", async () => {
        await page("v1", at(DAY, "10:00"), "/");
        await event("v1", at(DAY, "10:01"), "search");
        await page("v1", at(DAY, "10:02"), "/");
        await page("v1", at(DAY, "10:03"), "/pricing");
        expect(await groups({ ...ENTRY, hide: ["search"] })).toEqual([
            [["/", "/pricing", null, null, null], 1],
        ]);
    });

    it("reads a journey backwards at a chosen depth", async () => {
        await page("v1", at(DAY, "10:00"), "/");
        await page("v1", at(DAY, "10:01"), "/pricing");
        await event("v1", at(DAY, "10:02"), "signup");
        expect(
            await groups({
                mode: "before",
                anchor: { step: "signup" },
                through: [],
                pagesOnly: false,
                depth: 3,
            }),
        ).toEqual([[["/", "/pricing", "signup"], 1]]);
    });
});

describe("countJourney's cache, with depth and hidden steps", () => {
    it("counts again for another depth or other hidden steps, and not for other rows", async () => {
        clearJourneyCache();
        await page("v1", at(DAY, "10:00"), "/");
        const spy = vi.spyOn(prisma, "$queryRaw");
        await countJourney(projectId, scope(), ENTRY, NOW);
        await countJourney(projectId, scope(), { ...ENTRY, rows: 3 }, NOW);
        expect(spy).toHaveBeenCalledTimes(1);
        await countJourney(projectId, scope(), { ...ENTRY, depth: 3 }, NOW);
        await countJourney(projectId, scope(), { ...ENTRY, hide: ["search"] }, NOW);
        expect(spy).toHaveBeenCalledTimes(3);
        spy.mockRestore();
    });
});

describe("journeyGroups: hiding keeps visits whole", () => {
    it("does not split a visit at a hidden event", async () => {
        await page("v1", at(DAY, "10:00"), "/");
        await event("v1", at(DAY, "10:20"), "heartbeat");
        await page("v1", at(DAY, "10:40"), "/x");
        expect(await groups({ ...ENTRY, hide: ["heartbeat"] })).toEqual([
            [["/", "/x", null, null, null], 1],
        ]);
    });

    it("does not move a visit's start when its first event is hidden", async () => {
        await event("v1", at(DAY, "10:00"), "heartbeat");
        await page("v1", at(DAY, "10:10"), "/");
        expect(await groups({ ...ENTRY, hide: ["heartbeat"] })).toEqual([
            [["/", null, null, null, null], 1],
        ]);
    });
});

describe("journeyGroups and page_engagement", () => {
    it("never makes a page_engagement a step", async () => {
        await page("a", at(DAY, "10:00"), "/");
        await event("a", at(DAY, "10:01"), "page_engagement");
        await page("a", at(DAY, "10:02"), "/pricing");
        expect(await groups()).toEqual([[["/", "/pricing", null, null, null], 1]]);
    });
});
