import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { monthStart } from "../plans/usage.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// The operator sets an account's plan by hand: to
// try the warnings before billing, and later to comp an account.

const app = buildApp({ sendMail: async () => "sent" });
const PASSWORD = "a-long-enough-password";

async function login(email: string): Promise<string> {
    const response = await injectSignIn(app, { payload: { email, password: PASSWORD } });
    return response.headers["set-cookie"] as string;
}

async function makeUser(accountName: string, email: string, isOperator: boolean): Promise<string> {
    const account = await prisma.account.create({ data: { name: accountName } });
    await prisma.user.create({
        data: {
            email,
            isOperator,
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    return account.id;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@operator-plans.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-operator-plans" } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await app.close();
    await prisma.$disconnect();
});

describe("POST /api/admin/accounts/:id/plan", () => {
    it("is a 404 to a customer, who cannot change even their own plan", async () => {
        const accountId = await makeUser(
            "vitest-operator-plans-customer",
            "customer@operator-plans.test",
            false,
        );
        const response = await app.inject({
            method: "POST",
            url: `/api/admin/accounts/${accountId}/plan`,
            headers: { cookie: await login("customer@operator-plans.test") },
            payload: { plan: "scale" },
        });
        expect(response.statusCode).toBe(404);
        expect((await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).plan).toBe(
            "trial",
        );
    });

    it("sets the plan, records who changed it, and lifts this month's pause", async () => {
        await makeUser("vitest-operator-plans-operator", "operator@operator-plans.test", true);
        const target = await prisma.account.create({
            data: {
                name: "vitest-operator-plans-target",
                plan: "starter",
                overLimitFor: monthStart(new Date()),
                pausedFor: monthStart(new Date()),
            },
        });
        const cookie = await login("operator@operator-plans.test");
        const response = await app.inject({
            method: "POST",
            url: `/api/admin/accounts/${target.id}/plan`,
            headers: { cookie },
            payload: { plan: "growth" },
        });
        expect(response.statusCode).toBe(200);
        expect(await prisma.account.findUniqueOrThrow({ where: { id: target.id } })).toMatchObject({
            plan: "growth",
            overLimitFor: null,
            pausedFor: null,
        });
        expect(
            await prisma.planChange.findMany({
                where: { accountId: target.id },
                select: { from: true, to: true, source: true, by: true },
            }),
        ).toEqual([
            {
                from: "starter",
                to: "growth",
                source: "operator",
                by: "operator@operator-plans.test",
            },
        ]);

        const list = (
            await app.inject({ method: "GET", url: "/api/admin/accounts", headers: { cookie } })
        ).json();
        const row = list.accounts.find((account: { id: string }) => account.id === target.id);
        expect(row).toMatchObject({
            plan: "growth",
            usage: 0,
            billingStatus: "none",
            trialEndsAt: null,
        });
        expect(row.planChanges[0]).toMatchObject({
            from: "starter",
            to: "growth",
            by: "operator@operator-plans.test",
        });
    });

    it("refuses a plan that does not exist, and a missing account", async () => {
        const operatorAccount = await makeUser(
            "vitest-operator-plans-operator",
            "operator@operator-plans.test",
            true,
        );
        const cookie = await login("operator@operator-plans.test");
        const bad = await app.inject({
            method: "POST",
            url: `/api/admin/accounts/${operatorAccount}/plan`,
            headers: { cookie },
            payload: { plan: "gold" },
        });
        expect(bad.statusCode).toBe(400);
        const missing = await app.inject({
            method: "POST",
            url: "/api/admin/accounts/nope/plan",
            headers: { cookie },
            payload: { plan: "pro" },
        });
        expect(missing.statusCode).toBe(404);
    });

    // The warnings belong to the plan they were about: under a new plan its own
    // 80%, 100% and pause must still be sent this month, while earlier months
    // keep their record for the usage history.
    it("starts this month's warnings over under the new plan, and keeps earlier months' record", async () => {
        await makeUser("vitest-operator-plans-operator", "operator@operator-plans.test", true);
        const target = await prisma.account.create({
            data: { name: "vitest-operator-plans-warned", plan: "starter" },
        });
        const thisMonth = monthStart(new Date());
        const lastMonth = monthStart(new Date(), -1);
        await prisma.usageNotice.createMany({
            data: [
                { accountId: target.id, month: thisMonth, level: "80" },
                { accountId: target.id, month: thisMonth, level: "100" },
                { accountId: target.id, month: lastMonth, level: "100" },
            ],
        });
        const cookie = await login("operator@operator-plans.test");
        await app.inject({
            method: "POST",
            url: `/api/admin/accounts/${target.id}/plan`,
            headers: { cookie },
            payload: { plan: "growth" },
        });
        const left = await prisma.usageNotice.findMany({
            where: { accountId: target.id },
            select: { month: true, level: true },
        });
        expect(left).toEqual([{ month: lastMonth, level: "100" }]);
    });
});
