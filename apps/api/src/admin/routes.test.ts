import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

const apps: ReturnType<typeof buildApp>[] = [];
let outbox: Mail[] = [];
function buildTestApp() {
    const app = buildApp({
        sendMail: async (mail) => {
            outbox.push(mail);
            return "sent";
        },
    });
    apps.push(app);
    return app;
}

const created: string[] = [];

async function makeUser(name: string, email: string, isOperator: boolean): Promise<string> {
    const account = await prisma.account.create({ data: { name } });
    await prisma.user.create({
        data: {
            email,
            passwordHash: await hashPassword("a-long-enough-password"),
            memberships: { create: { accountId: account.id, role: "admin" } },
            isOperator,
        },
    });
    return account.id;
}

async function sessionFor(app: ReturnType<typeof buildApp>, email: string): Promise<string> {
    const response = await injectSignIn(app, {
        headers: { "content-type": "application/json" },
        payload: { email, password: "a-long-enough-password" },
    });
    return response.headers["set-cookie"] as string;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@admin.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-admin" } } });
}

beforeEach(clean);

afterAll(async () => {
    await clean();
    await prisma.inviteCode.deleteMany({ where: { code: { in: created } } });
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

describe("admin guard", () => {
    it("401s without a session", async () => {
        const response = await buildTestApp().inject({ method: "GET", url: "/api/admin/accounts" });

        expect(response.statusCode).toBe(401);
    });

    it("404s an ordinary customer rather than telling them the route exists", async () => {
        await makeUser("vitest-admin-customer", "customer@admin.test", false);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "customer@admin.test");

        // 403 would confirm there is an operator surface here worth attacking. A
        // signed-in customer should see exactly what a stranger sees.
        for (const path of ["accounts", "invites"]) {
            const response = await app.inject({
                method: "GET",
                url: `/api/admin/${path}`,
                headers: { cookie },
            });
            expect(response.statusCode).toBe(404);
        }
    });

    it("refuses a customer trying to mint invite codes", async () => {
        await makeUser("vitest-admin-nonminter", "nonminter@admin.test", false);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "nonminter@admin.test");

        // Not a count of the whole table: other test files mint codes at the same
        // time. The refused request must simply never write one.
        const write = vi.spyOn(prisma.inviteCode, "createMany");
        const response = await app.inject({
            method: "POST",
            url: "/api/admin/invites",
            headers: { cookie, "content-type": "application/json" },
            payload: { count: 5 },
        });

        expect(response.statusCode).toBe(404);
        expect(write).not.toHaveBeenCalled();
        write.mockRestore();
    });
});

