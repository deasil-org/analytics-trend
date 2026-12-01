import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { createFakeProvider, fakeEvent, signFake } from "./fake.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// Billing through the API: admins only, checkout and the
// portal through the provider, and the webhook as the only way onto a plan.
// Whether billing is open is injected, never written: other files read it.

const DOMAIN = "@billing-routes.test";
const PASSWORD = "a-long-enough-password";
const SECRET = "test-secret";
const fake = createFakeProvider({ secret: SECRET, apiUrl: "http://localhost:8000" });
let opened: Date | null = null;
const app = buildApp({
    sendMail: async () => "sent",
    billingProvider: fake,
    billingOpenedAt: async () => opened,
});
const off = buildApp({
    sendMail: async () => "sent",
    billingProvider: null,
    billingOpenedAt: async () => null,
});
let accountId = "";
const cookies: Record<string, string> = {};

async function login(target: ReturnType<typeof buildApp>, who: string) {
    const response = await injectSignIn(target, {
        payload: { email: `${who}${DOMAIN}`, password: PASSWORD },
    });
    return response.headers["set-cookie"] as string;
}

beforeAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: "vitest-billing-routes" } });
    accountId = (await prisma.account.create({ data: { name: "vitest-billing-routes" } })).id;
    const passwordHash = await hashPassword(PASSWORD);
    for (const [who, role] of [
        ["admin", "admin"],
        ["reader", "read"],
    ] as const) {
        await prisma.user.create({
            data: {
                email: `${who}${DOMAIN}`,
                passwordHash,
                memberships: { create: { accountId, role } },
            },
        });
    }
    const own = await prisma.account.create({ data: { name: "vitest-billing-routes-op" } });
    await prisma.user.create({
        data: {
            email: `operator${DOMAIN}`,
            passwordHash,
            isOperator: true,
            memberships: { create: { accountId: own.id, role: "admin" } },
        },
    });
    for (const who of ["admin", "reader", "operator"]) cookies[who] = await login(app, who);
});

beforeEach(async () => {
    opened = null;
    await prisma.account.update({
        where: { id: accountId },
        data: {
            plan: "trial",
            billingStatus: "none",
            billingCustomerId: null,
            trialEndsAt: null,
            lapsedAt: null,
        },
    });
});

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-billing-routes" } } });
    await Promise.all([app.close(), off.close()]);
    await prisma.$disconnect();
});

const checkout = (payload: object, cookie = cookies.admin!) =>
    app.inject({
        method: "POST",
        url: `/api/accounts/${accountId}/billing/checkout`,
        headers: { cookie },
        payload,
    });

