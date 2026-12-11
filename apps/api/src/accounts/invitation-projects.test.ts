import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { hashPassword } from "./auth.ts";
import {
    acceptInvitation,
    createInvitation,
    readInvitation,
    renewInvitation,
    signUpWithInvitation,
} from "./invitations.ts";

// An invitation gives what it was made for, and nothing else: the same role
// and the same projects, through renewal and acceptance, or nothing at all
// once its projects are gone. Admins choose a member's projects later.

const DOMAIN = "@invitation-projects.test";
const ACCOUNT = "vitest-invitation-projects";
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
        data: { name, kind: "web", writeKey: `wk_invp_${name}_${accountId}`, accountId },
    });
}

async function seed() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const a = await project(account.id, "A");
    const b = await project(account.id, "B");
    const admin = await prisma.user.create({
        data: {
            email: `admin${DOMAIN}`,
            passwordHash: await hashPassword(PASSWORD),
            emailConfirmedAt: new Date(),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    const invite = async (email: string, role: "read" | "write", projects: string[]) => {
        const made = await createInvitation({
            accountId: account.id,
            email: `${email}${DOMAIN}`,
            role,
            projects,
            invitedBy: { id: admin.id, email: admin.email },
        });
        if (!made.ok) throw new Error(made.reason);
        return made;
    };
    return { account, a, b, admin, invite };
}

async function listOf(accountId: string, email: string): Promise<string[]> {
    const rows = await prisma.membershipProject.findMany({
        where: { accountId, membership: { user: { email: `${email}${DOMAIN}` } } },
        select: { project: { select: { name: true } } },
    });
    return rows.map(({ project }) => project.name).sort();
}

async function login(email: string) {
    return prisma.user.create({
        data: { email: `${email}${DOMAIN}`, passwordHash: await hashPassword(PASSWORD) },
    });
}

describe("accepting an invitation", () => {
    it("gives an existing login the invitation's projects, and no others", async () => {
        const { account, a, invite } = await seed();
        const { token } = await invite("sam", "read", [a.id]);
        const sam = await login("sam");
        expect(await acceptInvitation(token, sam.id)).toEqual({ ok: true, accountId: account.id });
        expect(await listOf(account.id, "sam")).toEqual(["A"]);
    });

    it("gives a new login the invitation's projects", async () => {
        const { account, a, invite } = await seed();
        const { token } = await invite("new", "write", [a.id]);
        expect(await signUpWithInvitation(token, PASSWORD)).toMatchObject({ ok: true });
        expect(await listOf(account.id, "new")).toEqual(["A"]);
    });

    it("adds no project created after the invitation", async () => {
        const { account, a, invite } = await seed();
        const { token } = await invite("sam", "read", [a.id]);
        await project(account.id, "C");
        const sam = await login("sam");
        await acceptInvitation(token, sam.id);
        expect(await listOf(account.id, "sam")).toEqual(["A"]);
    });

    it("leaves a member's own role and projects as they were", async () => {
        const { account, a, b, invite } = await seed();
        // Two invitations to the same address, both made before either is used:
        // a member cannot be invited again.
        const first = await invite("sam", "read", [a.id]);
        await prisma.invitation.updateMany({
            where: { id: first.invitation.id },
            data: { email: `sam-first${DOMAIN}` },
        });
        const second = await invite("sam", "write", [b.id]);
        await prisma.invitation.updateMany({
            where: { id: first.invitation.id },
            data: { email: `sam${DOMAIN}` },
        });
        const sam = await login("sam");
        await acceptInvitation(first.token, sam.id);
        expect(await acceptInvitation(second.token, sam.id)).toMatchObject({ ok: true });
        const membership = await prisma.membership.findUniqueOrThrow({
            where: { userId_accountId: { userId: sam.id, accountId: account.id } },
        });
        expect(membership.role).toBe("read");
        expect(await listOf(account.id, "sam")).toEqual(["A"]);
    });
});

describe("an invitation whose projects are gone", () => {
    it("says so, cannot be accepted, and stays open", async () => {
        const { a, invite } = await seed();
        const { token, invitation } = await invite("sam", "read", [a.id]);
        await prisma.project.delete({ where: { id: a.id } });

        expect(await readInvitation(token)).toMatchObject({ open: true, projectGone: true });
        // As a new login, then as an existing one.
        expect(await signUpWithInvitation(token, PASSWORD)).toEqual({
            ok: false,
            reason: "project-gone",
        });
        const sam = await login("sam");
        expect(await acceptInvitation(token, sam.id)).toEqual({
            ok: false,
            reason: "project-gone",
        });
        const row = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
        expect(row.acceptedAt).toBeNull();
    });

    it("gives the projects still there when only some are gone", async () => {
        const { account, a, b, invite } = await seed();
        const { token } = await invite("sam", "read", [a.id, b.id]);
        await prisma.project.delete({ where: { id: a.id } });
        expect(await readInvitation(token)).toMatchObject({ projectGone: false });
        const sam = await login("sam");
        await acceptInvitation(token, sam.id);
        expect(await listOf(account.id, "sam")).toEqual(["B"]);
    });

    it("is refused over HTTP with words that say why", async () => {
        const { a, invite } = await seed();
        const { token } = await invite("sam", "read", [a.id]);
        await prisma.project.delete({ where: { id: a.id } });
        await login("sam");
        const cookie = (
            await injectSignIn(app, { payload: { email: `sam${DOMAIN}`, password: PASSWORD } })
        ).headers["set-cookie"] as string;
        const accepted = await app.inject({
            method: "POST",
            url: `/api/invitations/${token}/accept`,
            headers: { cookie },
        });
        expect(accepted.statusCode).toBe(409);
        expect(accepted.json().error).toBe(
            "The project this invitation was for is no longer available.",
        );
    });
});

describe("renewing an invitation", () => {
    it("keeps its role and its projects", async () => {
        const { account, a, invite } = await seed();
        const { invitation } = await invite("sam", "write", [a.id]);
        const renewed = await renewInvitation(account.id, invitation.id);
        if (!renewed.ok) throw new Error(renewed.reason);
        const row = await prisma.invitation.findUniqueOrThrow({
            where: { id: renewed.invitation.id },
            select: { role: true, projects: { select: { projectId: true } } },
        });
        expect(row).toEqual({ role: "write", projects: [{ projectId: a.id }] });
    });
});

describe("the invitation and member routes", () => {
    async function admin() {
        const seeded = await seed();
        const cookie = (
            await injectSignIn(app, { payload: { email: `admin${DOMAIN}`, password: PASSWORD } })
        ).headers["set-cookie"] as string;
        const send = (method: "POST" | "PATCH", url: string, payload: unknown) =>
            app.inject({ method, url, headers: { cookie }, payload: payload as object });
        return { ...seeded, cookie, send };
    }

    it("refuse an invitation without a project of this account, or an Admin's with one", async () => {
        const { account, a, send } = await admin();
        const elsewhere = await prisma.account.create({ data: { name: `${ACCOUNT}-other` } });
        const theirs = await project(elsewhere.id, "Theirs");
        const url = `/api/accounts/${account.id}/invitations`;
        const base = { email: `sam${DOMAIN}`, role: "read" };
        for (const projects of [undefined, [], "some", [theirs.id]]) {
            const refused = await send("POST", url, { ...base, projects });
            expect(refused.statusCode, JSON.stringify(projects)).toBe(400);
            expect(refused.json().error).toBe("Choose at least one project in this account.");
        }
        const adminWithList = await send("POST", url, { ...base, role: "admin", projects: [a.id] });
        expect(adminWithList.statusCode).toBe(400);
        expect(adminWithList.json().error).toBe("An Admin always sees every project.");
        expect((await send("POST", url, { ...base, projects: [a.id] })).statusCode).toBe(201);
    });

    it("change a member's projects, and their role's effect on them", async () => {
        const { account, a, b, invite, send } = await admin();
        const sam = await login("sam");
        await acceptInvitation((await invite("sam", "read", [a.id])).token, sam.id);
        const url = `/api/accounts/${account.id}/members/${sam.id}`;

        const replaced = await send("PATCH", url, { projects: [b.id] });
        expect(replaced.statusCode).toBe(200);
        expect(replaced.json()).toMatchObject({ projects: [b.id] });
        expect(await listOf(account.id, "sam")).toEqual(["B"]);
        expect((await send("PATCH", url, { projects: [] })).statusCode).toBe(400);

        // An Admin has no list, and keeps none.
        await send("PATCH", url, { role: "admin" });
        expect(await listOf(account.id, "sam")).toEqual([]);
        const adminList = await send("PATCH", url, { projects: [a.id] });
        expect(adminList.statusCode).toBe(400);
        expect(adminList.json().error).toBe("An Admin always sees every project.");

        // Made Read again, they keep what they saw: every project there is now.
        await send("PATCH", url, { role: "read" });
        expect(await listOf(account.id, "sam")).toEqual(["A", "B"]);

        // Or the Admin narrows it in the same request.
        await send("PATCH", url, { role: "admin" });
        await send("PATCH", url, { role: "write", projects: [a.id] });
        expect(await listOf(account.id, "sam")).toEqual(["A"]);
    });

    it("list each member's and invitation's projects for an Admin", async () => {
        const { account, a, invite, cookie } = await admin();
        const sam = await login("sam");
        await acceptInvitation((await invite("sam", "read", [a.id])).token, sam.id);
        await invite("pat", "write", [a.id]);
        const listed = (
            await app.inject({
                method: "GET",
                url: `/api/accounts/${account.id}/members`,
                headers: { cookie },
            })
        ).json();
        const projectsOf = (rows: { email: string; projects: unknown }[], email: string) =>
            rows.find((row) => row.email === `${email}${DOMAIN}`)?.projects;
        expect(projectsOf(listed.members, "admin")).toBe("all");
        expect(projectsOf(listed.members, "sam")).toEqual([{ id: a.id, name: "A" }]);
        expect(projectsOf(listed.invitations, "pat")).toEqual([{ id: a.id, name: "A" }]);
    });
});