describe("GET /api/admin/accounts", () => {
    it("lists every account with its projects and ingestion volume", async () => {
        await makeUser("vitest-admin-op", "op@admin.test", true);
        const customer = await makeUser("vitest-admin-acme", "acme@admin.test", false);
        const project = await prisma.project.create({
            data: {
                name: "Their App",
                kind: "web",
                writeKey: "wk_admin_fixture",
                accountId: customer,
            },
        });
        await prisma.dailyEventCount.createMany({
            data: [
                {
                    projectId: project.id,
                    day: new Date(Date.UTC(2026, 8, 8)),
                    name: "page_view",
                    count: 40,
                },
                {
                    projectId: project.id,
                    day: new Date(Date.UTC(2026, 8, 9)),
                    name: "page_view",
                    count: 60,
                },
            ],
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "op@admin.test");
        const response = await app.inject({
            method: "GET",
            url: "/api/admin/accounts",
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        const account = response
            .json()
            .accounts.find((row: { name: string }) => row.name === "vitest-admin-acme");
        expect(account.projects[0].name).toBe("Their App");
        // Volume is the whole point of this screen: it is how runaway cardinality
        // or an abusive project becomes visible before it becomes a problem.
        expect(account.projects[0].eventCount).toBe(100);
        expect(account.projects[0].distinctNames).toBe(1);
    });

    it("never exposes a customer write key to the operator screen", async () => {
        await makeUser("vitest-admin-op2", "op2@admin.test", true);
        const customer = await makeUser("vitest-admin-secret", "secret@admin.test", false);
        await prisma.project.create({
            data: { name: "Secret", kind: "web", writeKey: "wk_admin_secret", accountId: customer },
        });

        const app = buildTestApp();
        const cookie = await sessionFor(app, "op2@admin.test");
        const response = await app.inject({
            method: "GET",
            url: "/api/admin/accounts",
            headers: { cookie },
        });

        // Operators need volumes to spot abuse, not credentials. A write key here
        // would be a credential sitting somewhere it is not needed, readable by
        // anyone who ever gets a look at this screen.
        expect(response.body).not.toContain("wk_admin_secret");
    });
});

describe("invite administration", () => {
    it("mints codes for an operator", async () => {
        await makeUser("vitest-admin-minter", "minter@admin.test", true);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "minter@admin.test");

        const response = await app.inject({
            method: "POST",
            url: "/api/admin/invites",
            headers: { cookie, "content-type": "application/json" },
            payload: { count: 3 },
        });

        expect(response.statusCode).toBe(201);
        const codes = response.json().codes as string[];
        created.push(...codes);
        expect(codes).toHaveLength(3);
    });

    it("refuses an absurd batch size rather than filling the table", async () => {
        await makeUser("vitest-admin-greedy", "greedy@admin.test", true);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "greedy@admin.test");

        const response = await app.inject({
            method: "POST",
            url: "/api/admin/invites",
            headers: { cookie, "content-type": "application/json" },
            payload: { count: 10000 },
        });

        expect(response.statusCode).toBe(400);
    });

    it("revokes an unused code", async () => {
        await makeUser("vitest-admin-revoker", "revoker@admin.test", true);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "revoker@admin.test");

        const minted = await app.inject({
            method: "POST",
            url: "/api/admin/invites",
            headers: { cookie, "content-type": "application/json" },
            payload: { count: 1 },
        });
        const code = (minted.json().codes as string[])[0]!;
        created.push(code);

        const response = await app.inject({
            method: "DELETE",
            url: `/api/admin/invites/${code}`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(204);
        expect(await prisma.inviteCode.count({ where: { code } })).toBe(0);
    });

    it("refuses to revoke a code somebody already signed up with", async () => {
        await makeUser("vitest-admin-keeper", "keeper@admin.test", true);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "keeper@admin.test");

        const minted = await app.inject({
            method: "POST",
            url: "/api/admin/invites",
            headers: { cookie, "content-type": "application/json" },
            payload: { count: 1 },
        });
        const code = (minted.json().codes as string[])[0]!;
        created.push(code);
        await prisma.inviteCode.update({
            where: { code },
            data: { usedBy: "someone", usedAt: new Date() },
        });

        const response = await app.inject({
            method: "DELETE",
            url: `/api/admin/invites/${code}`,
            headers: { cookie },
        });

        // Revoking a spent code erases the record of who was admitted and does not
        // un-admit them. It is destruction with no upside.
        expect(response.statusCode).toBe(409);
        expect(await prisma.inviteCode.count({ where: { code } })).toBe(1);
    });
});

describe("domain review routes", () => {
    it("404s a customer, and serves the queue and the protected list to an operator", async () => {
        await makeUser("vitest-admin-customer", "customer@admin.test", false);
        await makeUser("vitest-admin-operator", "operator@admin.test", true);
        const app = buildTestApp();

        const customer = await app.inject({
            method: "GET",
            url: "/api/admin/domains",
            headers: { cookie: await sessionFor(app, "customer@admin.test") },
        });
        const operatorCookie = await sessionFor(app, "operator@admin.test");
        const queue = await app.inject({
            method: "GET",
            url: "/api/admin/domains",
            headers: { cookie: operatorCookie },
        });
        const protectedList = await app.inject({
            method: "GET",
            url: "/api/admin/protected-domains",
            headers: { cookie: operatorCookie },
        });
        const me = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: operatorCookie },
        });

        expect(customer.statusCode).toBe(404);
        expect(queue.statusCode).toBe(200);
        expect(Array.isArray(queue.json().requests)).toBe(true);
        expect(protectedList.json().domains).toContain("gmail.com");
        expect(typeof me.json().pendingDomains).toBe("number");
    });
});

describe("domain decisions", () => {
    async function pendingClaim() {
        outbox = [];
        const accountId = await makeUser("vitest-admin-claimant", "claimant@admin.test", false);
        await makeUser("vitest-admin-operator", "operator@admin.test", true);
        const claimant = await prisma.user.findUniqueOrThrow({
            where: { email: "claimant@admin.test" },
        });
        await prisma.accountDomain.create({
            data: {
                accountId,
                domain: "decided.test",
                status: "pending",
                dnsToken: "0".repeat(32),
                requestedBy: claimant.id,
                requestedAt: new Date(),
            },
        });
        const app = buildTestApp();
        return { app, accountId, cookie: await sessionFor(app, "operator@admin.test") };
    }

    it("tells whoever asked that the domain is verified", async () => {
        const { app, accountId, cookie } = await pendingClaim();

        await app.inject({
            method: "POST",
            url: `/api/admin/domains/${accountId}/decided.test/approve`,
            headers: { cookie },
        });

        expect(outbox).toEqual([
            expect.objectContaining({
                to: "claimant@admin.test",
                subject: "decided.test is verified for vitest-admin-claimant",
            }),
        ]);
    });

    it("tells whoever asked why it was declined", async () => {
        const { app, accountId, cookie } = await pendingClaim();

        await app.inject({
            method: "POST",
            url: `/api/admin/domains/${accountId}/decided.test/reject`,
            headers: { cookie },
            payload: { reason: "Nobody there uses it" },
        });

        expect(outbox).toHaveLength(1);
        expect(outbox[0]!.to).toBe("claimant@admin.test");
        expect(outbox[0]!.text).toContain("Nobody there uses it");
    });

    it("sends nothing when the decision is refused", async () => {
        const { app, accountId, cookie } = await pendingClaim();

        await app.inject({
            method: "POST",
            url: `/api/admin/domains/${accountId}/decided.test/reject`,
            headers: { cookie },
        });

        expect(outbox).toEqual([]);
    });
});

