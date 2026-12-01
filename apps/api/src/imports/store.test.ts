import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import {
    deleteImport,
    foldDays,
    IMPORT_VALUE_CAP,
    overlapping,
    writeRows,
    type DayRow,
} from "./store.ts";

// Writing and removing an import's rows, and the overlap
// rule for a second import on one project.

const ACCOUNT = "vitest-import-store";
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
let accountId = "";
let projectId = "";

async function anImport(firstDay: string, lastDay: string, source = "ga4", status = "done") {
    return prisma.historyImport.create({
        data: { projectId, source, status, firstDay: d(firstDay), lastDay: d(lastDay) },
    });
}

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    accountId = (await prisma.account.create({ data: { name: ACCOUNT } })).id;
});

beforeEach(async () => {
    await prisma.project.deleteMany({ where: { accountId } });
    projectId = (
        await prisma.project.create({
            data: {
                name: "Site",
                kind: "web",
                writeKey: `wk_import_store_${Date.now()}`,
                accountId,
            },
        })
    ).id;
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("overlapping", () => {
    it("finds an import whose days overlap, and not the import itself", async () => {
        const first = await anImport("2023-01-01", "2024-12-31");
        expect(await overlapping(projectId, d("2024-06-01"), d("2025-06-01"))).toEqual({
            id: first.id,
            source: "ga4",
        });
        expect(await overlapping(projectId, d("2025-01-01"), d("2025-06-01"))).toBeNull();
        expect(await overlapping(projectId, d("2024-06-01"), d("2025-06-01"), first.id)).toBeNull();
    });

    it("ignores failed imports", async () => {
        await anImport("2023-01-01", "2024-12-31", "ga4", "failed");
        expect(await overlapping(projectId, d("2024-06-01"), d("2025-06-01"))).toBeNull();
    });
});

describe("writeRows", () => {
    it("writes rows idempotently", async () => {
        const run = await anImport("2024-01-01", "2024-01-02", "plausible", "running");
        const days: DayRow[] = [
            {
                day: d("2024-01-01"),
                dimension: "total",
                value: "",
                visitors: 10,
                views: 30,
                visits: 12,
                bounces: 4,
                seconds: 600,
            },
            { day: d("2024-01-01"), dimension: "path", value: "/", visitors: 8, views: 20 },
        ];
        const events = [{ day: d("2024-01-01"), name: "signup", count: 3, visitors: 2 }];
        await writeRows(run.id, projectId, days, events);
        await writeRows(run.id, projectId, days, events);
        expect(await prisma.importedDay.count({ where: { importId: run.id } })).toBe(2);
        const total = await prisma.importedDay.findFirstOrThrow({
            where: { importId: run.id, dimension: "total" },
        });
        expect({
            visitors: total.visitors,
            views: total.views,
            seconds: Number(total.seconds),
        }).toEqual({ visitors: 10, views: 30, seconds: 600 });
        expect(await prisma.importedEvent.count({ where: { importId: run.id } })).toBe(1);
    });
});

describe("deleteImport", () => {
    it("removes its rows and its credential", async () => {
        const run = await anImport("2024-01-01", "2024-01-02");
        await writeRows(
            run.id,
            projectId,
            [{ day: d("2024-01-01"), dimension: "total", value: "", visitors: 1 }],
            [{ day: d("2024-01-01"), name: "page_view", count: 1 }],
        );
        await prisma.importCredential.create({ data: { importId: run.id, sealed: "sealed" } });
        await deleteImport(run.id);
        expect(await prisma.importedDay.count({ where: { importId: run.id } })).toBe(0);
        expect(await prisma.importedEvent.count({ where: { importId: run.id } })).toBe(0);
        expect(await prisma.importCredential.count({ where: { importId: run.id } })).toBe(0);
        expect(await prisma.historyImport.count({ where: { id: run.id } })).toBe(0);
    });

    it("deleting the project removes its imports", async () => {
        const run = await anImport("2024-01-01", "2024-01-02");
        await writeRows(
            run.id,
            projectId,
            [{ day: d("2024-01-01"), dimension: "total", value: "", visitors: 1 }],
            [],
        );
        await prisma.project.delete({ where: { id: projectId } });
        expect(await prisma.historyImport.count({ where: { id: run.id } })).toBe(0);
        expect(await prisma.importedDay.count({ where: { importId: run.id } })).toBe(0);
    });
});

describe("foldDays", () => {
    it("folds a day's values beyond the cap into (other)", async () => {
        expect(IMPORT_VALUE_CAP).toBe(1000);
        const run = await anImport("2024-01-01", "2024-01-02", "plausible", "running");
        const rows: DayRow[] = [];
        // 1,005 paths on the 1st: /p0 has the most visitors, /p1004 the fewest.
        for (let i = 0; i < 1005; i++)
            rows.push({
                day: d("2024-01-01"),
                dimension: "path",
                value: `/p${i}`,
                visitors: 2000 - i,
                views: 1,
            });
        rows.push({
            day: d("2024-01-02"),
            dimension: "path",
            value: "/only",
            visitors: 1,
            views: 1,
        });
        rows.push({
            day: d("2024-01-01"),
            dimension: "total",
            value: "",
            visitors: 5000,
            views: 1005,
        });
        await writeRows(run.id, projectId, rows, []);

        await foldDays(run.id, d("2024-01-01"), d("2024-01-02"));

        const first = await prisma.importedDay.findMany({
            where: { importId: run.id, day: d("2024-01-01"), dimension: "path" },
        });
        expect(first).toHaveLength(1001);
        const other = first.find((row) => row.value === "(other)");
        // /p1000 to /p1004: visitors 1000 + 999 + 998 + 997 + 996.
        expect(other?.visitors).toBe(4990);
        expect(other?.views).toBe(5);
        expect(first.some((row) => row.value === "/p999")).toBe(true);
        expect(first.some((row) => row.value === "/p1000")).toBe(false);
        expect(
            await prisma.importedDay.count({ where: { importId: run.id, day: d("2024-01-02") } }),
        ).toBe(1);
        expect(
            await prisma.importedDay.count({ where: { importId: run.id, dimension: "total" } }),
        ).toBe(1);

        // Folding again, as every later unit of the window does, changes nothing.
        await foldDays(run.id, d("2024-01-01"), d("2024-01-02"));
        const again = await prisma.importedDay.findMany({
            where: { importId: run.id, day: d("2024-01-01"), dimension: "path" },
        });
        expect(again).toHaveLength(1001);
        expect(again.find((row) => row.value === "(other)")?.visitors).toBe(4990);
    });
});
