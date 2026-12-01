import { Prisma } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { clearVersionTimesSql } from "../analytics/rollup.ts";
import { prisma } from "../db.ts";
import { firstSeenSql } from "./report.ts";

// Two version queries that must not read every user-day as the table grows:
// the hourly clear of version times runs across every project, and the first
// day of each version is asked on every Versions page and app overview. With
// sequential scans switched off, a plan without a usable index still scans;
// one with it names the index.

afterAll(async () => {
    await prisma.$disconnect();
});

async function plan(sql: Prisma.Sql): Promise<string> {
    return prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe("SET LOCAL enable_seqscan = off");
        const rows = await tx.$queryRaw<{ "QUERY PLAN": string }[]>(Prisma.sql`EXPLAIN ${sql}`);
        return rows.map((row) => row["QUERY PLAN"]).join("\n");
    });
}

describe("the version queries", () => {
    it("clear old version times through an index, never a scan of every user-day", async () => {
        const text = await plan(clearVersionTimesSql(new Date("2026-10-01T00:00:00Z")));
        expect(text).not.toMatch(/Seq Scan on "UserDay"/);
        expect(text).toMatch(/UserDay_appVersionAt_idx/);
    });

    it("find each version's first day through an index", async () => {
        const text = await plan(firstSeenSql("p-any", ["2.4.0", "2.3.0"]));
        expect(text).not.toMatch(/Seq Scan on "UserDay"/);
        expect(text).toMatch(/UserDay_projectId_appVersion_day_idx/);
    });
});
