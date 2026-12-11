import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

// GET /api/projects/:id/journeys: what it refuses, and the
// shape it answers with.

const app = buildApp();

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@journeys-route.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-journeys-route" } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

async function setUp() {
    const account = await prisma.account.create({ data: { name: "vitest-journeys-route-a" } });
    await prisma.user.create({
        data: {
            email: "a@journeys-route.test",
            passwordHash: await hashPassword("a-long-enough-password"),
            memberships: { create: { accountId: account.id, role: "read" } },
        },
    });
    const project = await prisma.project.create({
        data: { name: "Mine", kind: "web", writeKey: "wk_journeys_route_a", accountId: account.id },
    });
    const login = await injectSignIn(app, {
        headers: { "content-type": "application/json" },
        payload: { email: "a@journeys-route.test", password: "a-long-enough-password" },
    });
    const cookie = login.headers["set-cookie"] as string;
    const get = (query: string) =>
        app.inject({
            method: "GET",
            url: `/api/projects/${project.id}/journeys?${query}`,
            headers: { cookie },
        });
    await listEveryProject(account.id);
    return { project, get };
}

describe("GET /api/projects/:id/journeys", () => {
    it("answers five columns, with the scope and the first day counted", async () => {
        const { get } = await setUp();
        const response = await get("range=7");
        expect(response.statusCode).toBe(200);
        const body = response.json();
        expect(body.mode).toBe("entry");
        expect(body.columns).toHaveLength(5);
        expect(body.scope).toBeDefined();
        expect(body.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it("refuses an unknown mode, a mode without its step, and too many choices", async () => {
        const { get } = await setUp();
        expect((await get("mode=sideways")).statusCode).toBe(400);
        expect((await get("mode=after")).statusCode).toBe(400);
        expect((await get("mode=before&step=%20")).statusCode).toBe(400);
        expect(
            (await get(Array.from({ length: 9 }, () => "through=%2F").join("&"))).statusCode,
        ).toBe(400);
    });

    it("answers as many columns as asked", async () => {
        const { get } = await setUp();
        const body = (await get("range=7&depth=8&rows=3")).json();
        expect(body.columns).toHaveLength(8);
        expect(body.depth).toBe(8);
        expect(body.rows).toBe(3);
    });

    it("refuses a depth, rows or hidden steps out of range, and hiding the anchor", async () => {
        const { get } = await setUp();
        expect((await get("depth=2")).statusCode).toBe(400);
        expect((await get("depth=9")).statusCode).toBe(400);
        expect((await get("depth=five")).statusCode).toBe(400);
        expect((await get("rows=2")).statusCode).toBe(400);
        expect((await get("rows=11")).statusCode).toBe(400);
        expect(
            (await get(Array.from({ length: 21 }, (_, i) => `hide=s${i}`).join("&"))).statusCode,
        ).toBe(400);
        expect((await get("hide=")).statusCode).toBe(400);
        expect((await get(`hide=${"x".repeat(201)}`)).statusCode).toBe(400);
        expect((await get("mode=after&step=%2Fpricing&hide=%2Fpricing")).statusCode).toBe(400);
    });

    it("takes as many choices as the depth, and drops the rest", async () => {
        const { get } = await setUp();
        expect(
            (await get(`depth=8&${Array.from({ length: 8 }, () => "through=%2F").join("&")}`))
                .statusCode,
        ).toBe(200);
        expect(
            (await get(`depth=3&${Array.from({ length: 4 }, () => "through=%2F").join("&")}`))
                .statusCode,
        ).toBe(200);
    });

    it("answers no such goal for another project's goal", async () => {
        const { get } = await setUp();
        const other = await prisma.account.create({ data: { name: "vitest-journeys-route-b" } });
        const theirs = await prisma.project.create({
            data: {
                name: "Theirs",
                kind: "web",
                writeKey: "wk_journeys_route_b",
                accountId: other.id,
            },
        });
        const goal = await prisma.goal.create({
            data: { projectId: theirs.id, name: "Theirs", kind: "event", eventName: "x" },
        });
        expect((await get(`mode=before&goal=${goal.id}`)).statusCode).toBe(404);
    });
});
