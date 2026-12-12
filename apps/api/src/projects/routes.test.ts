import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { listEveryProject } from "../test-utils/member-projects.ts";

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

async function makeAccount(name: string, email: string): Promise<string> {
    const account = await prisma.account.create({ data: { name } });
    await prisma.user.create({
        data: {
            email,
            passwordHash: await hashPassword("a-long-enough-password"),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    return account.id;
}

async function sessionFor(app: ReturnType<typeof buildApp>, email: string): Promise<string> {
    const response = await injectSignIn(app, {
        headers: { "content-type": "application/json" },
        payload: { email, password: "a-long-enough-password" },
    });
    return response.headers["set-cookie"] as string;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@projects.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-projects" } } });
}

beforeEach(clean);

afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

describe("projects API", () => {
    it("requires a session", async () => {
        const response = await buildTestApp().inject({ method: "GET", url: "/api/projects" });

        expect(response.statusCode).toBe(401);
    });

    it("creates a project with a write key", async () => {
        await makeAccount("vitest-projects-a", "a@projects.test");
        const app = buildTestApp();
        const cookie = await sessionFor(app, "a@projects.test");

        const response = await app.inject({
            method: "POST",
            url: "/api/projects",
            headers: { cookie, "content-type": "application/json" },
            payload: { name: "My Extension", kind: "extension" },
        });

        expect(response.statusCode).toBe(201);
        expect(response.json().writeKey).toMatch(/^wk_[0-9a-f]{32}$/);
    });

    it("rejects an unknown project kind", async () => {
        await makeAccount("vitest-projects-kind", "kind@projects.test");
        const app = buildTestApp();
        const cookie = await sessionFor(app, "kind@projects.test");

        const response = await app.inject({
            method: "POST",
            url: "/api/projects",
            headers: { cookie, "content-type": "application/json" },
            payload: { name: "Wrong", kind: "game" },
        });

        expect(response.statusCode).toBe(400);
        expect(response.json()).toEqual({ error: "Kind must be 'web', 'extension' or 'app'" });
    });

    it("creates an App project", async () => {
        await makeAccount("vitest-projects-app", "app@projects.test");
        const app = buildTestApp();
        const cookie = await sessionFor(app, "app@projects.test");

        const response = await app.inject({
            method: "POST",
            url: "/api/projects",
            headers: { cookie, "content-type": "application/json" },
            payload: { name: "Field Notes", kind: "app" },
        });

        expect(response.statusCode).toBe(201);
        expect(response.json()).toMatchObject({ name: "Field Notes", kind: "app" });
    });

    it("lists only the session account's projects", async () => {
        const mine = await makeAccount("vitest-projects-mine", "mine@projects.test");
        const theirs = await makeAccount("vitest-projects-theirs", "theirs@projects.test");
        await prisma.project.create({
            data: { name: "Mine", kind: "web", writeKey: "wk_mine_fixture", accountId: mine },
        });
        await prisma.project.create({
            data: { name: "Theirs", kind: "web", writeKey: "wk_theirs_fixture", accountId: theirs },
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "mine@projects.test");
        const response = await app.inject({
            method: "GET",
            url: "/api/projects",
            headers: { cookie },
        });

        // A write key is a credential. One customer seeing another's would be the
        // most serious defect this product could ship.
        expect(response.json().map((project: { name: string }) => project.name)).toEqual(["Mine"]);
    });

    it("refuses to rotate a key on someone else's project", async () => {
        await makeAccount("vitest-projects-owner", "owner@projects.test");
        const other = await makeAccount("vitest-projects-other", "other@projects.test");
        const victim = await prisma.project.create({
            data: { name: "Victim", kind: "web", writeKey: "wk_victim_fixture", accountId: other },
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "owner@projects.test");
        const response = await app.inject({
            method: "POST",
            url: `/api/projects/${victim.id}/rotate-key`,
            headers: { cookie },
        });

        // 404 rather than 403: "not yours" and "does not exist" must be the same
        // answer, or the response becomes a way to probe for other customers' ids.
        expect(response.statusCode).toBe(404);
        const unchanged = await prisma.project.findUnique({ where: { id: victim.id } });
        expect(unchanged?.writeKey).toBe("wk_victim_fixture");
    });

    it("rotates a key to a different value", async () => {
        const accountId = await makeAccount("vitest-projects-rotate", "rotate@projects.test");
        const project = await prisma.project.create({
            data: { name: "Rotate", kind: "web", writeKey: "wk_before_fixture", accountId },
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "rotate@projects.test");
        const response = await app.inject({
            method: "POST",
            url: `/api/projects/${project.id}/rotate-key`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        expect(response.json().writeKey).not.toBe("wk_before_fixture");
    });

    it("deletes a project and its events", async () => {
        const accountId = await makeAccount("vitest-projects-delete", "delete@projects.test");
        const project = await prisma.project.create({
            data: { name: "Doomed", kind: "web", writeKey: "wk_doomed_fixture", accountId },
        });
        await prisma.event.create({
            data: {
                projectId: project.id,
                name: "page_view",
                anonymousId: "anon",
                ts: new Date(),
                client: "web",
                clientVersion: "0.1.0",
            },
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "delete@projects.test");
        const response = await app.inject({
            method: "DELETE",
            url: `/api/projects/${project.id}`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(204);
        expect(await prisma.event.count({ where: { projectId: project.id } })).toBe(0);
    });

    it("refuses to delete someone else's project", async () => {
        await makeAccount("vitest-projects-nondeleter", "nondeleter@projects.test");
        const other = await makeAccount("vitest-projects-safe", "safe@projects.test");
        const safe = await prisma.project.create({
            data: { name: "Safe", kind: "web", writeKey: "wk_safe_fixture", accountId: other },
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "nondeleter@projects.test");
        const response = await app.inject({
            method: "DELETE",
            url: `/api/projects/${safe.id}`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(404);
        expect(await prisma.project.count({ where: { id: safe.id } })).toBe(1);
    });
});

async function addMember(accountId: string, email: string, role: "read" | "write" | "admin") {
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

function rename(app: ReturnType<typeof buildApp>, cookie: string, id: string, name: unknown) {
    return app.inject({
        method: "PATCH",
        url: `/api/projects/${id}`,
        headers: { cookie, "content-type": "application/json" },
        payload: { name },
    });
}

describe("renaming a project", () => {
    it("renames a project for a writer, trimming the name and changing nothing else", async () => {
        const accountId = await makeAccount("vitest-projects-rename", "owner-rename@projects.test");
        await addMember(accountId, "writer-rename@projects.test", "write");
        const project = await prisma.project.create({
            data: { name: "Old", kind: "web", writeKey: "wk_rename_fixture", accountId },
        });
        await listEveryProject(accountId);
        const app = buildTestApp();
        const response = await rename(
            app,
            await sessionFor(app, "writer-rename@projects.test"),
            project.id,
            "  New name  ",
        );
        expect(response.statusCode).toBe(200);
        expect(response.json().project).toMatchObject({
            id: project.id,
            name: "New name",
            kind: "web",
        });
        const after = await prisma.project.findUniqueOrThrow({ where: { id: project.id } });
        expect(after.name).toBe("New name");
        expect(after.writeKey).toBe("wk_rename_fixture");
    });

    it("takes a name of exactly 80 characters, and refuses an empty or longer one", async () => {
        const accountId = await makeAccount("vitest-projects-length", "length@projects.test");
        const project = await prisma.project.create({
            data: { name: "Old", kind: "web", writeKey: "wk_length_fixture", accountId },
        });
        const app = buildTestApp();
        const cookie = await sessionFor(app, "length@projects.test");
        expect((await rename(app, cookie, project.id, "x".repeat(80))).statusCode).toBe(200);
        expect((await rename(app, cookie, project.id, "x".repeat(81))).statusCode).toBe(400);
        expect((await rename(app, cookie, project.id, "   ")).statusCode).toBe(400);
        expect((await rename(app, cookie, project.id, 42)).statusCode).toBe(400);
        expect((await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).name).toBe(
            "x".repeat(80),
        );
    });

    it("refuses a reader", async () => {
        const accountId = await makeAccount("vitest-projects-reader", "owner-reader@projects.test");
        await addMember(accountId, "reader@projects.test", "read");
        const project = await prisma.project.create({
            data: { name: "Old", kind: "web", writeKey: "wk_reader_fixture", accountId },
        });
        await listEveryProject(accountId);
        const app = buildTestApp();
        const response = await rename(
            app,
            await sessionFor(app, "reader@projects.test"),
            project.id,
            "New",
        );
        expect(response.statusCode).toBe(403);
        expect((await prisma.project.findUniqueOrThrow({ where: { id: project.id } })).name).toBe(
            "Old",
        );
    });

    it("answers 404 for someone else's project", async () => {
        await makeAccount("vitest-projects-renamer", "renamer@projects.test");
        const other = await makeAccount("vitest-projects-victim", "victim@projects.test");
        const victim = await prisma.project.create({
            data: { name: "Theirs", kind: "web", writeKey: "wk_victim_rename", accountId: other },
        });
        const app = buildTestApp();
        const response = await rename(
            app,
            await sessionFor(app, "renamer@projects.test"),
            victim.id,
            "Mine now",
        );
        expect(response.statusCode).toBe(404);
        expect((await prisma.project.findUniqueOrThrow({ where: { id: victim.id } })).name).toBe(
            "Theirs",
        );
    });
});
