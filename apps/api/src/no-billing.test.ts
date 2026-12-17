import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword } from "./accounts/auth.ts";
import { buildApp } from "./app.ts";
import { prisma } from "./db.ts";
import { runReturnEmails } from "./notifications/run.ts";
import { provisionProject } from "./provision.ts";
import { injectSignIn } from "./two-factor/test-sign-in.ts";
import { everyProjectFor } from "./test-utils/member-projects.ts";

// The core bills nobody, on any copy. The suite runs as analyticstrend.com
// (EDITION=hosted) with no plug-ins: whatever limits analyticstrend.com
// keeps, its own build adds through the plug-in points.

const ACCOUNT = "vitest-no-billing";
const DOMAIN = "@no-billing.test";
const app = buildApp({ sendMail: async () => "sent" });

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    await app.close();
    await prisma.$disconnect();
});

describe("collection", () => {
    let projectId = "";
    let writeKey = "";
    beforeAll(async () => {
        await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
        // The account has no plan, no pause and no lapse: the core keeps none.
        ({ projectId, writeKey } = await provisionProject(`${ACCOUNT} site`, "site", "web"));
    });

    it("is never paused or stopped by the core", async () => {
        const response = await app.inject({
            method: "POST",
            url: "/v1/collect",
            headers: { "content-type": "application/json" },
            payload: {
                writeKey,
                client: "web",
                clientVersion: "0.6.1",
                anonymousId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
                events: [{ name: "signup", ts: new Date().toISOString() }],
            },
        });
        expect(response.statusCode).toBe(202);
        expect(response.json()).toMatchObject({ accepted: 1 });
        await prisma.event.deleteMany({ where: { projectId } });
        await prisma.userDay.deleteMany({ where: { projectId } });
    });
});

describe("members", () => {
    it("are not limited by the core, on a trial or not", async () => {
        const account = await prisma.account.create({ data: { name: `${ACCOUNT} team` } });
        await prisma.user.create({
            data: {
                email: `admin${DOMAIN}`,
                passwordHash: await hashPassword("a-long-enough-password"),
                emailConfirmedAt: new Date(),
                memberships: { create: { accountId: account.id, role: "admin" } },
            },
        });
        // A project for Read and Write invitations to give.
        await prisma.project.create({
            data: {
                name: "site",
                kind: "web",
                writeKey: `wk_nobilling_${account.id}`,
                accountId: account.id,
            },
        });
        for (const n of [1, 2, 3, 4]) {
            await prisma.user.create({
                data: {
                    email: `m${n}${DOMAIN}`,
                    passwordHash: "x",
                    memberships: { create: { accountId: account.id, role: "read" } },
                },
            });
        }
        const login = await injectSignIn(app, {
            headers: { "content-type": "application/json" },
            payload: { email: `admin${DOMAIN}`, password: "a-long-enough-password" },
        });
        const invite = await app.inject({
            method: "POST",
            url: `/api/accounts/${account.id}/invitations`,
            headers: { cookie: login.headers["set-cookie"] as string },
            payload: {
                email: `sixth${DOMAIN}`,
                role: "read",
                confirmExternal: true,
                projects: await everyProjectFor(account.id, "read"),
            },
        });
        expect(invite.statusCode).toBe(201);
    });
});

describe("the hourly run", () => {
    it("has no usage or lifecycle job of the core's", async () => {
        const jobs = {
            reports: vi.fn(async () => {}),
            alerts: vi.fn(async () => {}),
            spikes: vi.fn(async () => {}),
        };
        const log = { error: vi.fn() };
        await runReturnEmails({
            now: new Date(),
            sendMail: async () => "sent",
            appUrl: "https://app.test",
            log,
            jobs,
        } as never);
        expect(jobs.reports).toHaveBeenCalled();
        expect(log.error).not.toHaveBeenCalled();
    });
});

describe("routes", () => {
    let cookie = "";
    let accountId = "";
    beforeAll(async () => {
        const account = await prisma.account.create({ data: { name: `${ACCOUNT} operator` } });
        accountId = account.id;
        await prisma.user.create({
            data: {
                email: `operator${DOMAIN}`,
                passwordHash: await hashPassword("a-long-enough-password"),
                emailConfirmedAt: new Date(),
                isOperator: true,
                memberships: { create: { accountId, role: "admin" } },
            },
        });
        const login = await injectSignIn(app, {
            headers: { "content-type": "application/json" },
            payload: { email: `operator${DOMAIN}`, password: "a-long-enough-password" },
        });
        cookie = login.headers["set-cookie"] as string;
    });

    it.each([
        ["GET", "/api/plans"],
        ["GET", "/api/accounts/:id/billing"],
        ["POST", "/api/accounts/:id/billing/checkout"],
        ["GET", "/api/admin/billing"],
        ["POST", "/api/admin/billing/open"],
        ["POST", "/api/admin/accounts/:id/plan"],
        ["POST", "/api/billing/webhook"],
    ])("%s %s is not there", async (method, path) => {
        const response = await app.inject({
            method: method as "GET" | "POST",
            url: path.replace(":id", accountId),
            headers: { cookie },
            payload: method === "POST" ? {} : undefined,
        });
        expect(response.statusCode).toBe(404);
    });

    it("/api/me carries no plan or billing", async () => {
        const me = (
            await app.inject({ method: "GET", url: "/api/me", headers: { cookie } })
        ).json();
        expect(me).not.toHaveProperty("usage");
        expect(me).not.toHaveProperty("billing");
    });

    it("the operator's accounts carry no plan", async () => {
        const { accounts } = (
            await app.inject({ method: "GET", url: "/api/admin/accounts", headers: { cookie } })
        ).json() as { accounts: Record<string, unknown>[] };
        const mine = accounts.find((account) => account.id === accountId)!;
        for (const key of ["plan", "billingStatus", "trialEndsAt", "planChanges"])
            expect(mine).not.toHaveProperty(key);
        expect(mine).toHaveProperty("usage");
    });

    // A self-hosted copy given Stripe's keys, or a billing provider, still
    // bills nobody: the settings name code the public repository does not have.
    it("are not there with Stripe's keys and a billing provider set", async () => {
        const saved = { ...process.env };
        Object.assign(process.env, {
            STRIPE_SECRET_KEY: "sk_test_not_used",
            STRIPE_WEBHOOK_SECRET: "whsec_not_used",
            BILLING_PROVIDER: "fake",
            BILLING_WEBHOOK_SECRET: "not-used",
        });
        const configured = buildApp({ sendMail: async () => "sent" });
        try {
            for (const [method, path] of [
                ["POST", "/api/billing/webhook"],
                ["GET", `/api/accounts/${accountId}/billing`],
                ["POST", `/api/accounts/${accountId}/billing/checkout`],
                ["GET", "/api/admin/billing"],
                ["POST", "/api/admin/billing/open"],
            ] as const) {
                const response = await configured.inject({
                    method,
                    url: path,
                    headers: { cookie },
                    payload: method === "POST" ? {} : undefined,
                });
                expect(response.statusCode, `${method} ${path}`).toBe(404);
            }
        } finally {
            await configured.close();
            process.env = saved;
        }
    });
});
