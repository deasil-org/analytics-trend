import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// Managing goals: Write and Admin change
// them, Read only reads, and nothing reaches another project's goals.

const DOMAIN = "@goal-routes.test";
const ACCOUNT = "vitest-goal-routes";
const apps: ReturnType<typeof buildApp>[] = [];

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function member(accountId: string, email: string, role: "read" | "write" | "admin") {
    await prisma.user.create({
        data: {
            email,
            passwordHash: await hashPassword("a-long-enough-password"),
            memberships: { create: { accountId, role } },
        },
    });
    // Every project the account has so far, for tests that are not about the list.
    await listEveryProject(accountId);
}

async function setUp() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const project = await prisma.project.create({
        data: { name: "Site", kind: "web", writeKey: "wk_goal_routes", accountId: account.id },
    });
    const extension = await prisma.project.create({
        data: {
            name: "Ext",
            kind: "extension",
            writeKey: "wk_goal_routes_x",
            accountId: account.id,
        },
    });
    await member(account.id, `writer${DOMAIN}`, "write");
    await member(account.id, `reader${DOMAIN}`, "read");
    // A spy for the 90-day count a new or changed goal starts: counting for real
    // here would load the database the rest of the suite shares, for nothing.
    const fill = vi.fn(async () => {});
    const app = buildApp({ fillGoal: fill });
    apps.push(app);
    const login = async (who: string) =>
        (
            await injectSignIn(app, {
                headers: { "content-type": "application/json" },
                payload: { email: `${who}${DOMAIN}`, password: "a-long-enough-password" },
            })
        ).headers["set-cookie"] as string;
    const writer = await login("writer");
    const reader = await login("reader");
    // A body only where there is one: Fastify refuses an empty JSON body.
    const call = (
        cookie: string,
        method: "GET" | "POST" | "PATCH" | "DELETE",
        url: string,
        payload?: object,
    ) =>
        payload === undefined
            ? app.inject({ method, url, headers: { cookie } })
            : app.inject({
                  method,
                  url,
                  headers: { cookie, "content-type": "application/json" },
                  payload,
              });
    return { account, project, extension, writer, reader, call, fill };
}

const SIGNUP = { name: "Signed up", kind: "event", eventName: "signup" };

describe("POST /api/projects/:id/goals", () => {
    it("creates a goal for Write, still to be counted, and refuses Read", async () => {
        const { project, writer, reader, call, fill } = await setUp();
        expect(
            (await call(reader, "POST", `/api/projects/${project.id}/goals`, SIGNUP)).statusCode,
        ).toBe(403);

        const created = await call(writer, "POST", `/api/projects/${project.id}/goals`, SIGNUP);
        expect(created.statusCode).toBe(201);
        expect(created.json()).toMatchObject({
            name: "Signed up",
            kind: "event",
            eventName: "signup",
            filling: true,
        });
        expect(fill).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ id: created.json().id, updatedAt: expect.any(Date) }),
        );
    });

    it("refuses what the rules refuse, a page goal on an extension, a duplicate name, and a 21st goal", async () => {
        const { project, extension, writer, call } = await setUp();
        const post = (body: object, id = project.id) =>
            call(writer, "POST", `/api/projects/${id}/goals`, body);

        expect((await post({ name: "Bad", kind: "event", eventName: "Bad Name" })).statusCode).toBe(
            400,
        );
        expect(
            (await post({ name: "Page", kind: "page", path: "/" }, extension.id)).statusCode,
        ).toBe(400);
        expect((await post(SIGNUP)).statusCode).toBe(201);
        expect((await post(SIGNUP)).json()).toEqual({
            error: "A goal named “Signed up” already exists.",
        });

        await prisma.goal.createMany({
            data: Array.from({ length: 19 }, (_, index) => ({
                projectId: project.id,
                name: `g${index}`,
                kind: "event",
                eventName: "x",
            })),
        });
        const twentyFirst = await post({ name: "One too many", kind: "event", eventName: "x" });
        expect(twentyFirst.statusCode).toBe(400);
        expect(twentyFirst.json().error).toMatch(/20 goals/);
    });
});

// An app's goal can be a screen; a website's cannot.
describe("a screen goal", () => {
    it("is made on an app, kept and listed by its screen, and refused on a website", async () => {
        const { project, writer, call } = await setUp();
        const app = await prisma.project.create({
            data: {
                name: "App",
                kind: "app",
                writeKey: "wk_goal_routes_app",
                accountId: project.accountId,
            },
        });
        await listEveryProject(project.accountId);
        const created = await call(writer, "POST", `/api/projects/${app.id}/goals`, {
            name: "Opened Settings",
            kind: "screen",
            screen: "Settings",
        });
        expect(created.statusCode).toBe(201);
        expect(created.json()).toMatchObject({
            name: "Opened Settings",
            kind: "screen",
            screen: "Settings",
            path: null,
        });
        const listed = await call(writer, "GET", `/api/projects/${app.id}/goals`);
        expect(listed.json().goals).toEqual([
            expect.objectContaining({ kind: "screen", screen: "Settings" }),
        ]);
        const refused = await call(writer, "POST", `/api/projects/${project.id}/goals`, {
            name: "Settings",
            kind: "screen",
            screen: "Settings",
        });
        expect(refused.json()).toEqual({ error: "Only an app has screens to make a goal of." });
    });
});