describe("the logins routes", () => {
    it("are a 404 to a customer", async () => {
        await makeUser("vitest-admin-customer2", "customer2@admin.test", false);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "customer2@admin.test");
        const list = await app.inject({
            method: "GET",
            url: "/api/admin/logins",
            headers: { cookie },
        });
        const one = await app.inject({
            method: "GET",
            url: "/api/admin/logins/anything",
            headers: { cookie },
        });
        expect(list.statusCode).toBe(404);
        expect(one.statusCode).toBe(404);
    });

    it("list logins, filtered and searched, and one login's history, to an operator", async () => {
        await makeUser("vitest-admin-logins", "logins-op@admin.test", true);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "logins-op@admin.test");
        const me = await prisma.user.findUniqueOrThrow({
            where: { email: "logins-op@admin.test" },
        });

        const list = await app.inject({
            method: "GET",
            url: "/api/admin/logins?search=logins-op@admin",
            headers: { cookie },
        });
        const one = await app.inject({
            method: "GET",
            url: `/api/admin/logins/${me.id}`,
            headers: { cookie },
        });
        const missing = await app.inject({
            method: "GET",
            url: "/api/admin/logins/no-such-login",
            headers: { cookie },
        });

        expect(list.statusCode).toBe(200);
        expect(list.json().logins.map((row: { email: string }) => row.email)).toEqual([
            "logins-op@admin.test",
        ]);
        expect(one.json().login).toMatchObject({ email: "logins-op@admin.test", isOperator: true });
        expect(missing.statusCode).toBe(404);
        expect(missing.json()).toEqual({ error: "No such login" });
    });
});

describe("sending by hand", () => {
    it("is a 404 to a customer", async () => {
        await makeUser("vitest-admin-customer3", "customer3@admin.test", false);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "customer3@admin.test");
        const me = await prisma.user.findUniqueOrThrow({
            where: { email: "customer3@admin.test" },
        });
        for (const kind of ["confirmation", "reset"]) {
            const response = await app.inject({
                method: "POST",
                url: `/api/admin/logins/${me.id}/${kind}`,
                headers: { cookie },
            });
            expect(response.statusCode).toBe(404);
        }
    });

    it("sends a confirmation for an operator, recording who sent it", async () => {
        await makeUser("vitest-admin-hand", "hand-op@admin.test", true);
        await makeUser("vitest-admin-waiting", "waiting@admin.test", false);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "hand-op@admin.test");
        const op = await prisma.user.findUniqueOrThrow({ where: { email: "hand-op@admin.test" } });
        const waiting = await prisma.user.findUniqueOrThrow({
            where: { email: "waiting@admin.test" },
        });

        const response = await app.inject({
            method: "POST",
            url: `/api/admin/logins/${waiting.id}/confirmation`,
            headers: { cookie },
        });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({
            ok: true,
            outcome: "sent",
            error: null,
            to: "waiting@admin.test",
        });
        expect(
            await prisma.emailLog.findFirst({
                where: { userId: waiting.id, kind: "confirmation" },
            }),
        ).toMatchObject({ operatorId: op.id });
    });

    it("answers 404 for a login that does not exist", async () => {
        await makeUser("vitest-admin-hand2", "hand-op2@admin.test", true);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "hand-op2@admin.test");
        const response = await app.inject({
            method: "POST",
            url: "/api/admin/logins/no-such-login/reset",
            headers: { cookie },
        });
        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ error: "No such login" });
    });
});

describe("the invitation routes", () => {
    it("are a 404 to a customer", async () => {
        await makeUser("vitest-admin-customer4", "customer4@admin.test", false);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "customer4@admin.test");
        const list = await app.inject({
            method: "GET",
            url: "/api/admin/invitations",
            headers: { cookie },
        });
        const resend = await app.inject({
            method: "POST",
            url: "/api/admin/invitations/x/resend",
            headers: { cookie },
        });
        expect(list.statusCode).toBe(404);
        expect(resend.statusCode).toBe(404);
    });

    it("list open invitations to an operator, and answer 404 for an unknown one", async () => {
        await makeUser("vitest-admin-invitations", "inv-op@admin.test", true);
        const app = buildTestApp();
        const cookie = await sessionFor(app, "inv-op@admin.test");
        const list = await app.inject({
            method: "GET",
            url: "/api/admin/invitations",
            headers: { cookie },
        });
        const resend = await app.inject({
            method: "POST",
            url: "/api/admin/invitations/no-such/resend",
            headers: { cookie },
        });
        expect(list.statusCode).toBe(200);
        expect(Array.isArray(list.json().invitations)).toBe(true);
        expect(resend.statusCode).toBe(404);
    });
});
