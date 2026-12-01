import { Prisma } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { rollUpVisits } from "./rollup.ts";

// DailyVisit from raw events: the day's totals for the site
// and per dimension value, recomputed rather than accumulated.

const ACCOUNT = "vitest-visits-rollup";
const DAY_MS = 86_400_000;
const now = new Date();
const DAY = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 3 * DAY_MS,
);
const END = new Date(DAY.getTime() + DAY_MS);
let projectId: string;
let extId: string;

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "visits", "web"));
    ({ projectId: extId } = await provisionProject(ACCOUNT, "ext", "extension"));
});
beforeEach(async () => {
    for (const id of [projectId, extId]) {
        await prisma.event.deleteMany({ where: { projectId: id } });
        await prisma.userDay.deleteMany({ where: { projectId: id } });
        await prisma.dailyVisit.deleteMany({ where: { projectId: id } });
    }
});
afterAll(async () => {
    await prisma.dailyVisit.deleteMany({ where: { projectId: { in: [projectId, extId] } } });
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
const signal = (ts: Date, ms: number, a?: string) =>
    add({ a, ts, name: "page_engagement", props: { $engaged_ms: ms, $path: "/" } });
const rows = () =>
    prisma.dailyVisit.findMany({
        where: { projectId },
        orderBy: [{ dimension: "asc" }, { value: "asc" }],
    });

describe("rollUpVisits", () => {
    it("writes the day's totals for the site and per dimension, from the visitor-day", async () => {
        await prisma.userDay.create({
            data: {
                projectId,
                anonymousId: "v",
                day: DAY,
                channel: "Organic Search",
                source: "Google",
                referrer: "google.com",
                medium: "cpc",
                term: "soup",
            },
        });
        await page(at(DAY, "10:00:00"), "/");
        await signal(at(DAY, "10:00:05"), 5_000);
        await rollUpVisits(DAY, END, 1000, [projectId]);
        const all = await rows();
        expect(all.find((row) => row.dimension === "all")).toMatchObject({
            value: "",
            visits: 1,
            bounces: 1,
            seconds: 5n,
        });
        expect(all.find((row) => row.dimension === "source")).toMatchObject({
            value: "Google",
            visits: 1,
        });
        expect(all.find((row) => row.dimension === "channel")).toMatchObject({
            value: "Organic Search",
        });
        expect(all.find((row) => row.dimension === "campaign")).toMatchObject({
            value: "(not set)",
        });
        expect(all.find((row) => row.dimension === "medium")).toMatchObject({
            value: "cpc",
            visits: 1,
        });
        expect(all.find((row) => row.dimension === "content")).toMatchObject({
            value: "(not set)",
        });
        expect(all.find((row) => row.dimension === "term")).toMatchObject({ value: "soup" });
        expect(all.find((row) => row.dimension === "landing")).toMatchObject({ value: "/" });
        expect(all.find((row) => row.dimension === "referrer")).toMatchObject({
            value: "google.com",
        });
    });

    it("gives the same numbers when run twice", async () => {
        await page(at(DAY, "10:00:00"), "/");
        await rollUpVisits(DAY, END, 1000, [projectId]);
        const first = await rows();
        await rollUpVisits(DAY, END, 1000, [projectId]);
        expect(await rows()).toEqual(first);
    });

    it("deletes a row that is no longer true", async () => {
        await page(at(DAY, "10:00:00"), "/old");
        await rollUpVisits(DAY, END, 1000, [projectId]);
        await prisma.event.updateMany({ where: { projectId }, data: { props: { $path: "/new" } } });
        await rollUpVisits(DAY, END, 1000, [projectId]);
        expect(
            (await rows()).filter((row) => row.dimension === "landing").map((row) => row.value),
        ).toEqual(["/new"]);
    });

    it("folds values past the cap into (other), keeping the sums", async () => {
        for (const [index, path] of ["/a", "/b", "/c"].entries())
            await page(at(DAY, `1${index}:00:00`), path, `v${index}`);
        await rollUpVisits(DAY, END, 2, [projectId]);
        const landing = (await rows()).filter((row) => row.dimension === "landing");
        expect(landing.map((row) => row.value)).toEqual(["(other)", "/a", "/b"]);
        expect(landing.reduce((sum, row) => sum + row.visits, 0)).toBe(3);
    });

    it("writes nothing for an extension", async () => {
        await prisma.event.create({
            data: {
                projectId: extId,
                anonymousId: "x",
                ts: at(DAY, "10:00:00"),
                name: "popup_opened",
                client: "extension",
                clientVersion: "0.6.0",
            },
        });
        await rollUpVisits(DAY, END, 1000, [extId]);
        expect(await prisma.dailyVisit.count({ where: { projectId: extId } })).toBe(0);
    });
});
