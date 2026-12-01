import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { generateWriteKey } from "../provision.ts";
import { clearDemoCache } from "./cache.ts";
import { fillDemo } from "./fill.ts";
import { createDemoGate } from "./gate.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// The public demo reads demo projects only, and shows exactly what a member
// would see.

const ACCOUNT = "vitest-demo-routes";
const EMAIL = "member@demo-routes.test";
const PASSWORD = "a-long-enough-password";
const apps: ReturnType<typeof buildApp>[] = [];

async function clean() {
    await prisma.user.deleteMany({ where: { email: EMAIL } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    clearDemoCache();
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

// One account a member belongs to, holding a demo project and a real one, so
// the same project can be read both ways.
async function setup() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const createdAt = new Date(Date.now() - 20 * 86_400_000);
    const demo = await prisma.project.create({
        data: {
            name: "Recipe Box",
            kind: "web",
            writeKey: generateWriteKey(),
            accountId: account.id,
            isDemo: true,
            createdAt,
        },
    });
    const real = await prisma.project.create({
        data: {
            name: "Real site",
            kind: "web",
            writeKey: generateWriteKey(),
            accountId: account.id,
            createdAt,
        },
    });
    await prisma.project.update({
        where: { id: demo.id },
        data: { demoFilledUntil: new Date(Date.now() - 6 * 3_600_000) },
    });
    await fillDemo({ projectIds: [demo.id] });
    await prisma.user.create({
        data: {
            email: EMAIL,
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId: account.id, role: "read" } },
        },
    });
    const app = buildApp();
    apps.push(app);
    const cookie = (await injectSignIn(app, { payload: { email: EMAIL, password: PASSWORD } }))
        .headers["set-cookie"] as string;
    const saved = await prisma.goal.create({
        data: {
            projectId: demo.id,
            name: "Saved a recipe",
            kind: "event",
            eventName: "recipe_saved",
            filledAt: new Date(),
        },
    });
    const opened = await prisma.goal.create({
        data: {
            projectId: demo.id,
            name: "Opened a recipe",
            kind: "page",
            path: "/recipes/*",
            filledAt: new Date(),
        },
    });
    const funnel = await prisma.funnel.create({
        data: {
            projectId: demo.id,
            name: "Recipe to save",
            goalIds: [opened.id, saved.id],
            window: "1d",
        },
    });
    const reports = [
        ...REPORTS,
        "goals",
        "goals/report?range=7",
        `breakdown?dimension=source&range=7&goal=${saved.id}`,
        `sources?range=7&goal=${saved.id}`,
        "funnels",
        `funnels/report?funnel=${funnel.id}&range=7`,
        "versions?range=7",
    ];
    return { app, cookie, demo, real, reports, goal: saved };
}

const REPORTS = [
    "overview?range=7",
    "breakdown?dimension=country&range=7",
    "breakdown?dimension=entry&range=7",
    "breakdown?dimension=referrer&range=7",
    "events?range=7",
    "retention",
    "sources?range=7",
    "activity?limit=10",
    "pages?range=7",
];

