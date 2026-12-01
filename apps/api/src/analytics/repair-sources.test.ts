import type { Prisma } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Datasets } from "../collect/datasets.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { repairSources } from "./repair-sources.ts";

const ACCOUNT = "vitest-repair-sources";
// Near rollup.test.ts's clock on purpose: the repair ends with a rollup, and a
// rollup prunes raw events older than its retention window across every
// project. Keeping the same "now" means this file prunes nothing that file
// does not already.
const NOW = new Date("2026-09-09T12:00:00.000Z");
const DAY = new Date("2026-09-06T00:00:00.000Z");

const datasets: Datasets = {
    spam: new Set(),
    sources: new Map([["www.google.com", { name: "Google", channel: "Organic Search" }]]),
};

let webId: string;
let extensionId: string;

async function cleanup() {
    const projects = await prisma.project.findMany({
        where: { account: { name: ACCOUNT } },
        select: { id: true },
    });
    const ids = projects.map((project) => project.id);
    await prisma.dailyDimension.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.dailyEventCount.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.userDay.deleteMany({ where: { projectId: { in: ids } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
}

beforeEach(async () => {
    await cleanup();
    ({ projectId: webId } = await provisionProject(ACCOUNT, "repair-web", "web"));
    ({ projectId: extensionId } = await provisionProject(ACCOUNT, "repair-extension", "extension"));
});

afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
});

async function visitorDay(
    projectId: string,
    anonymousId: string,
    stored: { source: string | null; channel?: string | null; campaign?: string | null },
) {
    await prisma.userDay.create({
        data: {
            projectId,
            anonymousId,
            day: DAY,
            firstSeen: true,
            source: stored.source,
            channel: stored.channel ?? null,
            campaign: stored.campaign ?? null,
        },
    });
}

async function event(
    projectId: string,
    anonymousId: string,
    props: Prisma.InputJsonObject,
    hour = 8,
) {
    await prisma.event.create({
        data: {
            projectId,
            name: "page_view",
            anonymousId,
            ts: new Date(DAY.getTime() + hour * 3_600_000),
            props,
            client: "web",
            clientVersion: "0.2.0",
        },
    });
}

function row(projectId: string, anonymousId: string) {
    return prisma.userDay.findUniqueOrThrow({
        where: { projectId_anonymousId_day: { projectId, anonymousId, day: DAY } },
    });
}

const repair = () => repairSources({ now: NOW, datasets, projectIds: [webId, extensionId] });

// Each test runs a 90-day repair and a rollup, about a second alone. The
// rollup takes a database-wide advisory lock, so under the full parallel suite
// these queue behind rollup.test.ts's runs as well; five seconds is not enough.
// The 90 days take that lock 90 times, and with the goal and funnel suites
// running beside them a test has been seen to pass 30 seconds while queueing,
// though it does a second's work.
describe("repairSources", { timeout: 90_000 }, () => {
    it("turns a phase 1 null into (direct) when the events show capture was on", async () => {
        // Phase 1 stored a direct visit and an unknown one alike, as null.
        await visitorDay(webId, "a", { source: null });
        await event(webId, "a", { $path: "/" });

        await repair();

        expect(await row(webId, "a")).toMatchObject({ source: "(direct)", channel: "Direct" });
    });

    it("corrects a source stored beside another visit's campaign", async () => {
        // Per-column COALESCE could keep Google beside a campaign Google never had.
        await visitorDay(webId, "a", {
            source: "Google",
            channel: "Organic Search",
            campaign: "spring",
        });
        await event(webId, "a", { $path: "/", $referrer: "www.google.com" });

        await repair();

        expect(await row(webId, "a")).toMatchObject({ source: "Google", campaign: null });
    });

    it("leaves a visitor-day alone when its raw events are gone", async () => {
        // Nothing to recompute from. Overwriting what we know with "unknown"
        // would be the repair doing damage.
        await visitorDay(webId, "a", { source: "Reddit", channel: "Social" });

        await repair();

        expect((await row(webId, "a")).source).toBe("Reddit");
    });

    it("fills in the referring site and the entry page from the raw events", async () => {
        await visitorDay(webId, "a", { source: "Google", channel: "Organic Search" });
        await event(webId, "a", { $path: "/second" }, 9);
        await event(webId, "a", { $path: "/landing", $referrer: "www.google.com" }, 8);

        await repair();

        expect(await row(webId, "a")).toMatchObject({
            source: "Google",
            referrer: "www.google.com",
            entryPath: "/landing",
        });
    });

    // How the days still held raw gain the link's other tags.
    it("fills in the medium, content and term from the raw events, once", async () => {
        await visitorDay(webId, "a", {
            source: "Newsletter",
            channel: "Email",
            campaign: "autumn",
        });
        // Everything else already right, so only the tags can make it change.
        await prisma.userDay.updateMany({
            where: { projectId: webId, anonymousId: "a" },
            data: { entryPath: "/" },
        });
        await event(webId, "a", {
            $path: "/",
            $utm_source: "newsletter",
            $utm_medium: "email",
            $utm_campaign: "autumn",
            $utm_content: "header",
            $utm_term: "soup",
        });

        const result = await repair();

        expect(await row(webId, "a")).toMatchObject({
            source: "Newsletter",
            medium: "email",
            content: "header",
            term: "soup",
        });
        expect(result.changed).toBe(1);
        expect((await repair()).changed).toBe(0);
    });

    it("moves an AI assistant's visits to their own channel", async () => {
        await visitorDay(webId, "a", { source: "chatgpt.com", channel: "Referral" });
        await event(webId, "a", { $path: "/", $referrer: "chatgpt.com" });

        const result = await repair();

        expect(await row(webId, "a")).toMatchObject({
            source: "ChatGPT",
            channel: "AI Assistants",
            referrer: "chatgpt.com",
        });
        expect(result.changed).toBe(1);
        expect((await repair()).changed).toBe(0);
    });

    it("changes nothing the second time", async () => {
        await visitorDay(webId, "a", { source: null });
        await event(webId, "a", { $path: "/" });

        const first = await repair();
        const second = await repair();

        expect(first.changed).toBe(1);
        expect(second).toEqual({ visitorDays: 1, changed: 0 });
    });

    it("leaves extension projects untouched", async () => {
        await visitorDay(extensionId, "a", { source: null });
        await event(extensionId, "a", { $path: "/" });

        await repair();

        expect((await row(extensionId, "a")).source).toBeNull();
    });

    it("rebuilds the rollup from the corrected sources", async () => {
        await visitorDay(webId, "a", { source: null });
        await event(webId, "a", { $path: "/" });

        await repair();

        const rows = await prisma.dailyDimension.findMany({
            where: { projectId: webId, day: DAY, dimension: "source" },
            select: { value: true, events: true },
        });
        expect(rows).toEqual([{ value: "(direct)", events: 1 }]);
    });
});
