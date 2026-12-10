import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { monthKey, monthStart } from "./usage.ts";

// Usage is about the account, so every member reads it. It counts events, by
// project and by month, the same on every copy: a plan and its limits are not
// the core's.

const app = buildApp({ sendMail: async () => "sent" });
const PASSWORD = "a-long-enough-password";
let accountId = "";
let cookie = "";

beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@account-usage.test" } } });
    await prisma.account.deleteMany({ where: { name: "vitest-account-usage" } });
    const account = await prisma.account.create({ data: { name: "vitest-account-usage" } });
    accountId = account.id;
    await prisma.user.create({
        data: {
            email: "reader@account-usage.test",
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId, role: "read" } },
        },
    });
    const login = await injectSignIn(app, {
        payload: { email: "reader@account-usage.test", password: PASSWORD },
    });
    cookie = login.headers["set-cookie"] as string;
});

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@account-usage.test" } } });
    await prisma.account.deleteMany({ where: { name: "vitest-account-usage" } });
    await app.close();
    await prisma.$disconnect();
});

describe("GET /api/accounts/:id/usage", () => {
    it("answers a Read member with this month's events, by project and by month, and nothing of a plan", async () => {
        // The suite runs as analyticstrend.com (EDITION=hosted): the answer is a self-hosted copy's.
        const response = await app.inject({
            method: "GET",
            url: `/api/accounts/${accountId}/usage`,
            headers: { cookie },
        });
        expect(response.statusCode).toBe(200);
        const now = new Date();
        expect(response.json()).toEqual({
            month: monthKey(monthStart(now)),
            events: 0,
            projects: [],
            months: Array.from({ length: 6 }, (_, index) => ({
                month: monthKey(monthStart(monthStart(now), index - 6)),
                events: 0,
            })),
        });
    });
});
