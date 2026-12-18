import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import {
    createInviteCodes,
    generateInviteCode,
    listInviteCodes,
    redeemInviteCode,
} from "./invites.ts";

const ACCOUNT = "vitest-invites";

// Every code this file creates, so both cleanup and assertions can scope to
// them. The InviteCode table is shared with signup.test.ts, which vitest runs
// in parallel: a blanket delete throws away the other file's fixtures, and an
// assertion on "the newest row" reads the other file's data. Codes are random,
// so there is no prefix to filter on — tracking them is the way.
const created: string[] = [];

async function mint(count: number): Promise<string[]> {
    const codes = await createInviteCodes(count);
    created.push(...codes);
    return codes;
}

// Every address makeUser is called with. Logins no longer go with their
// account, and example.com is too common a suffix to clean up by.
const EMAILS = ["first", "nobody", "racer-one", "racer-two", "redeemer", "second"].map(
    (name) => `${name}@example.com`,
);

async function makeUser(email: string): Promise<string> {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    const user = await prisma.user.create({
        data: {
            email,
            passwordHash: "hash",
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    return user.id;
}

beforeEach(async () => {
    await prisma.user.deleteMany({ where: { email: { in: EMAILS } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
});

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { in: EMAILS } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
    await prisma.inviteCode.deleteMany({ where: { code: { in: created } } });
    await prisma.$disconnect();
});

describe("generateInviteCode", () => {
    it("produces a readable, unambiguous code", () => {
        // Codes get typed by hand out of an email, so the alphabet excludes the
        // characters people confuse: no O or 0, no I, 1 or L.
        expect(generateInviteCode()).toMatch(
            /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/,
        );
    });

    it("does not repeat itself across many draws", () => {
        const codes = new Set(Array.from({ length: 500 }, () => generateInviteCode()));

        expect(codes.size).toBe(500);
    });
});

describe("createInviteCodes", () => {
    it("persists the requested number of unredeemed codes", async () => {
        const codes = await mint(3);

        expect(codes).toHaveLength(3);
        const listed = await listInviteCodes();
        const mine = listed.filter((row) => codes.includes(row.code));
        expect(mine).toHaveLength(3);
        expect(mine.every((row) => row.usedBy === null)).toBe(true);
    });

    it("refuses a nonsensical count rather than silently doing nothing", async () => {
        await expect(createInviteCodes(0)).rejects.toThrow(/positive integer/);
    });
});

describe("redeemInviteCode", () => {
    it("marks a code spent and records who spent it", async () => {
        const [code] = await mint(1);
        const userId = await makeUser("redeemer@example.com");

        expect(await redeemInviteCode(code!, userId)).toBe(true);

        // Look the code up by name rather than taking the newest row: another
        // test file writing to this table between the two statements would
        // otherwise make this read its data instead of ours.
        const row = await prisma.inviteCode.findUnique({ where: { code: code! } });
        expect(row?.usedBy).toBe(userId);
        expect(row?.usedAt).toBeInstanceOf(Date);
    });

    it("refuses a code that has already been spent", async () => {
        const [code] = await mint(1);
        const first = await makeUser("first@example.com");
        const second = await makeUser("second@example.com");

        expect(await redeemInviteCode(code!, first)).toBe(true);
        // The whole point of an invite is that it admits one person. A second
        // redemption succeeding would make the invite-code gate decorative.
        expect(await redeemInviteCode(code!, second)).toBe(false);
    });

    it("refuses a code that does not exist", async () => {
        const userId = await makeUser("nobody@example.com");

        expect(await redeemInviteCode("ZZZZ-ZZZZ", userId)).toBe(false);
    });

    it("admits only one of two simultaneous redemptions of the same code", async () => {
        const [code] = await mint(1);
        const first = await makeUser("racer-one@example.com");
        const second = await makeUser("racer-two@example.com");

        const results = await Promise.all([
            redeemInviteCode(code!, first),
            redeemInviteCode(code!, second),
        ]);

        // Two people pasting the same forwarded code at the same moment is the
        // realistic way this gets attacked, and a read-then-write would let both
        // through. The conditional update is what makes it safe.
        expect(results.filter(Boolean)).toHaveLength(1);
    });
});
