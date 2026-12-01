import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { hashPassword } from "./auth.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

const PASSWORD = "a-long-enough-password";
const apps: ReturnType<typeof buildApp>[] = [];
let outbox: Mail[] = [];

// Publishes the right record for whichever of this file's domains is asked about.
function buildTestApp() {
    const app = buildApp({
        sendMail: async (mail) => {
            outbox.push(mail);
            return "sent";
        },
        resolveTxt: async (hostname) => {
            const row = await prisma.accountDomain.findFirstOrThrow({
                where: {
                    domain: hostname.replace(/^_analyticstrend\./, ""),
                    account: { name: "vitest-claims" },
                },
            });
            return [[`analyticstrend-verify=${row.dnsToken}`]];
        },
    });
    apps.push(app);
    return app;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@claims.test" } } });
    await prisma.account.deleteMany({ where: { name: "vitest-claims" } });
}

beforeEach(async () => {
    outbox = [];
    await clean();
});
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function seed(role: "admin" | "read" = "admin") {
    const account = await prisma.account.create({ data: { name: "vitest-claims" } });
    await prisma.user.create({
        data: {
            email: `${role}@claims.test`,
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId: account.id, role } },
        },
    });
    const app = buildTestApp();
    const login = await injectSignIn(app, {
        payload: { email: `${role}@claims.test`, password: PASSWORD },
    });
    return { app, accountId: account.id, cookie: login.headers["set-cookie"] as string };
}

describe("domain routes", () => {
    it("adds, lists, verifies by DNS, and removes a domain", async () => {
        const { app, accountId, cookie } = await seed();
        const base = `/api/accounts/${accountId}/domains`;

        const added = await app.inject({
            method: "POST",
            url: base,
            headers: { cookie },
            payload: { domain: "Acme.com" },
        });
        const checked = await app.inject({
            method: "POST",
            url: `${base}/acme.com/check`,
            headers: { cookie },
        });
        const listed = await app.inject({ method: "GET", url: base, headers: { cookie } });
        const removed = await app.inject({
            method: "DELETE",
            url: `${base}/acme.com`,
            headers: { cookie },
        });

        expect(added.statusCode).toBe(201);
        expect(checked.json()).toMatchObject({
            outcome: "verified",
            domain: { status: "verified" },
        });
        expect(listed.json().domains).toHaveLength(1);
        expect(removed.statusCode).toBe(204);
    });

    it("refuses a public provider, saying why", async () => {
        const { app, accountId, cookie } = await seed();

        const response = await app.inject({
            method: "POST",
            url: `/api/accounts/${accountId}/domains`,
            headers: { cookie },
            payload: { domain: "gmail.com" },
        });

        expect(response.statusCode).toBe(409);
        expect(response.json().error).toBe(
            "gmail.com is a public email provider and can't belong to an organization.",
        );
    });

    it("answers a second check within ten seconds with 429 and Retry-After", async () => {
        const { app, accountId, cookie } = await seed();
        const base = `/api/accounts/${accountId}/domains`;
        await app.inject({
            method: "POST",
            url: base,
            headers: { cookie },
            payload: { domain: "acme.com" },
        });
        await prisma.accountDomain.updateMany({
            where: { accountId },
            data: { lastCheckedAt: new Date() },
        });

        const response = await app.inject({
            method: "POST",
            url: `${base}/acme.com/check`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(429);
        expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
    });

    it("requests approval", async () => {
        const { app, accountId, cookie } = await seed();
        const base = `/api/accounts/${accountId}/domains`;
        await app.inject({
            method: "POST",
            url: base,
            headers: { cookie },
            payload: { domain: "acme.com" },
        });

        const response = await app.inject({
            method: "POST",
            url: `${base}/acme.com/request`,
            headers: { cookie },
        });

        expect(response.json()).toMatchObject({ domain: { status: "pending" } });
    });

    it("tells the operators a request is waiting, with what the queue would show", async () => {
        await prisma.user.create({
            data: { email: "operator@claims.test", passwordHash: "hash", isOperator: true },
        });
        const { app, accountId, cookie } = await seed();
        const base = `/api/accounts/${accountId}/domains`;
        await app.inject({
            method: "POST",
            url: base,
            headers: { cookie },
            payload: { domain: "claims.test" },
        });

        await app.inject({
            method: "POST",
            url: `${base}/claims.test/request`,
            headers: { cookie },
        });

        // Other test files' operators may be in the database; only ours is checked.
        const notice = outbox.find((mail) => mail.to === "operator@claims.test");
        expect(notice?.subject).toBe("Domain approval requested: claims.test");
        expect(notice?.text).toContain(
            "admin@claims.test asked to verify claims.test for vitest-claims.",
        );
        expect(notice?.text).toContain("1 of 1 member already has an address at claims.test.");
        expect(notice?.text).toMatch(/\/admin\/domains\n/);
        expect(outbox.some((mail) => mail.to === "admin@claims.test")).toBe(false);
    });

    it("is for admins only", async () => {
        const { app, accountId, cookie } = await seed("read");
        const response = await app.inject({
            method: "GET",
            url: `/api/accounts/${accountId}/domains`,
            headers: { cookie },
        });
        expect(response.statusCode).toBe(403);
    });
});