describe("an account's billing", () => {
    it("is for admins only", async () => {
        const reader = await app.inject({
            method: "GET",
            url: `/api/accounts/${accountId}/billing`,
            headers: { cookie: cookies.reader! },
        });
        expect(reader.statusCode).toBe(403);
        expect(
            (await checkout({ plan: "growth", interval: "month", currency: "usd" }, cookies.reader))
                .statusCode,
        ).toBe(403);
        const admin = await app.inject({
            method: "GET",
            url: `/api/accounts/${accountId}/billing`,
            headers: { cookie: cookies.admin! },
        });
        expect(admin.statusCode).toBe(200);
        expect(admin.json()).toMatchObject({
            open: false,
            provider: "fake",
            stage: "off",
            plan: "trial",
        });
    });

    it("refuses checkout while billing is not open, and a plan that does not exist", async () => {
        expect(
            (await checkout({ plan: "growth", interval: "month", currency: "usd" })).json(),
        ).toEqual({ error: "Billing is not open yet" });
        opened = new Date();
        expect(
            (await checkout({ plan: "gold", interval: "month", currency: "usd" })).statusCode,
        ).toBe(400);
        expect(
            (await checkout({ plan: "growth", interval: "week", currency: "usd" })).statusCode,
        ).toBe(400);
    });

    it("goes through the fake checkout onto the plan, and back to Billing", async () => {
        opened = new Date();
        const { url } = (
            await checkout({ plan: "growth", interval: "year", currency: "cad" })
        ).json();
        expect(url).toMatch(/^http:\/\/localhost:8000\/api\/billing\/fake\/checkout\?/);
        const path = url.replace("http://localhost:8000", "");
        expect((await app.inject({ method: "GET", url: path })).statusCode).toBe(200);
        const pay = await app.inject({
            method: "POST",
            url: path.replace("/checkout?", "/pay?"),
            headers: { "content-type": "application/x-www-form-urlencoded" },
            payload: "",
        });
        expect(pay.statusCode).toBe(303);
        expect(pay.headers.location).toMatch(/\/account\/billing$/);
        expect(await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).toMatchObject({
            plan: "growth",
            billingStatus: "active",
            billingInterval: "year",
            billingCurrency: "cad",
        });
    });

    // The provider's own pages
    // open in the login's language, as the dashboard does.
    it("opens checkout and the portal in the login's language", async () => {
        opened = new Date();
        await prisma.user.update({ where: { email: `admin${DOMAIN}` }, data: { locale: "es" } });
        try {
            const { url } = (
                await checkout({ plan: "growth", interval: "month", currency: "eur" })
            ).json();
            expect(new URL(url).searchParams.get("locale")).toBe("es");
            await prisma.account.update({
                where: { id: accountId },
                data: { billingCustomerId: "cus_locale" },
            });
            const portal = await app.inject({
                method: "POST",
                url: `/api/accounts/${accountId}/billing/portal`,
                headers: { cookie: cookies.admin! },
            });
            expect(new URL(portal.json().url).searchParams.get("locale")).toBe("es");
        } finally {
            await prisma.user.update({
                where: { email: `admin${DOMAIN}` },
                data: { locale: "en" },
            });
        }
    });

    it("refuses the portal to an account with no subscription", async () => {
        opened = new Date();
        const portal = await app.inject({
            method: "POST",
            url: `/api/accounts/${accountId}/billing/portal`,
            headers: { cookie: cookies.admin! },
        });
        expect(portal.json()).toEqual({ error: "This account has no subscription to manage" });
    });
});

describe("the webhook", () => {
    it("refuses a delivery whose signature does not check", async () => {
        const body = fakeEvent({ id: randomUUID(), accountId, type: "payment.failed" });
        const response = await app.inject({
            method: "POST",
            url: "/api/billing/webhook",
            headers: {
                "content-type": "application/json",
                "x-fake-signature": signFake(body, "wrong"),
            },
            payload: body,
        });
        expect(response.statusCode).toBe(400);
    });

    it("applies a signed one", async () => {
        const endedAt = new Date("2026-12-01T00:00:00Z");
        const body = fakeEvent({
            id: randomUUID(),
            accountId,
            type: "subscription.ended",
            endedAt,
        });
        const response = await app.inject({
            method: "POST",
            url: "/api/billing/webhook",
            headers: {
                "content-type": "application/json",
                "x-fake-signature": signFake(body, SECRET),
            },
            payload: body,
        });
        expect(response.json()).toEqual({ received: true });
        expect(await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).toMatchObject({
            billingStatus: "ended",
            lapsedAt: endedAt,
        });
    });
});

describe("without a provider", () => {
    it("answers 404 for the webhook and the fake pages", async () => {
        expect(
            (await off.inject({ method: "POST", url: "/api/billing/webhook", payload: {} }))
                .statusCode,
        ).toBe(404);
        expect(
            (await off.inject({ method: "GET", url: "/api/billing/fake/checkout" })).statusCode,
        ).toBe(404);
    });
});

describe("the operator's switch", () => {
    it("is a 404 to a customer", async () => {
        expect(
            (
                await app.inject({
                    method: "POST",
                    url: "/api/admin/billing/open",
                    headers: { cookie: cookies.admin! },
                })
            ).statusCode,
        ).toBe(404);
    });

    it("shows the operator whether billing is open, and with which provider", async () => {
        const response = await app.inject({
            method: "GET",
            url: "/api/admin/billing",
            headers: { cookie: cookies.operator! },
        });
        expect(response.json()).toEqual({ openedAt: null, provider: "fake" });
    });
});

describe("/api/me", () => {
    it("carries the account's billing stage", async () => {
        const me = (
            await app.inject({ method: "GET", url: "/api/me", headers: { cookie: cookies.admin! } })
        ).json();
        expect(me.billing).toEqual({ stage: "off", until: null, pastDue: false });
    });
});
