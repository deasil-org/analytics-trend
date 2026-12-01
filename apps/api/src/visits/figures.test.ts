import { Prisma } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Filter, Scope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { provisionProject } from "../provision.ts";
import { figuresOf, visitColumns, visitSummary } from "./figures.ts";
import { rollUpVisits } from "./rollup.ts";

// Visit figures for a report: from the daily totals, or
// from raw events under a filter, and withheld under 5 visits.

const ACCOUNT = "vitest-visits-figures";
const DAY_MS = 86_400_000;
const now = new Date();
const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
const DAY = new Date(today.getTime() - 3 * DAY_MS);
let projectId: string;

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    ({ projectId } = await provisionProject(ACCOUNT, "figures", "web"));
});
beforeEach(async () => {
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.dailyVisit.deleteMany({ where: { projectId } });
});
afterAll(async () => {
    await prisma.dailyVisit.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

const at = (day: Date, time: string) => new Date(`${day.toISOString().slice(0, 10)}T${time}Z`);
const add = (a: string, ts: Date, name: string, props: Record<string, unknown>) =>
    prisma.event.create({
        data: {
            projectId,
            anonymousId: a,
            ts,
            name,
            props: props as Prisma.InputJsonObject,
            client: "web",
            clientVersion: "0.6.0",
        },
    });
const scope = (from = DAY, to = DAY, filters: Filter[] = []): Scope => ({
    from,
    to,
    previous: null,
    filters,
    all: false,
    today,
});

async function fiveVisits(source: string) {
    for (let index = 0; index < 5; index += 1) {
        const a = `${source}-${index}`;
        await prisma.userDay.create({
            data: { projectId, anonymousId: a, day: DAY, source, channel: "Referral" },
        });
        await add(a, at(DAY, `1${index}:00:00`), "page_view", { $path: "/" });
        await add(a, at(DAY, `1${index}:00:30`), "page_engagement", {
            $engaged_ms: 30_000,
            $path: "/",
        });
    }
}

describe("figuresOf", () => {
    it("withholds bounces, rate and duration under 5 visits", () => {
        expect(figuresOf(4, 2, 100)).toEqual({
            visits: 4,
            bounces: null,
            bounceRate: null,
            averageSeconds: null,
        });
        expect(figuresOf(5, 2, 100)).toEqual({
            visits: 5,
            bounces: 2,
            bounceRate: 0.4,
            averageSeconds: 20,
        });
    });
});

describe("visitColumns", () => {
    it("reads the daily totals without a filter", async () => {
        await fiveVisits("Google");
        await rollUpVisits(DAY, new Date(DAY.getTime() + DAY_MS), 1000, [projectId]);
        const { byValue } = await visitColumns(
            { id: projectId, visitsFrom: null },
            scope(),
            now,
            "source",
            ["Google"],
        );
        expect(byValue.get("Google")).toEqual({
            visits: 5,
            bounces: 0,
            bounceRate: 0,
            averageSeconds: 30,
        });
    });

    it("agrees under a filter on the same dimension, from raw events", async () => {
        await fiveVisits("Google");
        await fiveVisits("Bing");
        await rollUpVisits(DAY, new Date(DAY.getTime() + DAY_MS), 1000, [projectId]);
        const project = { id: projectId, visitsFrom: null };
        const plain = await visitColumns(project, scope(), now, "source", ["Google"]);
        const filtered = await visitColumns(
            project,
            scope(DAY, DAY, [{ dimension: "source", value: "Google" }]),
            now,
            "source",
            ["Google"],
        );
        expect(filtered.byValue.get("Google")).toEqual(plain.byValue.get("Google"));
        expect(filtered.byValue.get("Google")?.visits).toBe(5);
    });

    // A filter that leaves a report with no rows, such as one carried from
    // Sources to Referrals, asks for no values: nothing to count, not a 500.
    it("counts nothing for no values under a filter", async () => {
        await fiveVisits("Google");
        const { byValue } = await visitColumns(
            { id: projectId, visitsFrom: null },
            scope(DAY, DAY, [{ dimension: "source", value: "Bing" }]),
            now,
            "source",
            [],
        );
        expect(byValue.size).toBe(0);
    });

    it("is null, with the day it counts from, for a range wholly before visits were counted", async () => {
        const result = await visitColumns(
            { id: projectId, visitsFrom: DAY },
            scope(new Date(DAY.getTime() - 40 * DAY_MS), new Date(DAY.getTime() - DAY_MS)),
            now,
            "total",
        );
        expect(result.byValue.get("")).toBeNull();
        expect(result.visitsFrom).toBe(DAY.toISOString().slice(0, 10));
    });

    it("says nothing about a start when visitsFrom is null", async () => {
        const result = await visitColumns(
            { id: projectId, visitsFrom: null },
            scope(new Date(DAY.getTime() - 40 * DAY_MS)),
            now,
            "total",
        );
        expect(result.visitsFrom).toBeNull();
        expect(result.byValue.get("")).toEqual({
            visits: 0,
            bounces: null,
            bounceRate: null,
            averageSeconds: null,
        });
    });
});

describe("visitSummary", () => {
    it("compares with the previous period only when that is counted in full", async () => {
        const before = new Date(DAY.getTime() - DAY_MS);
        const range = { ...scope(DAY, DAY), previous: { from: before, to: before } };
        expect(
            (await visitSummary({ id: projectId, visitsFrom: DAY }, range, now)).previous,
        ).toBeNull();
        expect(
            (await visitSummary({ id: projectId, visitsFrom: null }, range, now)).previous,
        ).toEqual({
            visits: 0,
            bounces: null,
            bounceRate: null,
            averageSeconds: null,
        });
    });
});