describe("the demo routes", () => {
    it("show a demo project exactly as the member routes do", async () => {
        const { app, cookie, demo, reports } = await setup();
        for (const report of reports) {
            const member = await app.inject({
                method: "GET",
                url: `/api/projects/${demo.id}/${report}`,
                headers: { cookie },
            });
            const visitor = await app.inject({
                method: "GET",
                url: `/api/demo/projects/${demo.id}/${report}`,
            });
            expect(visitor.statusCode, report).toBe(200);
            expect(visitor.json(), report).toEqual(member.json());
        }
    });

    it("answer 404 for any project not marked as a demo, on every route", async () => {
        const { app, real, reports } = await setup();
        for (const report of reports) {
            const response = await app.inject({
                method: "GET",
                url: `/api/demo/projects/${real.id}/${report}`,
            });
            expect(response.statusCode, report).toBe(404);
        }
        expect(
            (
                await app.inject({
                    method: "GET",
                    url: "/api/demo/projects/no-such-project/overview",
                })
            ).statusCode,
        ).toBe(404);
    });

    it("offer no way to change the demo's goals or funnels", async () => {
        const { app, demo, goal } = await setup();
        for (const [method, url] of [
            ["POST", `/api/demo/projects/${demo.id}/goals`],
            ["PATCH", `/api/demo/projects/${demo.id}/goals/${goal.id}`],
            ["DELETE", `/api/demo/projects/${demo.id}/goals/${goal.id}`],
            ["POST", `/api/demo/projects/${demo.id}/funnels`],
        ] as const) {
            expect(
                (await app.inject({ method, url, payload: {} })).statusCode,
                `${method} ${url}`,
            ).toBe(404);
        }
        expect(await prisma.goal.count({ where: { projectId: demo.id } })).toBe(2);
    });

    it("list only the demo projects", async () => {
        const { app, demo } = await setup();
        const { projects } = (
            await app.inject({ method: "GET", url: "/api/demo/projects" })
        ).json() as { projects: { id: string }[] };
        expect(projects.map((project) => project.id)).toContain(demo.id);
        expect(projects.every((project) => project.id !== undefined)).toBe(true);
        // The menu reads whether each has versions from here, as members' does.
        expect(
            projects.every(
                (project) =>
                    typeof (project as { hasVersions?: unknown }).hasVersions === "boolean",
            ),
        ).toBe(true);
        const real = await prisma.project.findMany({
            where: { id: { in: projects.map((project) => project.id) }, isDemo: false },
        });
        expect(real).toEqual([]);
    });

    it("serve a repeated request from the cache, without the database", async () => {
        const { app, demo } = await setup();
        await app.inject({ method: "GET", url: `/api/demo/projects/${demo.id}/overview?range=7` });
        const lookup = vi.spyOn(prisma.project, "findFirst");
        const again = await app.inject({
            method: "GET",
            url: `/api/demo/projects/${demo.id}/overview?range=7`,
        });
        expect(again.statusCode).toBe(200);
        expect(lookup).not.toHaveBeenCalled();
        lookup.mockRestore();
    });

    it("turn a request away at once while the demo is busy, and still answer from the cache", async () => {
        const { app, demo } = await setup();
        await app.inject({ method: "GET", url: `/api/demo/projects/${demo.id}/overview?range=7` });
        // A gate with no room: every request that needs the database is turned away.
        const busy = buildApp({ demoGate: createDemoGate({ running: 0, waiting: 0 }) });
        apps.push(busy);

        for (const url of [`/api/demo/projects/${demo.id}/pages?range=7`, "/api/demo/projects"]) {
            const response = await busy.inject({ method: "GET", url });
            expect(response.statusCode, url).toBe(503);
            expect(response.headers["retry-after"], url).toBe("30");
        }
        const cached = await busy.inject({
            method: "GET",
            url: `/api/demo/projects/${demo.id}/overview?range=7`,
        });
        expect(cached.statusCode).toBe(200);
    });

    // Every demo screen asks for this list first. On 2026-11-13 the gate began
    // to count how long the demo's queries run; a list held to that would close
    // the whole demo, cached screens too, for as long as a crawl had used it up.
    it("still list the demo's projects when everything the demo may use is used", async () => {
        const { demo } = await setup();
        const spent = buildApp({ demoGate: createDemoGate({ startsPerMinute: 0 }) });
        apps.push(spent);

        const report = await spent.inject({
            method: "GET",
            url: `/api/demo/projects/${demo.id}/pages?range=7`,
        });
        expect(report.statusCode).toBe(503);
        const list = await spent.inject({ method: "GET", url: "/api/demo/projects" });
        expect(list.statusCode).toBe(200);
        expect(
            (list.json() as { projects: { id: string }[] }).projects.map((project) => project.id),
        ).toContain(demo.id);
    });
});

describe("marking a project as a demo", () => {
    it("happens only in the setup command; every other mention is a read", () => {
        const root = path.join(import.meta.dirname, "..");
        const files: string[] = [];
        const walk = (dir: string) => {
            for (const name of readdirSync(dir)) {
                const full = path.join(dir, name);
                if (statSync(full).isDirectory()) walk(full);
                else if (name.endsWith(".ts") && !name.endsWith(".test.ts")) files.push(full);
            }
        };
        walk(root);
        const mentions = files
            .filter((file) => readFileSync(file, "utf8").includes("isDemo: true"))
            .map((file) => path.relative(root, file).replaceAll("\\", "/"))
            .sort();
        // setup.ts writes it; the others select or filter on it (admin/routes.ts
        // reads it, behind the operator check, to label the demo account; the
        // billing files filter demo accounts out of trials and the lifecycle). A new
        // file here means a new place that can show a project publicly: review it first.
        expect(mentions).toEqual([
            "admin/routes.ts",
            "billing/job.ts",
            "billing/open.ts",
            "billing/stopped.ts",
            "collect/routes.ts",
            "demo/fill.ts",
            "demo/routes.ts",
            "demo/setup.ts",
        ]);
    });
});
