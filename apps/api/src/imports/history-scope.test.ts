import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { authorizeProject } from "../accounts/access.ts";
import { getProjectSummaries } from "../analytics/live.ts";
import { parseScope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// A project's history starts at its first imported day when that is earlier
// than the project: "All time" and a chosen range reach
// back to it, and the dashboard is told where it starts.

const ACCOUNT = "vitest-import-history";
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const NOW = d("2026-06-15");
let accountId = "";
let projectId = "";
let userId = "";

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.user.deleteMany({ where: { email: "history@import-history.test" } });
    accountId = (await prisma.account.create({ data: { name: ACCOUNT } })).id;
    userId = (
        await prisma.user.create({
            data: {
                email: "history@import-history.test",
                passwordHash: "x",
                memberships: { create: { accountId, role: "read" } },
            },
        })
    ).id;
    projectId = (
        await prisma.project.create({
            data: {
                name: "Site",
                kind: "web",
                writeKey: "wk_import_history",
                accountId,
                createdAt: d("2026-03-01"),
            },
        })
    ).id;
    await listEveryProject(accountId);
    await prisma.historyImport.create({
        data: {
            projectId,
            source: "ga4",
            status: "failed",
            firstDay: d("2019-01-01"),
            lastDay: d("2020-01-01"),
        },
    });
    await prisma.historyImport.create({
        data: {
            projectId,
            source: "ga4",
            status: "done",
            firstDay: d("2022-05-01"),
            lastDay: d("2026-02-28"),
        },
    });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.user.deleteMany({ where: { email: "history@import-history.test" } });
    await prisma.$disconnect();
});

describe("a project's history start", () => {
    it("is its first finished import's first day", async () => {
        const access = await authorizeProject(userId, projectId, "read");
        if (!access.ok) throw new Error("no access");
        expect(access.project.historyFrom).toEqual(d("2022-05-01"));
    });

    it("is where All time starts, and how far back a range may reach", () => {
        const project = { createdAt: d("2026-03-01"), historyFrom: d("2022-05-01") };
        const all = parseScope({ range: "all" }, project, NOW);
        expect(all.ok && all.scope.from).toEqual(d("2022-05-01"));
        expect(parseScope({ from: "2023-01-01", to: "2023-01-31" }, project, NOW).ok).toBe(true);
        expect(parseScope({ from: "2022-04-30", to: "2023-01-31" }, project, NOW)).toMatchObject({
            ok: false,
            error: "fromBeforeCreated",
        });
        // Without imports, the project's creation day, as before.
        const own = parseScope({ range: "all" }, { createdAt: d("2026-03-01") }, NOW);
        expect(own.ok && own.scope.from).toEqual(d("2026-03-01"));
    });

    it("is sent to the dashboard with each project", async () => {
        const [summary] = await getProjectSummaries({ accountId }, NOW);
        expect(summary).toMatchObject({
            createdAt: d("2026-03-01").toISOString(),
            historyFrom: d("2022-05-01").toISOString(),
        });
    });
});
