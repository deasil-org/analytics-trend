import { Prisma } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { visitRowsSql } from "./form.ts";

// Visits from raw events: checked on the per-visit rows the
// rollup, the backfill and filtered reads all sum.

const ACCOUNT = "vitest-visits-form";
const DAY_MS = 86_400_000;
const now = new Date();
const DAY = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 3 * DAY_MS,
);
let projectId: string;

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "visits", "web"));
});
beforeEach(async () => {
    await prisma.event.deleteMany({ where: { projectId } });
});
afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

const at = (day: Date, time: string) => new Date(`${day.toISOString().slice(0, 10)}T${time}Z`);
const add = (data: { a?: string; ts: Date; name: string; props?: Record<string, unknown> }) =>
    prisma.event.create({
        data: {
            projectId,
            anonymousId: data.a ?? "v",
            ts: data.ts,
            name: data.name,
            props: (data.props ?? {}) as Prisma.InputJsonObject,
            client: "web",
            clientVersion: "0.6.0",
        },
    });
const page = (ts: Date, path: string, a?: string) =>
    add({ a, ts, name: "page_view", props: { $path: path } });
const signal = (ts: Date, ms: unknown, a?: string) =>
    add({ a, ts, name: "page_engagement", props: { $engaged_ms: ms, $path: "/" } });

type Visit = { a: string; landing: string | null; seconds: bigint; bounced: boolean; began: Date };
async function visits(from = DAY, end = new Date(DAY.getTime() + DAY_MS)): Promise<Visit[]> {
    return prisma.$queryRaw<Visit[]>(
        Prisma.sql`SELECT a, landing, seconds, bounced, began FROM (${visitRowsSql({ projectId }, from, end)}) v ORDER BY a, began`,
    );
}

describe("visitRowsSql", () => {
    it("keeps events 29 minutes apart in one visit, and splits them at 31", async () => {
        await page(at(DAY, "10:00:00"), "/");
        await page(at(DAY, "10:29:00"), "/a");
        await page(at(DAY, "11:00:01"), "/b");
        expect((await visits()).map((visit) => visit.landing)).toEqual(["/", "/b"]);
    });

    it("joins a signal after a long read to its visit, as its duration", async () => {
        await page(at(DAY, "10:00:00"), "/");
        await signal(at(DAY, "10:40:00"), 1_800_000);
        expect(await visits()).toMatchObject([{ landing: "/", seconds: 1800n, bounced: false }]);
    });

    it("counts a visit across midnight whole, on the day it began", async () => {
        const next = new Date(DAY.getTime() + DAY_MS);
        await page(at(DAY, "23:50:00"), "/");
        await page(at(next, "00:10:00"), "/b");
        await signal(at(next, "00:12:00"), 90_000);
        expect(await visits()).toMatchObject([{ landing: "/", seconds: 90n, bounced: false }]);
        expect(await visits(next, new Date(next.getTime() + DAY_MS))).toEqual([]);
    });

    it("falls back to first-to-last event time when no signal arrived", async () => {
        await page(at(DAY, "10:00:00"), "/");
        await page(at(DAY, "10:02:30"), "/b");
        expect(await visits()).toMatchObject([{ seconds: 150n, bounced: false }]);
    });

    it("is a bounce under 10 seconds visible, and not at 10", async () => {
        await page(at(DAY, "10:00:00"), "/", "short");
        await signal(at(DAY, "10:00:09"), 9_000, "short");
        await page(at(DAY, "10:00:00"), "/", "long");
        await signal(at(DAY, "10:00:10"), 10_000, "long");
        expect((await visits()).map((visit) => [visit.a, visit.bounced])).toEqual([
            ["long", false],
            ["short", true],
        ]);
    });

    it("is a bounce on one page view with no signal, however long", async () => {
        await page(at(DAY, "10:00:00"), "/");
        expect(await visits()).toMatchObject([{ seconds: 0n, bounced: true }]);
    });

    it("is no bounce with an event of the site's own", async () => {
        await page(at(DAY, "10:00:00"), "/");
        await add({ ts: at(DAY, "10:00:03"), name: "newsletter_signup" });
        expect(await visits()).toMatchObject([{ bounced: false }]);
    });

    it("never makes a visit of signals alone", async () => {
        await signal(at(DAY, "10:00:00"), 5_000);
        await signal(at(DAY, "12:00:00"), 5_000);
        expect(await visits()).toEqual([]);
    });

    it("counts a signal with a missing or invalid $engaged_ms as one with no time", async () => {
        await page(at(DAY, "10:00:00"), "/");
        await add({ ts: at(DAY, "10:00:20"), name: "page_engagement", props: { $path: "/" } });
        await signal(at(DAY, "10:00:30"), "lots");
        expect(await visits()).toMatchObject([{ seconds: 0n, bounced: true }]);
    });

    it("falls back to first-to-last when its only signals carry no valid time", async () => {
        await page(at(DAY, "10:00:00"), "/");
        await signal(at(DAY, "10:00:40"), "lots");
        await page(at(DAY, "10:02:00"), "/b");
        expect(await visits()).toMatchObject([{ seconds: 120n, bounced: false }]);
    });

    it("names no landing page when the first page view has no path", async () => {
        await add({ ts: at(DAY, "10:00:00"), name: "page_view", props: {} });
        await page(at(DAY, "10:01:00"), "/b");
        expect(await visits()).toMatchObject([{ landing: null }]);
    });

    it("leaves out a visit that began the day before the range", async () => {
        const before = new Date(DAY.getTime() - DAY_MS);
        await page(at(before, "23:55:00"), "/");
        await page(at(DAY, "00:05:00"), "/b");
        expect(await visits()).toEqual([]);
    });
});
