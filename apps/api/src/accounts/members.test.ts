import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { changeRole, listMembers, removeMember } from "./members.ts";

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@lock.test" } } });
    await prisma.account.deleteMany({ where: { name: "vitest-lock" } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

async function account(roles: ("admin" | "write" | "read")[]) {
    const created = await prisma.account.create({ data: { name: "vitest-lock" } });
    const ids: string[] = [];
    for (const [index, role] of roles.entries()) {
        const user = await prisma.user.create({
            data: {
                email: `m${index}@lock.test`,
                passwordHash: "hash",
                memberships: {
                    create: {
                        accountId: created.id,
                        role,
                        createdAt: new Date(Date.UTC(2026, 0, index + 1)),
                    },
                },
            },
        });
        ids.push(user.id);
    }
    return { accountId: created.id, ids };
}

async function admins(accountId: string) {
    return prisma.membership.count({ where: { accountId, role: "admin" } });
}

describe("changeRole", () => {
    it("changes a member's role", async () => {
        const { accountId, ids } = await account(["admin", "read"]);
        expect(await changeRole(accountId, ids[1]!, "write")).toEqual({ ok: true });
        expect((await listMembers(accountId))[1]).toMatchObject({ role: "write" });
    });

    it("refuses to demote the last admin", async () => {
        const { accountId, ids } = await account(["admin", "write"]);
        expect(await changeRole(accountId, ids[0]!, "write")).toEqual({
            ok: false,
            reason: "last-admin",
        });
        expect(await admins(accountId)).toBe(1);
    });

    it("lets an admin step down while another admin remains", async () => {
        const { accountId, ids } = await account(["admin", "admin"]);
        expect(await changeRole(accountId, ids[0]!, "read")).toEqual({ ok: true });
        expect(await admins(accountId)).toBe(1);
    });

    it("says so for someone who is not a member", async () => {
        const { accountId } = await account(["admin"]);
        expect(await changeRole(accountId, "nobody", "read")).toEqual({
            ok: false,
            reason: "not-member",
        });
    });

    it("leaves one admin when the only two demote each other at once", async () => {
        const { accountId, ids } = await account(["admin", "admin"]);

        const results = await Promise.all([
            changeRole(accountId, ids[0]!, "write"),
            changeRole(accountId, ids[1]!, "write"),
        ]);

        expect(results.filter((result) => result.ok)).toHaveLength(1);
        expect(await admins(accountId)).toBe(1);
    });
});

describe("removeMember", () => {
    it("removes a member", async () => {
        const { accountId, ids } = await account(["admin", "read"]);
        expect(await removeMember(accountId, ids[1]!)).toEqual({ ok: true });
        expect(await listMembers(accountId)).toHaveLength(1);
    });

    it("refuses to remove the last admin, including when they leave", async () => {
        const { accountId, ids } = await account(["admin", "read"]);
        expect(await removeMember(accountId, ids[0]!)).toEqual({ ok: false, reason: "last-admin" });
    });

    it("leaves one admin when the only two leave at once", async () => {
        const { accountId, ids } = await account(["admin", "admin"]);

        const results = await Promise.all([
            removeMember(accountId, ids[0]!),
            removeMember(accountId, ids[1]!),
        ]);

        expect(results.filter((result) => result.ok)).toHaveLength(1);
        expect(await admins(accountId)).toBe(1);
    });
});

describe("listMembers", () => {
    it("lists members oldest first with their email and role", async () => {
        const { accountId } = await account(["admin", "read"]);
        expect((await listMembers(accountId)).map(({ email, role }) => ({ email, role }))).toEqual([
            { email: "m0@lock.test", role: "admin" },
            { email: "m1@lock.test", role: "read" },
        ]);
    });
});
