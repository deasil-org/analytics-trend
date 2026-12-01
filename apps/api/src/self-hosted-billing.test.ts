import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "./accounts/auth.ts";
import { buildApp } from "./app.ts";
import { prisma } from "./db.ts";
import { injectSignIn } from "./two-factor/test-sign-in.ts";

// A self-hosted copy charges nothing and limits nothing: no billing routes, no
// plan for an operator to set, no plan or billing state for the dashboard, a
// usage answer without a plan, and no limit on a team's size.

const DOMAIN = "@self-hosted-billing.test";
const NAME = "vitest-self-hosted-billing";
const PASSWORD = "a-long-enough-password";
let accountId = "";
let admin = "";
let operator = "";

function selfHosted<T>(build: () => T): T {
    const saved = process.env.EDITION;
    process.env.EDITION = "";
    try {
        return build();
    } finally {
        process.env.EDITION = saved;
    }
}

const app = selfHosted(() => buildApp({ sendMail: async () => "sent", billingProvider: null }));
const hostedApp = buildApp({ sendMail: async () => "sent" });

async function signIn(target: ReturnType<typeof buildApp>, email: string): Promise<string> {
    const response = await injectSignIn(target, { payload: { email, password: PASSWORD } });
    return response.headers["set-cookie"] as string;
}

beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: NAME } });
    const account = await prisma.account.create({ data: { name: NAME } });
    accountId = account.id;
    const passwordHash = await hashPassword(PASSWORD);
    await prisma.user.create({
        data: {
            email: `admin${DOMAIN}`,
            passwordHash,
            emailConfirmedAt: new Date(),
            memberships: { create: { accountId, role: "admin" } },
        },
    });
    await prisma.user.create({ data: { email: `op${DOMAIN}`, passwordHash, isOperator: true } });
    for (const name of ["two", "three", "four", "five"]) {
        await prisma.user.create({
            data: {
                email: `${name}${DOMAIN}`,
                passwordHash,
                memberships: { create: { accountId, role: "read" } },
            },
        });
    }
    admin = await signIn(app, `admin${DOMAIN}`);
    operator = await signIn(app, `op${DOMAIN}`);
});

beforeEach(() => {
    process.env.EDITION = "";
});

afterEach(() => {
    process.env.EDITION = "hosted";
});

afterAll(async () => {
    await prisma.invitation.deleteMany({ where: { accountId } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: NAME } });
    await app.close();
    await hostedApp.close();
});

describe("a self-hosted copy", () => {
    it("has no billing routes", async () => {
        expect(
            (
                await app.inject({
                    method: "GET",
                    url: `/api/accounts/${accountId}/billing`,
                    headers: { cookie: admin },
                })
            ).statusCode,
        ).toBe(404);
        expect(
            (
                await app.inject({
                    method: "POST",
                    url: `/api/accounts/${accountId}/billing/checkout`,
                    headers: { cookie: admin },
                })
            ).statusCode,
        ).toBe(404);
        expect(
            (await app.inject({ method: "POST", url: "/api/billing/webhook", payload: {} }))
                .statusCode,
        ).toBe(404);
    });

    it("gives an operator no billing switch and no plan to set", async () => {
        for (const [method, url] of [
            ["GET", "/api/admin/billing"],
            ["POST", "/api/admin/billing/open"],
            ["POST", `/api/admin/accounts/${accountId}/plan`],
        ] as const) {
            const response = await app.inject({
                method,
                url,
                headers: { cookie: operator },
                payload: { plan: "pro" },
            });
            expect(response.statusCode, `${method} ${url}`).toBe(404);
        }
        process.env.EDITION = "hosted";
        expect(
            (
                await app.inject({
                    method: "GET",
                    url: "/api/admin/billing",
                    headers: { cookie: operator },
                })
            ).statusCode,
        ).toBe(200);
    });

    it("tells the dashboard of no plan and no billing", async () => {
        const me = (
            await app.inject({ method: "GET", url: "/api/me", headers: { cookie: admin } })
        ).json();
        expect(me.usage).toBeNull();
        expect(me.billing).toBeNull();
    });

    it("answers usage without a plan", async () => {
        const response = await app.inject({
            method: "GET",
            url: `/api/accounts/${accountId}/usage`,
            headers: { cookie: admin },
        });
        expect(response.statusCode).toBe(200);
        expect(Object.keys(response.json()).sort()).toEqual([
            "events",
            "month",
            "months",
            "projects",
        ]);
    });

    it("lets a trial account of five invite a sixth", async () => {
        const invite = (email: string) =>
            app.inject({
                method: "POST",
                url: `/api/accounts/${accountId}/invitations`,
                headers: { cookie: admin },
                payload: { email, role: "read" },
            });
        expect((await invite(`six${DOMAIN}`)).statusCode).toBe(201);
        process.env.EDITION = "hosted";
        const refused = await invite(`seven${DOMAIN}`);
        expect(refused.statusCode).toBe(409);
    });
});
