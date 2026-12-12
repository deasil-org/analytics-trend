import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import {
    atLeast,
    authorizeAccount,
    authorizeCurrent,
    authorizeProject,
    mayReceive,
    membershipsOf,
    pickCurrent,
    roleLabel,
    visibleProjects,
} from "./access.ts";

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@access.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-access" } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

// Two accounts; the user is a reader in the first and an admin in the second,
// and joined the first earlier.
async function seed() {
    const first = await prisma.account.create({ data: { name: "vitest-access-first" } });
    const second = await prisma.account.create({ data: { name: "vitest-access-second" } });
    const user = await prisma.user.create({
        data: { email: "someone@access.test", passwordHash: "hash" },
    });
    await prisma.membership.create({
        data: {
            userId: user.id,
            accountId: first.id,
            role: "read",
            createdAt: new Date("2026-01-01"),
        },
    });
    await prisma.membership.create({
        data: {
            userId: user.id,
            accountId: second.id,
            role: "admin",
            createdAt: new Date("2026-02-01"),
        },
    });
    const project = await prisma.project.create({
        data: { name: "p", kind: "web", writeKey: `wk_access_${first.id}`, accountId: first.id },
    });
    // A reader sees the projects on their list, and this one is on it.
    await prisma.membershipProject.create({
        data: { userId: user.id, accountId: first.id, projectId: project.id },
    });
    return { first, second, user, project };
}

describe("roles", () => {
    it("orders read below write below admin", () => {
        expect(atLeast("admin", "write")).toBe(true);
        expect(atLeast("write", "write")).toBe(true);
        expect(atLeast("read", "write")).toBe(false);
        expect(roleLabel("write")).toBe("Write");
    });
});

describe("membershipsOf and pickCurrent", () => {
    it("lists a login's accounts oldest first", async () => {
        const { user } = await seed();
        expect((await membershipsOf(user.id)).map((account) => account.name)).toEqual([
            "vitest-access-first",
            "vitest-access-second",
        ]);
    });

    it("uses the session's account while it is still one of theirs, else the oldest", async () => {
        const { user, second } = await seed();
        const accounts = await membershipsOf(user.id);

        expect(pickCurrent(accounts, second.id)?.name).toBe("vitest-access-second");
        expect(pickCurrent(accounts, "not-a-real-account")?.name).toBe("vitest-access-first");
        expect(pickCurrent(accounts, undefined)?.name).toBe("vitest-access-first");
        expect(pickCurrent([], undefined)).toBeNull();
    });
});

describe("authorizeProject", () => {
    it("admits a member at or above the minimum role", async () => {
        const { user, project } = await seed();
        const access = await authorizeProject(user.id, project.id, "read");
        expect(access).toMatchObject({
            ok: true,
            role: "read",
            project: { id: project.id, kind: "web" },
        });
    });

    it("names the member's role when it is too low", async () => {
        const { user, project } = await seed();
        expect(await authorizeProject(user.id, project.id, "write")).toEqual({
            ok: false,
            status: 403,
            error: "roleIsRead",
            params: { account: "vitest-access-first" },
        });
    });

    it("answers a non-member exactly as it answers a missing project", async () => {
        const { project } = await seed();
        const stranger = await prisma.user.create({
            data: { email: "stranger@access.test", passwordHash: "hash" },
        });

        const notYours = await authorizeProject(stranger.id, project.id, "read");
        const missing = await authorizeProject(stranger.id, "no-such-project", "read");
        expect(notYours).toEqual({ ok: false, status: 404, error: "noSuchProject" });
        expect(missing).toEqual(notYours);
    });
});

describe("authorizeAccount", () => {
    it("admits an admin and refuses a reader", async () => {
        const { user, first, second } = await seed();
        expect(await authorizeAccount(user.id, second.id, "admin")).toMatchObject({ ok: true });
        expect(await authorizeAccount(user.id, first.id, "admin")).toMatchObject({
            ok: false,
            status: 403,
        });
        expect(await authorizeAccount(user.id, "no-such-account", "read")).toMatchObject({
            ok: false,
            status: 404,
        });
    });
});

describe("authorizeCurrent", () => {
    it("checks the role in the current account", async () => {
        const { user, second } = await seed();
        expect(await authorizeCurrent(user.id, second.id, "admin")).toMatchObject({ ok: true });
        expect(await authorizeCurrent(user.id, undefined, "write")).toMatchObject({
            ok: false,
            status: 403,
        });
    });

    it("is a 409 for a login with no account at all", async () => {
        const loner = await prisma.user.create({
            data: { email: "loner@access.test", passwordHash: "hash" },
        });
        expect(await authorizeCurrent(loner.id, undefined, "read")).toEqual({
            ok: false,
            status: 409,
            error: "notInAnyAccount",
        });
    });
});

describe("isOrganization", () => {
    it("is true once an account has a verified domain, and not before", async () => {
        const { user, first, second } = await seed();
        await prisma.accountDomain.create({
            data: {
                accountId: first.id,
                domain: "first.example",
                status: "verified",
                method: "dns",
                dnsToken: "t",
            },
        });
        await prisma.accountDomain.create({
            data: {
                accountId: second.id,
                domain: "second.example",
                status: "pending",
                dnsToken: "t",
            },
        });

        const accounts = await membershipsOf(user.id);
        expect(accounts.map((account) => account.isOrganization)).toEqual([true, false]);
        expect(await authorizeAccount(user.id, first.id, "read")).toMatchObject({
            ok: true,
            account: { isOrganization: true },
        });
    });
});

// The reader's account gets a second project, not on their list.
async function withUnlisted() {
    const seeded = await seed();
    const unlisted = await prisma.project.create({
        data: {
            name: "q",
            kind: "web",
            writeKey: `wk_access_q_${seeded.first.id}`,
            accountId: seeded.first.id,
        },
    });
    return { ...seeded, unlisted };
}

describe("a member's projects", () => {
    it("authorizeProject answers a project off a member's list as a missing one", async () => {
        const { user, unlisted } = await withUnlisted();
        const missing = await authorizeProject(user.id, "no-such-project", "read");
        expect(await authorizeProject(user.id, unlisted.id, "read")).toEqual(missing);
        // Asking for a role they lack reveals nothing either.
        expect(await authorizeProject(user.id, unlisted.id, "write")).toEqual(missing);
    });

    it("authorizeProject admits an Admin to every project, with no list", async () => {
        const { user, second } = await seed();
        const theirs = await prisma.project.create({
            data: {
                name: "r",
                kind: "web",
                writeKey: `wk_access_r_${second.id}`,
                accountId: second.id,
            },
        });
        expect(await authorizeProject(user.id, theirs.id, "admin")).toMatchObject({ ok: true });
    });

    it("visibleProjects finds exactly a member's list, and an Admin's whole account", async () => {
        const { user, first, project } = await withUnlisted();
        const listed = await prisma.project.findMany({
            where: visibleProjects({ id: first.id, role: "read" }, user.id),
            select: { id: true },
        });
        expect(listed.map(({ id }) => id)).toEqual([project.id]);
        const all = await prisma.project.findMany({
            where: visibleProjects({ id: first.id, role: "admin" }, user.id),
        });
        expect(all).toHaveLength(2);
    });

    it("mayReceive holds for an Admin, and for a member on whose list the project is", () => {
        expect(mayReceive({ role: "admin", projects: [] }, "p1")).toBe(true);
        expect(mayReceive({ role: "write", projects: [{ projectId: "p1" }] }, "p1")).toBe(true);
        expect(mayReceive({ role: "read", projects: [{ projectId: "p2" }] }, "p1")).toBe(false);
    });
});
