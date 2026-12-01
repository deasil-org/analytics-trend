import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { firstOwnDay, importedSpans } from "./spans.ts";

// Which days a project's imports cover: a finished import's
// days, within the range asked for, and only before the project's own first
// day, worked out when read, so a late own event ends the import's span.

const ACCOUNT = "vitest-import-spans";
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const days = (from: string, to: string) => ({ from: d(from), to: d(to) });
let projectId = "";

async function anImport(status: string, firstDay: string, lastDay: string, source = "ga4") {
    return prisma.historyImport.create({
        data: { projectId, source, status, firstDay: d(firstDay), lastDay: d(lastDay) },
    });
}

async function ownDay(on: string) {
    await prisma.userDay.create({ data: { projectId, anonymousId: `a-${on}`, day: d(on) } });
}

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    projectId = (
        await prisma.project.create({
            data: { name: "Site", kind: "web", writeKey: "wk_import_spans", accountId: account.id },
        })
    ).id;
});

beforeEach(async () => {
    await prisma.historyImport.deleteMany({ where: { projectId } });
    await prisma.userDay.deleteMany({ where: { projectId } });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("importedSpans", () => {
    it("clips a done import to the range and to the day before the first own day", async () => {
        const done = await anImport("done", "2024-01-01", "2024-12-31");
        await ownDay("2024-06-10");
        expect(await importedSpans(projectId, days("2024-03-01", "2024-07-01"))).toEqual([
            { importId: done.id, source: "ga4", from: d("2024-03-01"), to: d("2024-06-09") },
        ]);
    });

    it("ignores imports that are not done", async () => {
        for (const status of ["connecting", "queued", "running", "failed"])
            await anImport(status, "2024-01-01", "2024-01-31");
        expect(await importedSpans(projectId, days("2024-01-01", "2024-01-31"))).toEqual([]);
    });

    it("a late own event on an imported day ends the span there", async () => {
        const done = await anImport("done", "2024-01-01", "2024-12-31");
        await ownDay("2025-01-02");
        expect(await importedSpans(projectId, days("2024-01-01", "2024-12-31"))).toEqual([
            { importId: done.id, source: "ga4", from: d("2024-01-01"), to: d("2024-12-31") },
        ]);
        await ownDay("2024-05-01");
        expect(await importedSpans(projectId, days("2024-01-01", "2024-12-31"))).toEqual([
            { importId: done.id, source: "ga4", from: d("2024-01-01"), to: d("2024-04-30") },
        ]);
    });

    it("orders two imports' spans and drops one outside the range", async () => {
        const later = await anImport("done", "2024-01-01", "2024-06-30", "plausible");
        const earlier = await anImport("done", "2022-01-01", "2023-12-31");
        await anImport("done", "2020-01-01", "2020-12-31");
        expect(await importedSpans(projectId, days("2023-12-01", "2024-01-31"))).toEqual([
            { importId: earlier.id, source: "ga4", from: d("2023-12-01"), to: d("2023-12-31") },
            { importId: later.id, source: "plausible", from: d("2024-01-01"), to: d("2024-01-31") },
        ]);
    });

    it("has no span when the project has no imports", async () => {
        await ownDay("2024-01-05");
        expect(await importedSpans(projectId, days("2024-01-01", "2024-01-31"))).toEqual([]);
    });
});

describe("firstOwnDay", () => {
    it("is the project's earliest visitor-day, or null", async () => {
        expect(await firstOwnDay(projectId)).toBeNull();
        await ownDay("2024-03-02");
        await ownDay("2024-02-01");
        expect(await firstOwnDay(projectId)).toEqual(d("2024-02-01"));
    });
});
