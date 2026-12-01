import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";

const ACCOUNT = "vitest-accounts-model";

beforeEach(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@model.test" } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.inviteCode.deleteMany({ where: { code: { startsWith: "vitest-" } } });
});

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@model.test" } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.inviteCode.deleteMany({ where: { code: { startsWith: "vitest-" } } });
    await prisma.$disconnect();
});

describe("User and Membership", () => {
    it("defaults to not being an operator", async () => {
        const user = await prisma.user.create({
            data: { email: "someone@model.test", passwordHash: "hash" },
        });
        expect(user.isOperator).toBe(false);
    });

    it("rejects a duplicate email", async () => {
        await prisma.user.create({ data: { email: "taken@model.test", passwordHash: "hash" } });

        // Two people signing up with the same address must not both succeed — the
        // login lookup is by email, so a duplicate would make "which user is this?"
        // ambiguous at exactly the moment it matters.
        await expect(
            prisma.user.create({ data: { email: "taken@model.test", passwordHash: "other" } }),
        ).rejects.toThrow();
    });

    it("lets one login belong to several accounts", async () => {
        const first = await prisma.account.create({ data: { name: ACCOUNT } });
        const second = await prisma.account.create({ data: { name: ACCOUNT } });
        const user = await prisma.user.create({
            data: {
                email: "both@model.test",
                passwordHash: "hash",
                memberships: {
                    create: [
                        { accountId: first.id, role: "admin" },
                        { accountId: second.id, role: "read" },
                    ],
                },
            },
        });

        expect(await prisma.membership.count({ where: { userId: user.id } })).toBe(2);
    });

    it("removes memberships with their account and keeps the login", async () => {
        const account = await prisma.account.create({ data: { name: ACCOUNT } });
        const user = await prisma.user.create({
            data: {
                email: "stays@model.test",
                passwordHash: "hash",
                memberships: { create: { accountId: account.id, role: "admin" } },
            },
        });

        await prisma.account.delete({ where: { id: account.id } });

        expect(await prisma.membership.count({ where: { userId: user.id } })).toBe(0);
        expect(await prisma.user.findUnique({ where: { id: user.id } })).not.toBeNull();
    });
});

describe("InviteCode", () => {
    it("starts unredeemed", async () => {
        const invite = await prisma.inviteCode.create({ data: { code: "vitest-unused" } });

        expect(invite.usedBy).toBeNull();
        expect(invite.usedAt).toBeNull();
    });
});
