import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import { setOperator } from "./promote.ts";

const ACCOUNT = "vitest-promote";
const EMAIL = "operator@promote.test";

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@promote.test" } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
}

beforeEach(async () => {
    await clean();
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    await prisma.user.create({
        data: {
            email: EMAIL,
            passwordHash: "hash",
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
});

afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

describe("setOperator", () => {
    it("promotes and demotes", async () => {
        expect(await setOperator(EMAIL, true)).toBe(true);
        expect((await prisma.user.findUnique({ where: { email: EMAIL } }))?.isOperator).toBe(true);

        expect(await setOperator(EMAIL, false)).toBe(true);
        expect((await prisma.user.findUnique({ where: { email: EMAIL } }))?.isOperator).toBe(false);
    });

    it("matches the address the way signup stored it", async () => {
        // Signup lowercases and trims before storing, so an operator typing the
        // address as they remember it must still find the account.
        expect(await setOperator("  OPERATOR@Promote.Test  ", true)).toBe(true);
        expect((await prisma.user.findUnique({ where: { email: EMAIL } }))?.isOperator).toBe(true);
    });

    it("reports a miss rather than silently doing nothing", async () => {
        // A typo that prints success and changes nothing is how someone concludes
        // the admin screens are broken.
        expect(await setOperator("nobody@promote.test", true)).toBe(false);
    });
});