describe("GET /api/projects/:id/goals", () => {
    it("lists the goals by name, for Read too", async () => {
        const { project, reader, call } = await setUp();
        await prisma.goal.create({
            data: {
                projectId: project.id,
                name: "B",
                kind: "page",
                path: "/b",
                filledAt: new Date(),
            },
        });
        await prisma.goal.create({
            data: { projectId: project.id, name: "A", kind: "event", eventName: "a" },
        });

        const response = await call(reader, "GET", `/api/projects/${project.id}/goals`);
        expect(response.statusCode).toBe(200);
        expect(
            response
                .json()
                .goals.map((goal: { name: string; filling: boolean }) => [goal.name, goal.filling]),
        ).toEqual([
            ["A", true],
            ["B", false],
        ]);
    });
});

describe("PATCH and DELETE /api/projects/:id/goals/:goalId", () => {
    async function filledGoal(projectId: string) {
        const goal = await prisma.goal.create({
            data: {
                projectId,
                name: "Signed up",
                kind: "event",
                eventName: "signup",
                filledAt: new Date(),
            },
        });
        await prisma.dailyGoal.create({
            data: {
                goalId: goal.id,
                projectId,
                day: new Date("2026-09-01"),
                dimension: "total",
                value: "",
                completions: 3,
                conversions: 2,
            },
        });
        return goal;
    }

    it("renames without touching the totals", async () => {
        const { project, writer, call } = await setUp();
        const goal = await filledGoal(project.id);

        const response = await call(
            writer,
            "PATCH",
            `/api/projects/${project.id}/goals/${goal.id}`,
            { ...SIGNUP, name: "Joined" },
        );

        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject({ name: "Joined", filling: false });
        expect(await prisma.dailyGoal.count({ where: { goalId: goal.id } })).toBe(1);
    });

    it("restarts the history when the rule changes", async () => {
        const { project, writer, call, fill } = await setUp();
        const goal = await filledGoal(project.id);

        const response = await call(
            writer,
            "PATCH",
            `/api/projects/${project.id}/goals/${goal.id}`,
            { ...SIGNUP, eventName: "joined" },
        );

        expect(response.json()).toMatchObject({ eventName: "joined", filling: true });
        expect(await prisma.dailyGoal.count({ where: { goalId: goal.id, completions: 3 } })).toBe(
            0,
        );
        expect(fill).toHaveBeenCalledOnce();
    });

    it("answers 404 for a goal of another project, and 403 for Read", async () => {
        const { project, extension, writer, reader, call } = await setUp();
        const goal = await filledGoal(extension.id);
        expect(
            (await call(writer, "PATCH", `/api/projects/${project.id}/goals/${goal.id}`, SIGNUP))
                .statusCode,
        ).toBe(404);
        expect(
            (await call(writer, "DELETE", `/api/projects/${project.id}/goals/${goal.id}`))
                .statusCode,
        ).toBe(404);
        expect(
            (await call(reader, "DELETE", `/api/projects/${extension.id}/goals/${goal.id}`))
                .statusCode,
        ).toBe(403);
        expect(await prisma.goal.count({ where: { id: goal.id } })).toBe(1);
    });

    it("deletes a goal and its totals, unless a funnel uses it", async () => {
        const { project, writer, call } = await setUp();
        const used = await filledGoal(project.id);
        const other = await prisma.goal.create({
            data: { projectId: project.id, name: "Other", kind: "event", eventName: "other" },
        });
        await prisma.funnel.create({
            data: {
                projectId: project.id,
                name: "Join then buy",
                goalIds: [used.id, other.id],
                window: "1d",
            },
        });

        const refused = await call(
            writer,
            "DELETE",
            `/api/projects/${project.id}/goals/${used.id}`,
        );
        expect(refused.statusCode).toBe(409);
        expect(refused.json()).toEqual({
            error: "This goal is a step in the funnel “Join then buy”.",
        });

        await prisma.funnel.deleteMany({ where: { projectId: project.id } });
        expect(
            (await call(writer, "DELETE", `/api/projects/${project.id}/goals/${used.id}`))
                .statusCode,
        ).toBe(204);
        expect(await prisma.dailyGoal.count({ where: { goalId: used.id } })).toBe(0);
    });
});
