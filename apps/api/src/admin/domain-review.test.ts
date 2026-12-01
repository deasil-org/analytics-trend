import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { membershipsOf } from "../accounts/access.ts";
import { prisma } from "../db.ts";
import {
    approveDomain,
    countPending,
    listProtected,
    pendingRequests,
    protectDomain,
    rejectDomain,
    unprotectDomain,
} from "./domain-review.ts";

const NOW = new Date("2026-09-27T12:00:00.000Z");

async function clean() {
    await prisma.user.deleteMany({
        where: { email: { in: ["admin@review.test", "friend@elsewhere-review.test"] } },
    });
    await prisma.account.deleteMany({ where: { name: "vitest-review" } });
    await prisma.protectedDomain.deleteMany({
        where: { domain: { endsWith: "review-provider.example" } },
    });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

// An account with two members, one of them at the domain it asks for.
async function requested(domain = "review.test") {
    const account = await prisma.account.create({ data: { name: "vitest-review" } });
    const requester = await prisma.user.create({
        data: {
            email: "admin@review.test",
            passwordHash: "h",
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    await prisma.user.create({
        data: {
            email: "friend@elsewhere-review.test",
            passwordHash: "h",
            memberships: { create: { accountId: account.id, role: "read" } },
        },
    });
    await prisma.accountDomain.create({
        data: {
            accountId: account.id,
            domain,
            status: "pending",
            dnsToken: "t",
            requestedBy: requester.id,
            requestedAt: NOW,
        },
    });
    return account.id;
}

function claimOf(accountId: string, domain: string) {
    return prisma.accountDomain.findUniqueOrThrow({
        where: { accountId_domain: { accountId, domain } },
    });
}

describe("the queue", () => {
    it("lists pending requests with who asked and how many members are already at the domain", async () => {
        const accountId = await requested();

        const mine = (await pendingRequests()).find((request) => request.accountId === accountId);

        expect(mine).toEqual({
            accountId,
            accountName: "vitest-review",
            domain: "review.test",
            requestedByEmail: "admin@review.test",
            requestedAt: NOW.toISOString(),
            members: 2,
            membersAtDomain: 1,
        });
        expect(await countPending()).toBeGreaterThanOrEqual(1);
    });

    it("approves a request into a verified domain", async () => {
        const accountId = await requested();
        expect(await approveDomain(accountId, "review.test", NOW)).toEqual({ ok: true });
        expect(await claimOf(accountId, "review.test")).toMatchObject({
            status: "verified",
            method: "approval",
        });
    });

    it("rejects with a reason the admin will see, and requires one", async () => {
        const accountId = await requested();
        expect(await rejectDomain(accountId, "review.test", "  ", NOW)).toMatchObject({
            ok: false,
            status: 400,
        });
        expect(
            await rejectDomain(accountId, "review.test", "Nobody here uses that domain", NOW),
        ).toEqual({
            ok: true,
        });
        expect(await claimOf(accountId, "review.test")).toMatchObject({
            status: "rejected",
            rejectedReason: "Nobody here uses that domain",
        });
    });

    it("will not approve a protected domain or something not in the queue", async () => {
        const accountId = await requested("mail.gmail.com");
        expect(await approveDomain(accountId, "mail.gmail.com", NOW)).toMatchObject({
            ok: false,
            status: 409,
        });
        expect(await approveDomain(accountId, "nothing.example", NOW)).toMatchObject({
            ok: false,
            status: 404,
        });
    });
});

describe("the protected list", () => {
    it("adds, lists and removes a protected domain", async () => {
        expect(await protectDomain("Review-Provider.example", false, NOW)).toEqual({
            ok: true,
            domain: "review-provider.example",
            rejectedClaims: 0,
        });
        expect(await listProtected()).toContain("review-provider.example");
        expect(await unprotectDomain("review-provider.example")).toBe(true);
        expect(await listProtected()).not.toContain("review-provider.example");
    });

    it("shows existing claims first, and on confirmation rejects them, verified ones included", async () => {
        const accountId = await requested("team.review-provider.example");
        await prisma.accountDomain.update({
            where: { accountId_domain: { accountId, domain: "team.review-provider.example" } },
            data: { status: "verified", method: "dns" },
        });

        expect(await protectDomain("review-provider.example", false, NOW)).toMatchObject({
            ok: false,
            status: 409,
            claims: [
                {
                    accountName: "vitest-review",
                    domain: "team.review-provider.example",
                    status: "verified",
                },
            ],
        });

        expect(await protectDomain("review-provider.example", true, NOW)).toMatchObject({
            ok: true,
            rejectedClaims: 1,
        });
        expect(await claimOf(accountId, "team.review-provider.example")).toMatchObject({
            status: "rejected",
            rejectedReason: "protected provider",
            method: null,
        });

        const admin = await prisma.user.findUniqueOrThrow({
            where: { email: "admin@review.test" },
        });
        expect((await membershipsOf(admin.id))[0]?.isOrganization).toBe(false);
    });
});
