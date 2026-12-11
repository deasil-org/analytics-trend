import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// Managing funnels: Write and Admin change
// them, Read reads them and their counts, and a funnel holds only this
// project's goals.

const DOMAIN = "@funnel-routes.test";
const ACCOUNT = "vitest-funnel-routes";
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

async function setUp() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const other = await prisma.account.create({ data: { name: `${ACCOUNT}-other` } });
    const project = await prisma.project.create({
        data: { name: "Site", kind: "web", writeKey: "wk_funnel_routes", accountId: account.id },
    });
    const elsewhere = await prisma.project.create({
        data: { name: "Theirs", kind: "web", writeKey: "wk_funnel_routes_x", accountId: other.id },
    });
    const goal = (projectId: string, name: string) =>
        prisma.goal.create({
            data: { projectId, name, kind: "event", eventName: name.toLowerCase() },
        });
    const [a, b, c] = await Promise.all([
        goal(project.id, "A"),
        goal(project.id, "B"),
        goal(project.id, "C"),
    ]);
    const theirs = await goal(elsewhere.id, "Theirs");
    for (const [who, role] of [
        ["writer", "write"],
        ["reader", "read"],
    ] as const) {
        await prisma.user.create({
            data: {
                email: `${who}${DOMAIN}`,
                passwordHash: await hashPassword("a-long-enough-password"),
                memberships: { create: { accountId: account.id, role } },
            },
        });
    }
    await listEveryProject(account.id);
    const app = buildApp();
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
    return { project, goals: { a, b, c, theirs }, writer, reader, call };
}

describe("funnel routes", () => {
    // From two to eight goals.
    it("takes up to eight steps, and refuses a ninth", async () => {
        const { project, writer, call } = await setUp();
        const nine = await Promise.all(
            Array.from({ length: 9 }, (_, index) =>
                prisma.goal.create({
                    data: {
                        projectId: project.id,
                        name: `Step ${index + 1}`,
                        kind: "event",
                        eventName: `step_${index + 1}`,
                    },
                }),
            ),
        );
        const post = (goalIds: string[], name: string) =>
            call(writer, "POST", `/api/projects/${project.id}/funnels`, {
                name,
                goalIds,
                window: "7d",
            });

        const eight = await post(
            nine.slice(0, 8).map((goal) => goal.id),
            "Eight",
        );
        expect(eight.statusCode).toBe(201);
        expect(eight.json().goalIds).toHaveLength(8);

        const refused = await post(
            nine.map((goal) => goal.id),
            "Nine",
        );
        expect(refused.statusCode).toBe(400);
        expect(refused.json()).toEqual({ error: "A funnel has 2 to 8 steps." });
    });

    it("creates, lists, changes and deletes a funnel for Write, and only reads for Read", async () => {
        const { project, goals, writer, reader, call } = await setUp();
        const base = `/api/projects/${project.id}/funnels`;
        const body = { name: "A to B", goalIds: [goals.a.id, goals.b.id], window: "1d" };

        expect((await call(reader, "POST", base, body)).statusCode).toBe(403);
        const created = await call(writer, "POST", base, body);
        expect(created.statusCode).toBe(201);
        const id = created.json().id as string;
        expect(created.json()).toEqual({
            id,
            name: "A to B",
            goalIds: [goals.a.id, goals.b.id],
            window: "1d",
        });

        expect((await call(reader, "GET", base)).json()).toEqual({ funnels: [created.json()] });

        const changed = await call(writer, "PATCH", `${base}/${id}`, {
            ...body,
            goalIds: [goals.a.id, goals.b.id, goals.c.id],
            window: "7d",
        });
        expect(changed.json()).toMatchObject({
            goalIds: [goals.a.id, goals.b.id, goals.c.id],
            window: "7d",
        });

        expect((await call(reader, "DELETE", `${base}/${id}`)).statusCode).toBe(403);
        expect((await call(writer, "DELETE", `${base}/${id}`)).statusCode).toBe(204);
        expect((await call(reader, "GET", base)).json()).toEqual({ funnels: [] });
    });

    it("refuses a funnel that is not allowed", async () => {
        const { project, goals, writer, call } = await setUp();
        const post = (body: object) =>
            call(writer, "POST", `/api/projects/${project.id}/funnels`, body);
        const ok = { name: "A to B", goalIds: [goals.a.id, goals.b.id], window: "1d" };

        for (const [why, body] of [
            ["one step", { ...ok, goalIds: [goals.a.id] }],
            ["the same goal twice", { ...ok, goalIds: [goals.a.id, goals.a.id] }],
            ["another project's goal", { ...ok, goalIds: [goals.a.id, goals.theirs.id] }],
            ["an unknown window", { ...ok, window: "30d" }],
            ["an empty name", { ...ok, name: " " }],
        ] as const) {
            expect((await post(body)).statusCode, why).toBe(400);
        }

        expect((await post(ok)).statusCode).toBe(201);
        expect((await post(ok)).statusCode).toBe(400);
        await prisma.funnel.createMany({
            data: Array.from({ length: 9 }, (_, index) => ({
                projectId: project.id,
                name: `f${index}`,
                goalIds: [goals.a.id, goals.b.id],
                window: "1h",
            })),
        });
        expect((await post({ ...ok, name: "Eleventh" })).statusCode).toBe(400);
    });

    it("counts a funnel for Read, and answers 404 for a funnel not in the project", async () => {
        const { project, goals, reader, call } = await setUp();
        const funnel = await prisma.funnel.create({
            data: {
                projectId: project.id,
                name: "A to B",
                goalIds: [goals.a.id, goals.b.id],
                window: "1d",
            },
        });

        const report = await call(
            reader,
            "GET",
            `/api/projects/${project.id}/funnels/report?funnel=${funnel.id}&range=7`,
        );
        expect(report.statusCode).toBe(200);
        expect(report.json()).toMatchObject({
            steps: [
                { goalId: goals.a.id, name: "A", visitors: 0, withheld: false },
                { goalId: goals.b.id, name: "B", visitors: 0, withheld: false },
            ],
            window: "1d",
        });
        expect(
            (
                await call(
                    reader,
                    "GET",
                    `/api/projects/${project.id}/funnels/report?funnel=nope&range=7`,
                )
            ).statusCode,
        ).toBe(404);
    });
});
