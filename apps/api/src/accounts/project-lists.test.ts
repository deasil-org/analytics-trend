import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { hashPassword } from "./auth.ts";

// What a member's list of projects decides outside the reports: which
// projects they are shown, which account pages they reach, and what a
// project they create does to everyone's lists.

const DOMAIN = "@project-lists.test";
const ACCOUNT = "vitest-project-lists";
const PASSWORD = "a-long-enough-password";
const app = buildApp();

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

async function project(accountId: string, name: string) {
    return prisma.project.create({
        data: { name, kind: "web", writeKey: `wk_lists_${name}_${accountId}`, accountId },
    });
}

async function member(accountId: string, who: string, role: string, listed: string[] = []) {
    const user = await prisma.user.create({
        data: {
            email: `${who}${DOMAIN}`,
            passwordHash: await hashPassword(PASSWORD),
            memberships: {
                create: {
                    accountId,
                    role,
                    projects: { create: listed.map((projectId) => ({ projectId })) },
                },
            },
        },
    });
    const login = await injectSignIn(app, {
        payload: { email: `${who}${DOMAIN}`, password: PASSWORD },
    });
    return { id: user.id, cookie: login.headers["set-cookie"] as string };
}

// An account with projects A and B; the reader and the writer have A only.
async function seed() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const a = await project(account.id, "A");
    const b = await project(account.id, "B");
    const admin = await member(account.id, "admin", "admin");
    const reader = await member(account.id, "reader", "read", [a.id]);
    const writer = await member(account.id, "writer", "write", [a.id]);
    return { account, a, b, admin, reader, writer };
}

const get = (cookie: string, url: string) =>
    app.inject({ method: "GET", url, headers: { cookie } });
const names = (body: { name: string }[]) => body.map(({ name }) => name).sort();

describe("the project lists", () => {
    it("show a member the projects on their list, and an Admin every project", async () => {
        const { reader, admin } = await seed();
        expect(names((await get(reader.cookie, "/api/projects")).json())).toEqual(["A"]);
        expect(names((await get(admin.cookie, "/api/projects")).json())).toEqual(["A", "B"]);
        const summary = await get(reader.cookie, "/api/projects/summary");
        expect(names(summary.json().projects)).toEqual(["A"]);
    });
});

describe("the account pages", () => {
    it("Members and Usage are for Admins only", async () => {
        const { account, reader, writer, admin } = await seed();
        for (const path of ["members", "usage"]) {
            const url = `/api/accounts/${account.id}/${path}`;
            expect((await get(reader.cookie, url)).statusCode, path).toBe(403);
            expect((await get(writer.cookie, url)).statusCode, path).toBe(403);
            expect((await get(admin.cookie, url)).statusCode, path).toBe(200);
        }
    });
});

describe("a link to a project", () => {
    it("is a 404 for a project off the member's list, and leaves their account as it was", async () => {
        const { b } = await seed();
        // The reader's current account is another one of theirs.
        const home = await prisma.account.create({ data: { name: `${ACCOUNT}-home` } });
        await project(home.id, "Home");
        const reader = await prisma.user.findUniqueOrThrow({ where: { email: `reader${DOMAIN}` } });
        await prisma.membership.create({
            data: { userId: reader.id, accountId: home.id, role: "admin" },
        });
        const cookie = (
            await injectSignIn(app, { payload: { email: `reader${DOMAIN}`, password: PASSWORD } })
        ).headers["set-cookie"] as string;
        const switched = await app.inject({
            method: "POST",
            url: "/api/session/account",
            headers: { cookie },
            payload: { accountId: home.id },
        });
        const homeCookie = (switched.headers["set-cookie"] as string | undefined) ?? cookie;

        const refused = await app.inject({
            method: "POST",
            url: "/api/session/account",
            headers: { cookie: homeCookie },
            payload: { projectId: b.id },
        });
        expect(refused.statusCode).toBe(404);
        expect(refused.headers["set-cookie"]).toBeUndefined();
        expect(names((await get(homeCookie, "/api/projects")).json())).toEqual(["Home"]);
    });
});

describe("a new project", () => {
    it("joins the list of the Write member who made it, and nobody else's", async () => {
        const { reader, writer } = await seed();
        const made = await app.inject({
            method: "POST",
            url: "/api/projects",
            headers: { cookie: writer.cookie },
            payload: { name: "C", kind: "web" },
        });
        expect(made.statusCode).toBe(201);
        expect(names((await get(writer.cookie, "/api/projects")).json())).toEqual(["A", "C"]);
        expect(names((await get(reader.cookie, "/api/projects")).json())).toEqual(["A"]);
    });

    it("made by an Admin joins no list, and the Admin sees it", async () => {
        const { admin, reader, writer } = await seed();
        await app.inject({
            method: "POST",
            url: "/api/projects",
            headers: { cookie: admin.cookie },
            payload: { name: "D", kind: "web" },
        });
        expect(names((await get(admin.cookie, "/api/projects")).json())).toEqual(["A", "B", "D"]);
        expect(names((await get(reader.cookie, "/api/projects")).json())).toEqual(["A"]);
        expect(names((await get(writer.cookie, "/api/projects")).json())).toEqual(["A"]);
    });
});
