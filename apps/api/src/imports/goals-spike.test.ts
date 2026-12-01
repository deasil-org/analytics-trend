import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseScope, type Scope } from "../analytics/scope.ts";
import { prisma } from "../db.ts";
import { goalColumns } from "../goals/conversions.ts";
import { getGoalsReport } from "../goals/report.ts";
import type { GoalRule } from "../goals/rule.ts";
import { spikeBaseline } from "../notifications/spike.ts";
import { writeRows } from "./store.ts";

// Goals and the spike alert over imported days: an
// event goal or a page goal counts the imported totals; a property goal and
// revenue cannot; the spike's usual day counts imported visitors.

const ACCOUNT = "vitest-import-goals";
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const NOW = d("2024-03-15");
let projectId = "";
let spikeProjectId = "";

function scope(from: string, to: string): Scope {
    const parsed = parseScope({ from, to }, { createdAt: d("2023-01-01") }, NOW);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.scope;
}
const goal = (rule: GoalRule) => ({ id: "none", rule });

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    projectId = (
        await prisma.project.create({
            data: { name: "Site", kind: "web", writeKey: "wk_import_goals", accountId: account.id },
        })
    ).id;
    const run = await prisma.historyImport.create({
        data: {
            projectId,
            source: "plausible",
            status: "done",
            firstDay: d("2024-01-01"),
            lastDay: d("2024-01-31"),
        },
    });
    await writeRows(
        run.id,
        projectId,
        [
            { day: d("2024-01-31"), dimension: "total", value: "", visitors: 40 },
            { day: d("2024-01-31"), dimension: "path", value: "/pricing", visitors: 6, views: 9 },
            { day: d("2024-01-31"), dimension: "path", value: "/blog/a", visitors: 4, views: 5 },
            { day: d("2024-01-31"), dimension: "path", value: "/blog/b", visitors: 2, views: 2 },
        ],
        [{ day: d("2024-01-31"), name: "signup", count: 7, visitors: 5 }],
    );

    spikeProjectId = (
        await prisma.project.create({
            data: {
                name: "Spiky",
                kind: "web",
                writeKey: "wk_import_spike",
                accountId: account.id,
            },
        })
    ).id;
    const history = await prisma.historyImport.create({
        data: {
            projectId: spikeProjectId,
            source: "ga4",
            status: "done",
            firstDay: d("2024-02-01"),
            lastDay: d("2024-03-09"),
        },
    });
    const totals = [];
    for (
        let day = d("2024-02-01");
        day <= d("2024-03-09");
        day = new Date(day.getTime() + 86_400_000)
    ) {
        totals.push({ day, dimension: "total" as const, value: "", visitors: 20 });
    }
    await writeRows(history.id, spikeProjectId, totals, []);
    await prisma.userDay.createMany({
        data: Array.from({ length: 120 }, (_, i) => ({
            projectId: spikeProjectId,
            anonymousId: `v${i}`,
            day: d("2024-03-10"),
        })),
    });
});

afterAll(async () => {
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.$disconnect();
});

describe("imported goals", () => {
    it("an event goal counts imported completions and conversions", async () => {
        const { byValue } = await goalColumns(
            projectId,
            goal({ kind: "event", eventName: "signup" }),
            scope("2024-01-01", "2024-02-29"),
            NOW,
            "total",
        );
        expect(byValue.get("")).toEqual({ completions: 7, conversions: 5, conversionRate: 5 / 40 });
    });

    it("a page goal counts imported views and visitors of its path", async () => {
        const exact = await goalColumns(
            projectId,
            goal({ kind: "page", path: "/pricing" }),
            scope("2024-01-01", "2024-02-29"),
            NOW,
            "total",
        );
        expect(exact.byValue.get("")).toMatchObject({ completions: 9, conversions: 6 });
        const prefix = await goalColumns(
            projectId,
            goal({ kind: "page", path: "/blog/*" }),
            scope("2024-01-01", "2024-02-29"),
            NOW,
            "total",
        );
        expect(prefix.byValue.get("")).toMatchObject({ completions: 7, conversions: 6 });
    });

    it("a property goal counts nothing imported", async () => {
        const rule: GoalRule = {
            kind: "event",
            eventName: "signup",
            propertyKey: "plan",
            propertyValue: "pro",
        };
        const { byValue } = await goalColumns(
            projectId,
            goal(rule),
            scope("2024-01-01", "2024-02-29"),
            NOW,
            "total",
        );
        expect(byValue.get("")).toMatchObject({ completions: 0, conversions: 0 });
    });

    it("revenue stays the project's own", async () => {
        const rule: GoalRule = {
            kind: "event",
            eventName: "signup",
            revenue: { key: "amount", currency: "USD" },
        };
        const { byValue } = await goalColumns(
            projectId,
            goal(rule),
            scope("2024-01-01", "2024-02-29"),
            NOW,
            "total",
        );
        expect(byValue.get("")).toEqual({
            completions: 7,
            conversions: 5,
            conversionRate: 5 / 40,
            revenue: null,
        });
    });

    it("the Goals report's series marks imported conversions", async () => {
        await prisma.goal.create({
            data: { projectId, name: "Signup", kind: "event", eventName: "signup", filledAt: NOW },
        });
        const report = await getGoalsReport(projectId, scope("2024-01-01", "2024-02-29"), NOW);
        expect(report.goals[0]).toMatchObject({ completions: 7, conversions: 5 });
        const point = report.series.lines[0]!.points.find((each) => each.label === "2024-01-31");
        expect(point).toEqual({ label: "2024-01-31", value: 5, imported: "plausible" });
    });
});

describe("the spike's usual day", () => {
    it("counts imported visitors over its four weeks", async () => {
        expect(await spikeBaseline(spikeProjectId, d("2024-03-10"))).toEqual({
            today: 120,
            earlier: 28 * 20,
            historyDays: 28,
        });
    });
});

describe("the Goals report's body", () => {
    it("names the imported days, and says when a filter hid them", async () => {
        const { PROJECT_REPORTS } = await import("../analytics/routes.ts");
        const report = PROJECT_REPORTS.find((each) => each.path === "goals/report")!;
        const project = {
            id: projectId,
            kind: "web",
            createdAt: d("2023-01-01"),
            visitsFrom: null,
        };
        expect(await report.build(project, { from: "2024-01-01", to: "2024-02-29" })).toMatchObject(
            {
                status: 200,
                body: {
                    imported: [{ source: "plausible", from: "2024-01-01", to: "2024-01-31" }],
                    importedHidden: false,
                },
            },
        );
        expect(
            await report.build(project, {
                from: "2024-01-01",
                to: "2024-02-29",
                filter: "country:CA",
            }),
        ).toMatchObject({
            status: 200,
            body: { imported: [], importedHidden: true },
        });
    });
});
