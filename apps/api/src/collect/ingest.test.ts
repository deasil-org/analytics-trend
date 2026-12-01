import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { EventBatch } from "@analyticstrend/event-schema";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { ingestBatch } from "./ingest.ts";
import type { Resolution } from "./source.ts";

const ACCOUNT = "vitest-ingest";
let projectId: string;

const ANON = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

beforeAll(async () => {
    ({ projectId } = await provisionProject(ACCOUNT, "ingest-project", "extension"));
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

function batch(ts: string, names: string[] = ["popup_opened"]): EventBatch {
    return {
        writeKey: "unused-here",
        client: "extension",
        clientVersion: "0.1.0",
        anonymousId: ANON,
        events: names.map((name) => ({ name, ts })),
    };
}

describe("ingestBatch", () => {
    it("inserts raw events", async () => {
        const result = await ingestBatch(
            projectId,
            batch("2026-09-09T10:00:00.000Z", ["a_one", "a_two"]),
        );
        expect(result.inserted).toBe(2);

        const stored = await prisma.event.count({ where: { projectId, name: "a_one" } });
        expect(stored).toBe(1);
    });

    it("records exactly one UserDay row per user per day, however many events", async () => {
        await ingestBatch(projectId, batch("2026-09-10T08:00:00.000Z"));
        await ingestBatch(projectId, batch("2026-09-10T09:00:00.000Z"));
        await ingestBatch(projectId, batch("2026-09-10T23:59:00.000Z"));

        const rows = await prisma.userDay.findMany({
            where: { projectId, anonymousId: ANON, day: new Date("2026-09-10T00:00:00.000Z") },
        });
        expect(rows).toHaveLength(1);
    });

    it("splits a batch spanning two UTC days into two UserDay rows", async () => {
        const spanning: EventBatch = {
            ...batch("2026-09-11T23:00:00.000Z"),
            events: [
                { name: "popup_opened", ts: "2026-09-11T23:00:00.000Z" },
                { name: "popup_opened", ts: "2026-09-12T01:00:00.000Z" },
            ],
        };
        await ingestBatch(projectId, spanning);

        const rows = await prisma.userDay.findMany({
            where: {
                projectId,
                anonymousId: ANON,
                day: { gte: new Date("2026-09-11T00:00:00.000Z") },
            },
        });
        expect(rows).toHaveLength(2);
    });

    it("records events without any UserDay row when countTowardActivity is false", async () => {
        const anonymousId = "dddddddd-eeee-ffff-0000-111111111111";
        const result = await ingestBatch(
            projectId,
            { ...batch("2026-09-13T10:00:00.000Z", ["uninstall"]), anonymousId },
            { countTowardActivity: false },
        );

        expect(result.inserted).toBe(1);
        expect(await prisma.event.count({ where: { projectId, anonymousId } })).toBe(1);
        expect(await prisma.userDay.count({ where: { projectId, anonymousId } })).toBe(0);
    });

    it("keeps exactly one firstSeen row, and moves it when an earlier day arrives late", async () => {
        const anon = "11112222-3333-4444-5555-666677778888";
        const late: EventBatch = { ...batch("2026-08-20T10:00:00.000Z"), anonymousId: anon };
        const earlier: EventBatch = { ...batch("2026-08-10T10:00:00.000Z"), anonymousId: anon };

        await ingestBatch(projectId, late);
        await ingestBatch(projectId, earlier);

        const flagged = await prisma.userDay.findMany({
            where: { projectId, anonymousId: anon, firstSeen: true },
        });
        expect(flagged).toHaveLength(1);
        expect(flagged[0]?.day.toISOString()).toBe("2026-08-10T00:00:00.000Z");
    });
});

describe("ingestBatch, visitor-scoped source columns", () => {
    const DAY = "2026-09-20T10:00:00.000Z";

    // Each case gets its own visitor, because these assertions are about one
    // visitor-day's columns and the suite shares a project.
    function visitor(id: string): EventBatch {
        return { ...batch(DAY), anonymousId: id };
    }

    function rowFor(anonymousId: string) {
        return prisma.userDay.findFirstOrThrow({ where: { projectId, anonymousId } });
    }

    const GOOGLE = {
        source: "Google",
        channel: "Organic Search",
        campaign: null,
        medium: null,
        content: null,
        term: null,
        referrer: null,
    };
    const DIRECT = {
        source: "(direct)",
        channel: "Direct",
        campaign: null,
        medium: null,
        content: null,
        term: null,
        referrer: null,
    };
    const NOT_SET = {
        source: null,
        channel: null,
        campaign: null,
        medium: null,
        content: null,
        term: null,
        referrer: null,
    };

    it("records the resolved source on the visitor's day", async () => {
        const anon = "11111111-0000-0000-0000-000000000001";
        await ingestBatch(projectId, visitor(anon), { resolve: () => GOOGLE });

        expect(await rowFor(anon)).toMatchObject({ source: "Google", channel: "Organic Search" });
    });

    it("keeps the first known source when a later batch is Direct", async () => {
        const anon = "11111111-0000-0000-0000-000000000002";
        await ingestBatch(projectId, visitor(anon), { resolve: () => GOOGLE });
        await ingestBatch(projectId, visitor(anon), { resolve: () => DIRECT });

        expect((await rowFor(anon)).source).toBe("Google");
    });

    it("fills a source onto a day that started Direct", async () => {
        // Direct is the absence of information, not a value that should win a
        // race against information.
        const anon = "11111111-0000-0000-0000-000000000003";
        await ingestBatch(projectId, visitor(anon), { resolve: () => DIRECT });
        await ingestBatch(projectId, visitor(anon), {
            resolve: () => ({
                source: "Reddit",
                channel: "Social",
                campaign: null,
                medium: null,
                content: null,
                term: null,
                referrer: null,
            }),
        });

        expect((await rowFor(anon)).source).toBe("Reddit");
    });

    it("survives concurrent batches for the same visitor-day", async () => {
        // Two tabs, or a retry racing a fresh send. Exactly one row must survive,
        // holding the known source rather than the null.
        const anon = "11111111-0000-0000-0000-000000000004";
        await Promise.all([
            ingestBatch(projectId, visitor(anon), { resolve: () => GOOGLE }),
            ingestBatch(projectId, visitor(anon), { resolve: () => DIRECT }),
        ]);

        const rows = await prisma.userDay.findMany({ where: { projectId, anonymousId: anon } });
        expect(rows).toHaveLength(1);
        expect(rows[0]?.source).toBe("Google");
    });

    it("records the country on the visitor's day as well as the event", async () => {
        // The move that stops the country report truncating at the 90-day prune.
        const anon = "11111111-0000-0000-0000-000000000005";
        await ingestBatch(projectId, visitor(anon), {
            resolve: () => DIRECT,
            location: { country: "GB" },
        });

        expect((await rowFor(anon)).country).toBe("GB");
    });

    it("leaves firstSeen alone", async () => {
        const anon = "11111111-0000-0000-0000-000000000006";
        await ingestBatch(projectId, visitor(anon), { resolve: () => GOOGLE });

        expect((await rowFor(anon)).firstSeen).toBe(true);
    });

    it("upgrades (not set) to (direct), and (direct) to a real source, never back", async () => {
        const anon = "11111111-0000-0000-0000-000000000011";
        await ingestBatch(projectId, visitor(anon), { resolve: () => NOT_SET });
        await ingestBatch(projectId, visitor(anon), { resolve: () => DIRECT });
        expect((await rowFor(anon)).source).toBe("(direct)");

        await ingestBatch(projectId, visitor(anon), { resolve: () => GOOGLE });
        await ingestBatch(projectId, visitor(anon), { resolve: () => DIRECT });
        await ingestBatch(projectId, visitor(anon), { resolve: () => NOT_SET });
        expect((await rowFor(anon)).source).toBe("Google");
    });

    it("writes source, channel and campaign as one unit", async () => {
        // Per-column COALESCE used to produce Google with campaign spring: an
        // attribution that never happened.
        const anon = "11111111-0000-0000-0000-000000000012";
        await ingestBatch(projectId, visitor(anon), { resolve: () => GOOGLE });
        await ingestBatch(projectId, visitor(anon), {
            resolve: () => ({
                source: "Reddit",
                channel: "Social",
                campaign: "spring",
                medium: "social",
                content: "post",
                term: "soup",
                referrer: null,
            }),
        });

        expect(await rowFor(anon)).toMatchObject({
            source: "Google",
            campaign: null,
            medium: null,
            content: null,
            term: null,
        });
    });

    it("keeps a tagged link's medium, content and term with its source", async () => {
        const anon = "11111111-0000-0000-0000-000000000014";
        await ingestBatch(projectId, visitor(anon), { resolve: () => DIRECT });
        await ingestBatch(projectId, visitor(anon), {
            resolve: () => ({
                source: "Newsletter",
                channel: "Email",
                campaign: "autumn",
                medium: "email",
                content: "header",
                term: "soup",
                referrer: null,
            }),
        });

        expect(await rowFor(anon)).toMatchObject({
            source: "Newsletter",
            campaign: "autumn",
            medium: "email",
            content: "header",
            term: "soup",
        });
    });

    it("resolves each day of a batch from that day's own events, earliest of the best rank", async () => {
        // The SDK's queue survives page loads, so one batch can carry two visits
        // and straddle midnight.
        const anon = "11111111-0000-0000-0000-000000000013";
        const byTag: Record<string, Resolution> = {
            direct: DIRECT,
            reddit: {
                source: "Reddit",
                channel: "Social",
                campaign: null,
                medium: null,
                content: null,
                term: null,
                referrer: null,
            },
            google: GOOGLE,
        };
        const tagged: EventBatch = {
            ...batch("2026-09-21T10:00:00.000Z"),
            anonymousId: anon,
            events: [
                // Out of order on purpose: resolution follows timestamps, not the
                // order the queue happened to hold them in.
                { name: "page_view", ts: "2026-09-21T10:10:00.000Z", props: { tag: "google" } },
                { name: "page_view", ts: "2026-09-21T10:00:00.000Z", props: { tag: "direct" } },
                { name: "page_view", ts: "2026-09-21T10:05:00.000Z", props: { tag: "reddit" } },
                { name: "page_view", ts: "2026-09-22T09:00:00.000Z", props: { tag: "direct" } },
            ],
        };

        await ingestBatch(projectId, tagged, {
            resolve: (props) => byTag[String(props?.tag)] ?? NOT_SET,
        });

        const rows = await prisma.userDay.findMany({
            where: { projectId, anonymousId: anon },
            orderBy: { day: "asc" },
        });
        expect(rows.map((row) => row.source)).toEqual(["Reddit", "(direct)"]);
    });

    it("records the device on the visitor's day, and keeps the first one known", async () => {
        const anon = "11111111-0000-0000-0000-000000000021";
        await ingestBatch(projectId, visitor(anon), {
            device: { browser: "Chrome", os: "Windows", device: "desktop" },
        });
        await ingestBatch(projectId, visitor(anon), {
            device: { browser: "Firefox", os: "Linux", device: "desktop" },
        });

        expect(await rowFor(anon)).toMatchObject({
            browser: "Chrome",
            os: "Windows",
            device: "desktop",
        });
    });

    it("fills in the device on a day recorded before devices were", async () => {
        const anon = "11111111-0000-0000-0000-000000000022";
        await ingestBatch(projectId, visitor(anon));
        await ingestBatch(projectId, visitor(anon), {
            device: { browser: "Safari", os: "iOS", device: "mobile" },
        });

        expect(await rowFor(anon)).toMatchObject({
            browser: "Safari",
            os: "iOS",
            device: "mobile",
        });
    });

    it("records the region on the visitor's day, accents and all", async () => {
        const anon = "11111111-0000-0000-0000-000000000031";
        await ingestBatch(projectId, visitor(anon), {
            location: { country: "CA", region: "Québec" },
        });

        expect(await rowFor(anon)).toMatchObject({ country: "CA", region: "Québec" });
    });

    it("keeps a day's country and region from one lookup, never mixing in another", async () => {
        const anon = "11111111-0000-0000-0000-000000000032";
        await ingestBatch(projectId, visitor(anon), {
            location: { country: "CA", region: "Québec" },
        });
        await ingestBatch(projectId, visitor(anon), {
            location: { country: "US", region: "Vermont" },
        });

        expect(await rowFor(anon)).toMatchObject({ country: "CA", region: "Québec" });
    });

    it("keeps a day that started with a country and no region whole", async () => {
        // The cost of moving together: a later lookup's region is not grafted onto
        // an earlier lookup's country.
        const anon = "11111111-0000-0000-0000-000000000033";
        await ingestBatch(projectId, visitor(anon), { location: { country: "CA" } });
        await ingestBatch(projectId, visitor(anon), {
            location: { country: "CA", region: "Québec" },
        });

        expect(await rowFor(anon)).toMatchObject({ country: "CA", region: null });
    });

    it("fills in a location on a day recorded without one", async () => {
        const anon = "11111111-0000-0000-0000-000000000034";
        await ingestBatch(projectId, visitor(anon));
        await ingestBatch(projectId, visitor(anon), {
            location: { country: "BR", region: "São Paulo" },
        });

        expect(await rowFor(anon)).toMatchObject({ country: "BR", region: "São Paulo" });
    });
});

describe("ingestBatch, entry page and referring site", () => {
    const DAY = "2026-09-21";

    function pages(id: string, views: { at: string; path?: unknown; name?: string }[]): EventBatch {
        return {
            ...batch(`${DAY}T10:00:00.000Z`),
            anonymousId: id,
            events: views.map(({ at, path, name }) => ({
                name: name ?? "page_view",
                ts: `${DAY}T${at}:00.000Z`,
                ...(path === undefined ? {} : { props: { $path: path } }),
            })),
        };
    }

    function rowFor(anonymousId: string) {
        return prisma.userDay.findFirstOrThrow({ where: { projectId, anonymousId } });
    }

    const resolution = (source: string, referrer: string | null) => () => ({
        source,
        channel: source === "(direct)" ? "Direct" : "Referral",
        campaign: null,
        medium: null,
        content: null,
        term: null,
        referrer,
    });

    it("records the day's earliest page view as the entry page", async () => {
        const anon = "22222222-0000-0000-0000-000000000001";
        await ingestBatch(
            projectId,
            pages(anon, [
                { at: "10:05", path: "/second" },
                { at: "10:01", path: "/first" },
                { at: "10:00", path: "/not-a-page", name: "signup" },
            ]),
        );
        expect((await rowFor(anon)).entryPath).toBe("/first");
    });

    // An app's first screen is its user-day's entry, in the
    // same column, first known wins.
    function screens(
        id: string,
        views: { at: string; screen?: unknown; name?: string }[],
    ): EventBatch {
        return {
            ...batch(`${DAY}T10:00:00.000Z`),
            anonymousId: id,
            events: views.map(({ at, screen, name }) => ({
                name: name ?? "screen_view",
                ts: `${DAY}T${at}:00.000Z`,
                ...(screen === undefined ? {} : { props: { $screen: screen } }),
            })),
        };
    }

    it("records the day's earliest screen view as its first screen", async () => {
        const anon = "33333333-0000-0000-0000-000000000001";
        await ingestBatch(
            projectId,
            screens(anon, [
                { at: "10:05", screen: "Notes" },
                { at: "10:01", screen: "Onboarding" },
            ]),
        );
        expect((await rowFor(anon)).entryPath).toBe("Onboarding");
        await ingestBatch(projectId, screens(anon, [{ at: "09:00", screen: "Settings" }]));
        expect((await rowFor(anon)).entryPath).toBe("Onboarding");
    });

    it("takes the earlier of a page view and a screen view, as a Tauri app sends both", async () => {
        const pageFirst = "33333333-0000-0000-0000-000000000002";
        await ingestBatch(projectId, {
            ...pages(pageFirst, [{ at: "10:00", path: "/home" }]),
            events: [
                ...pages(pageFirst, [{ at: "10:00", path: "/home" }]).events,
                ...screens(pageFirst, [{ at: "10:01", screen: "Notes" }]).events,
            ],
        });
        expect((await rowFor(pageFirst)).entryPath).toBe("/home");
        const screenFirst = "33333333-0000-0000-0000-000000000003";
        await ingestBatch(projectId, {
            ...pages(screenFirst, []),
            events: [
                ...pages(screenFirst, [{ at: "10:01", path: "/home" }]).events,
                ...screens(screenFirst, [{ at: "10:00", screen: "Notes" }]).events,
            ],
        });
        expect((await rowFor(screenFirst)).entryPath).toBe("Notes");
    });

    it("takes no first screen from a screen view with no usable name", async () => {
        const anon = "33333333-0000-0000-0000-000000000004";
        await ingestBatch(
            projectId,
            screens(anon, [
                { at: "10:00", screen: "(other)" },
                { at: "10:01" },
                { at: "10:02", screen: 7 },
                { at: "10:03", screen: "Notes" },
            ]),
        );
        expect((await rowFor(anon)).entryPath).toBe("Notes");
    });

    it("keeps the entry page once set, even when an earlier page view arrives later", async () => {
        // First write wins, as it does for the device: two tabs cannot be ordered
        // across batches, and a stable answer beats a flickering one.
        const anon = "22222222-0000-0000-0000-000000000002";
        await ingestBatch(projectId, pages(anon, [{ at: "11:00", path: "/later" }]));
        await ingestBatch(projectId, pages(anon, [{ at: "09:00", path: "/earlier" }]));
        expect((await rowFor(anon)).entryPath).toBe("/later");
    });

    it("stores no entry page for a path it cannot trust", async () => {
        for (const [index, path] of ["(other)", "nopath", 42].entries()) {
            const anon = `22222222-0000-0000-0000-00000000001${index}`;
            await ingestBatch(projectId, pages(anon, [{ at: "10:00", path }]));
            expect((await rowFor(anon)).entryPath).toBeNull();
        }
    });

    it("clips an over-long entry page to the captured-path limit", async () => {
        const anon = "22222222-0000-0000-0000-000000000003";
        await ingestBatch(projectId, pages(anon, [{ at: "10:00", path: `/${"a".repeat(299)}` }]));
        expect((await rowFor(anon)).entryPath).toHaveLength(128);
    });

    it("stores the referrer with the source, and replaces both together", async () => {
        const anon = "22222222-0000-0000-0000-000000000004";
        await ingestBatch(projectId, pages(anon, [{ at: "10:00", path: "/" }]), {
            resolve: resolution("(direct)", null),
        });
        expect((await rowFor(anon)).referrer).toBeNull();
        await ingestBatch(projectId, pages(anon, [{ at: "10:10", path: "/" }]), {
            resolve: resolution("Reddit", "www.reddit.com"),
        });
        expect(await rowFor(anon)).toMatchObject({ source: "Reddit", referrer: "www.reddit.com" });
        // A weaker source later in the day changes neither.
        await ingestBatch(projectId, pages(anon, [{ at: "10:20", path: "/" }]), {
            resolve: resolution("(direct)", null),
        });
        expect(await rowFor(anon)).toMatchObject({ source: "Reddit", referrer: "www.reddit.com" });
    });

    it("keeps the referrer of a tagged visit", async () => {
        const anon = "22222222-0000-0000-0000-000000000005";
        await ingestBatch(projectId, pages(anon, [{ at: "10:00", path: "/" }]), {
            resolve: resolution("Newsletter", "mail.example"),
        });
        expect(await rowFor(anon)).toMatchObject({
            source: "Newsletter",
            referrer: "mail.example",
        });
    });

    it("stores no reserved label as a referrer, and clips a long one", async () => {
        const reserved = "22222222-0000-0000-0000-000000000006";
        await ingestBatch(projectId, pages(reserved, [{ at: "10:00", path: "/" }]), {
            resolve: resolution("x", "(other)"),
        });
        expect((await rowFor(reserved)).referrer).toBeNull();
        const long = "22222222-0000-0000-0000-000000000007";
        await ingestBatch(projectId, pages(long, [{ at: "10:00", path: "/" }]), {
            resolve: resolution("x", `${"a".repeat(100)}.example`),
        });
        expect((await rowFor(long)).referrer).toHaveLength(64);
    });

    it("leaves source and referrer from the same event when two batches race", async () => {
        const anon = "22222222-0000-0000-0000-000000000008";
        await Promise.all([
            ingestBatch(projectId, pages(anon, [{ at: "10:00", path: "/" }]), {
                resolve: resolution("Google", "www.google.com"),
            }),
            ingestBatch(projectId, pages(anon, [{ at: "10:00", path: "/" }]), {
                resolve: resolution("(direct)", null),
            }),
        ]);
        expect(await rowFor(anon)).toMatchObject({ source: "Google", referrer: "www.google.com" });
    });
});

// Each user-day keeps the version of its latest event that
// carried one, so an update mid-day counts on the new version and an old
// queued batch delivered late cannot roll the day back.
describe("ingestBatch, the app version", () => {
    const V_ACCOUNT = "vitest-ingest-version";
    let site: string;
    let seq = 0;

    beforeAll(async () => {
        ({ projectId: site } = await provisionProject(V_ACCOUNT, "ingest-version-site", "web"));
    });

    afterAll(async () => {
        await prisma.account.deleteMany({ where: { name: V_ACCOUNT } });
    });

    // A fresh visitor per test, so the tests never share a day.
    function versioned(times: string[], appVersion?: string) {
        return {
            writeKey: "unused-here",
            client: "app" as const,
            clientVersion: "test",
            anonymousId: `v0000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
            ...(appVersion ? { appVersion } : {}),
            events: times.map((ts) => ({ name: "app_opened", ts })),
        };
    }
    const nextUser = () => {
        seq += 1;
    };
    const dayOf = (anonymousId: string, day: string) =>
        prisma.userDay.findUniqueOrThrow({
            where: {
                projectId_anonymousId_day: {
                    projectId: site,
                    anonymousId,
                    day: new Date(`${day}T00:00:00.000Z`),
                },
            },
        });

    it("takes the version of the latest event, so an update mid-day counts on the new one", async () => {
        nextUser();
        const older = versioned(["2026-09-12T09:00:00.000Z"], "2.3.0");
        await ingestBatch(site, older);
        await ingestBatch(site, versioned(["2026-09-12T10:00:00.000Z"], "2.4.0"));
        expect(await dayOf(older.anonymousId, "2026-09-12")).toMatchObject({
            appVersion: "2.4.0",
            appVersionAt: new Date("2026-09-12T10:00:00.000Z"),
        });
    });

    it("keeps the later version when an older batch arrives after it", async () => {
        nextUser();
        const newer = versioned(["2026-09-12T10:00:00.000Z"], "2.4.0");
        await ingestBatch(site, newer);
        await ingestBatch(site, versioned(["2026-09-12T09:00:00.000Z"], "2.3.0"));
        expect((await dayOf(newer.anonymousId, "2026-09-12")).appVersion).toBe("2.4.0");
    });

    it("leaves the version alone when a batch carries none", async () => {
        nextUser();
        const first = versioned(["2026-09-12T09:00:00.000Z"], "2.3.0");
        await ingestBatch(site, first);
        await ingestBatch(site, versioned(["2026-09-12T11:00:00.000Z"]));
        expect(await dayOf(first.anonymousId, "2026-09-12")).toMatchObject({
            appVersion: "2.3.0",
            appVersionAt: new Date("2026-09-12T09:00:00.000Z"),
        });
    });

    it("gives each day of a batch that straddles midnight its own latest time", async () => {
        nextUser();
        const late = versioned(["2026-09-12T23:50:00.000Z", "2026-09-13T00:10:00.000Z"], "2.4.0");
        await ingestBatch(site, late);
        expect(await dayOf(late.anonymousId, "2026-09-12")).toMatchObject({
            appVersion: "2.4.0",
            appVersionAt: new Date("2026-09-12T23:50:00.000Z"),
        });
        expect(await dayOf(late.anonymousId, "2026-09-13")).toMatchObject({
            appVersion: "2.4.0",
            appVersionAt: new Date("2026-09-13T00:10:00.000Z"),
        });
    });

    it("marks the project as having versions the first time one arrives, and never moves the mark", async () => {
        await prisma.project.update({ where: { id: site }, data: { versionsSeenAt: null } });
        nextUser();
        await ingestBatch(site, versioned(["2026-09-12T09:00:00.000Z"]));
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: site } })).versionsSeenAt,
        ).toBeNull();
        await ingestBatch(site, versioned(["2026-09-12T09:30:00.000Z"], "2.3.0"));
        const marked = (await prisma.project.findUniqueOrThrow({ where: { id: site } }))
            .versionsSeenAt;
        expect(marked).toBeInstanceOf(Date);
        await ingestBatch(site, versioned(["2026-09-12T10:00:00.000Z"], "2.4.0"));
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: site } })).versionsSeenAt,
        ).toEqual(marked);
    });

    it("writes no version where it writes no user-day", async () => {
        nextUser();
        const leaving = versioned(["2026-09-12T09:00:00.000Z"], "2.4.0");
        await ingestBatch(site, leaving, { countTowardActivity: false });
        expect(
            await prisma.userDay.count({
                where: { projectId: site, anonymousId: leaving.anonymousId },
            }),
        ).toBe(0);
    });
});

describe("ingestBatch and page_engagement", () => {
    it("stores a page_engagement signal but writes no visitor-day for it", async () => {
        const ts = new Date().toISOString();
        await ingestBatch(projectId, {
            writeKey: "wk",
            client: "web",
            clientVersion: "0.6.0",
            anonymousId: "signal-only",
            events: [{ name: "page_engagement", ts, props: { $engaged_ms: 4000, $path: "/" } }],
        });
        expect(await prisma.event.count({ where: { projectId, anonymousId: "signal-only" } })).toBe(
            1,
        );
        expect(
            await prisma.userDay.count({ where: { projectId, anonymousId: "signal-only" } }),
        ).toBe(0);
    });

    it("keeps a signal out of a visitor-day's entry page, beside a page view", async () => {
        const ts = new Date().toISOString();
        await ingestBatch(projectId, {
            writeKey: "wk",
            client: "web",
            clientVersion: "0.6.0",
            anonymousId: "mixed",
            events: [
                { name: "page_engagement", ts, props: { $engaged_ms: 4000, $path: "/old" } },
                { name: "page_view", ts, props: { $path: "/new" } },
            ],
        });
        const day = await prisma.userDay.findFirstOrThrow({
            where: { projectId, anonymousId: "mixed" },
        });
        expect(day.entryPath).toBe("/new");
    });
});
