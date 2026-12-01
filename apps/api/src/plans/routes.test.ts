import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { monthStart } from "./usage.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// Usage is about the account, so every member reads it; /api/me carries the state the banner needs (§4).

const app = buildApp({ sendMail: async () => "sent" });
const PASSWORD = "a-long-enough-password";
let accountId = "";
let cookie = "";

beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@usage-routes.test" } } });
    await prisma.account.deleteMany({ where: { name: "vitest-usage-routes" } });
    const account = await prisma.account.create({ data: { name: "vitest-usage-routes" } });
    accountId = account.id;
    await prisma.user.create({
        data: {
            email: "reader@usage-routes.test",
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId, role: "read" } },
        },
    });
    const login = await injectSignIn(app, {
        payload: { email: "reader@usage-routes.test", password: PASSWORD },
    });
    cookie = login.headers["set-cookie"] as string;
});

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@usage-routes.test" } } });
    await prisma.account.deleteMany({ where: { name: "vitest-usage-routes" } });
    await app.close();
    await prisma.$disconnect();
});

describe("GET /api/accounts/:id/usage", () => {
    it("answers a Read member with the plan and this month's events", async () => {
        const response = await app.inject({
            method: "GET",
            url: `/api/accounts/${accountId}/usage`,
            headers: { cookie },
        });
        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject({
            plan: "trial",
            events: 0,
            limit: null,
            pauseAt: 6_000_000,
            state: "ok",
            projects: [],
        });
    });
});

describe("/api/me", () => {
    it("carries the current account's plan and state", async () => {
        await prisma.account.update({
            where: { id: accountId },
            data: { plan: "starter", overLimitFor: monthStart(new Date()) },
        });
        const me = (
            await app.inject({ method: "GET", url: "/api/me", headers: { cookie } })
        ).json();
        expect(me.usage).toEqual({ plan: "starter", state: "over" });
    });
});

describe("GET /api/plans", () => {
    it("publishes the plans and prices to anyone, cacheably", async () => {
        const { PAID_PLANS, CURRENCIES, YEAR_IN_MONTHS, PAUSE_PERCENT } =
            await import("./plans.ts");
        const response = await app.inject({ method: "GET", url: "/api/plans" });
        expect(response.statusCode).toBe(200);
        expect(response.headers["cache-control"]).toBe("public, max-age=300");
        expect(response.json()).toEqual({
            plans: PAID_PLANS,
            currencies: CURRENCIES,
            yearInMonths: YEAR_IN_MONTHS,
            pausePercent: PAUSE_PERCENT,
        });
    });

    it("is not there on a self-hosted copy", async () => {
        process.env.EDITION = "";
        try {
            expect((await app.inject({ method: "GET", url: "/api/plans" })).statusCode).toBe(404);
        } finally {
            process.env.EDITION = "hosted";
        }
    });
});
