import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import type { Mail, MailSender } from "../mail/send.ts";
import { hashPassword } from "./auth.ts";
import { injectSetUp, injectSignIn } from "../two-factor/test-sign-in.ts";
import { everyProjectFor } from "../test-utils/member-projects.ts";

const PASSWORD = "a-long-enough-password";
const apps: ReturnType<typeof buildApp>[] = [];
let outbox: Mail[] = [];
const intoOutbox: MailSender = async (mail) => {
    outbox.push(mail);
    return "sent";
};

function buildTestApp(sendMail: MailSender = intoOutbox) {
    const app = buildApp({ sendMail });
    apps.push(app);
    return app;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@links.test" } } });
    await prisma.account.deleteMany({ where: { name: "vitest-links" } });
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

async function seed() {
    const account = await prisma.account.create({ data: { name: "vitest-links" } });
    await prisma.user.create({
        data: {
            email: "admin@links.test",
            passwordHash: await hashPassword(PASSWORD),
            // Confirmed: inviting waits for it.
            emailConfirmedAt: new Date(),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    // A project for Read and Write invitations to give.
    await prisma.project.create({
        data: {
            name: "site",
            kind: "web",
            writeKey: `wk_links_${account.id}`,
            accountId: account.id,
        },
    });
    return account.id;
}

async function signIn(app: ReturnType<typeof buildApp>, email: string) {
    const response = await injectSignIn(app, { payload: { email, password: PASSWORD } });
    return response.headers["set-cookie"] as string;
}

async function invite(
    app: ReturnType<typeof buildApp>,
    accountId: string,
    email = "bob@links.test",
) {
    const cookie = await signIn(app, "admin@links.test");
    const response = await app.inject({
        method: "POST",
        url: `/api/accounts/${accountId}/invitations`,
        headers: { cookie },
        payload: { email, role: "write", projects: await everyProjectFor(accountId, "write") },
    });
    return { cookie, response, token: String(response.json().link).split("/invitations/")[1]! };
}

describe("invitation email", () => {
    it("sends the link to the invited address, with replies to whoever invited them", async () => {
        const accountId = await seed();
        const { response } = await invite(buildTestApp(), accountId);

        expect(response.json().emailed).toBe(true);
        expect(outbox).toHaveLength(1);
        expect(outbox[0]).toMatchObject({ to: "bob@links.test", replyTo: "admin@links.test" });
        expect(outbox[0]!.text).toContain(response.json().link);
    });

    it("says a suppressed address was not emailed, and leaves the link on screen", async () => {
        const accountId = await seed();
        const app = buildTestApp(async () => "suppressed");
        const { response } = await invite(app, accountId);

        expect(response.statusCode).toBe(201);
        expect(response.json().emailed).toBe(false);
        expect(response.json().link).toMatch(/\/invitations\//);
    });

    it("still creates the invitation when the email cannot be sent, and says so", async () => {
        const accountId = await seed();
        const app = buildTestApp(async () => {
            throw new Error("connection refused");
        });
        const { response } = await invite(app, accountId);

        expect(response.statusCode).toBe(201);
        expect(response.json().emailed).toBe(false);
        expect(response.json().link).toMatch(/\/invitations\//);
    });

    it("emails a renewed link", async () => {
        const accountId = await seed();
        const app = buildTestApp();
        const { cookie, response } = await invite(app, accountId);

        const renewed = await app.inject({
            method: "POST",
            url: `/api/accounts/${accountId}/invitations/${response.json().invitation.id}/renew`,
            headers: { cookie },
        });

        expect(renewed.json().emailed).toBe(true);
        expect(outbox.map((mail) => mail.to)).toEqual(["bob@links.test", "bob@links.test"]);
        expect(outbox[1]!.text).toContain(renewed.json().link);
    });

    it("stops emailing one address after three links in a day, and still hands back the link", async () => {
        // Renew is otherwise a button that sends mail to a stranger each time it
        // is pressed.
        const accountId = await seed();
        const app = buildTestApp();
        const { cookie, response } = await invite(app, accountId);
        let id = response.json().invitation.id as string;
        let last = response;
        for (let i = 0; i < 3; i++) {
            last = await app.inject({
                method: "POST",
                url: `/api/accounts/${accountId}/invitations/${id}/renew`,
                headers: { cookie },
            });
            id = last.json().invitation.id;
        }

        expect(outbox).toHaveLength(3);
        expect(last.statusCode).toBe(200);
        expect(last.json().emailed).toBe(false);
        expect(last.json().link).toMatch(/\/invitations\//);
    });
});

describe("invitation routes", () => {
    it("creates an invitation and answers the link once", async () => {
        const accountId = await seed();
        const { response } = await invite(buildTestApp(), accountId);

        expect(response.statusCode).toBe(201);
        expect(response.json().link).toMatch(/\/invitations\/[A-Za-z0-9_-]{43}$/);
        expect(response.json().invitation).toMatchObject({
            email: "bob@links.test",
            role: "write",
        });
    });

    it("refuses a bad address or role, and an existing member", async () => {
        const accountId = await seed();
        const app = buildTestApp();
        const cookie = await signIn(app, "admin@links.test");
        const url = `/api/accounts/${accountId}/invitations`;

        const badEmail = await app.inject({
            method: "POST",
            url,
            headers: { cookie },
            payload: { email: "nope", role: "read" },
        });
        const badRole = await app.inject({
            method: "POST",
            url,
            headers: { cookie },
            payload: { email: "a@links.test", role: "owner" },
        });
        const member = await app.inject({
            method: "POST",
            url,
            headers: { cookie },
            payload: {
                email: "admin@links.test",
                role: "read",
                projects: await everyProjectFor(accountId, "read"),
            },
        });

        expect(badEmail.statusCode).toBe(400);
        expect(badRole.statusCode).toBe(400);
        expect(member.statusCode).toBe(409);
        expect(member.json().error).toBe("admin@links.test is already a member");
    });

    it("lists open invitations with the members", async () => {
        const accountId = await seed();
        const app = buildTestApp();
        const { cookie } = await invite(app, accountId);

        const response = await app.inject({
            method: "GET",
            url: `/api/accounts/${accountId}/members`,
            headers: { cookie },
        });

        expect(response.json().invitations).toEqual([
            expect.objectContaining({
                email: "bob@links.test",
                role: "write",
                invitedByEmail: "admin@links.test",
            }),
        ]);
    });

    it("describes the invitation publicly, and is a 404 for an unknown token", async () => {
        const accountId = await seed();
        const app = buildTestApp();
        const { token } = await invite(app, accountId);

        const known = await app.inject({ method: "GET", url: `/api/invitations/${token}` });
        const unknown = await app.inject({ method: "GET", url: "/api/invitations/not-a-token" });

        expect(known.json()).toMatchObject({
            accountName: "vitest-links",
            email: "bob@links.test",
            open: true,
            hasLogin: false,
        });
        expect(unknown.statusCode).toBe(404);
    });

    it("signs up through the link, signed in and in the account", async () => {
        const accountId = await seed();
        const app = buildTestApp();
        const { token } = await invite(app, accountId);

        const response = await injectSetUp(app, {
            method: "POST",
            url: `/api/invitations/${token}/signup`,
            payload: { password: PASSWORD },
        });
        const me = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: response.headers["set-cookie"] as string },
        });

        expect(response.statusCode).toBe(201);
        expect(me.json()).toMatchObject({
            email: "bob@links.test",
            account: { id: accountId, role: "write" },
        });
    });

    it("starts the new login unconfirmed and sends it a confirmation email", async () => {
        const accountId = await seed();
        const app = buildTestApp();
        const { token } = await invite(app, accountId);
        outbox = [];

        const response = await injectSetUp(app, {
            method: "POST",
            url: `/api/invitations/${token}/signup`,
            payload: { password: PASSWORD },
        });
        for (let i = 0; i < 50 && outbox.length === 0; i++)
            await new Promise((resolve) => setTimeout(resolve, 20));
        const me = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: response.headers["set-cookie"] as string },
        });

        expect(me.json().emailConfirmed).toBe(false);
        expect(outbox.map((mail) => [mail.to, mail.subject])).toEqual([
            ["bob@links.test", "Confirm your email for AnalyticsTrend"],
        ]);
    });

    it("accepts for the invited login, refuses another, and says when the link has closed", async () => {
        const accountId = await seed();
        const app = buildTestApp();
        const { token } = await invite(app, accountId);
        await prisma.user.create({
            data: { email: "bob@links.test", passwordHash: await hashPassword(PASSWORD) },
        });
        await prisma.user.create({
            data: { email: "eve@links.test", passwordHash: await hashPassword(PASSWORD) },
        });

        const eve = await app.inject({
            method: "POST",
            url: `/api/invitations/${token}/accept`,
            headers: { cookie: await signIn(app, "eve@links.test") },
        });
        const bob = await app.inject({
            method: "POST",
            url: `/api/invitations/${token}/accept`,
            headers: { cookie: await signIn(app, "bob@links.test") },
        });
        const again = await app.inject({
            method: "POST",
            url: `/api/invitations/${token}/signup`,
            payload: { password: PASSWORD },
        });

        expect(eve.statusCode).toBe(403);
        expect(eve.json()).toMatchObject({ email: "bob@links.test" });
        expect(bob.statusCode).toBe(200);
        expect(again.statusCode).toBe(410);
    });

    it("renews and revokes for an admin", async () => {
        const accountId = await seed();
        const app = buildTestApp();
        const { cookie, response } = await invite(app, accountId);
        const id = response.json().invitation.id;

        const renewed = await app.inject({
            method: "POST",
            url: `/api/accounts/${accountId}/invitations/${id}/renew`,
            headers: { cookie },
        });
        const newId = renewed.json().invitation.id;
        const revoked = await app.inject({
            method: "DELETE",
            url: `/api/accounts/${accountId}/invitations/${newId}`,
            headers: { cookie },
        });

        expect(renewed.statusCode).toBe(200);
        expect(renewed.json().link).toContain("/invitations/");
        expect(revoked.statusCode).toBe(204);
    });
});

describe("inviting outside the domain", () => {
    it("asks for confirmation before inviting an address outside every verified domain", async () => {
        const accountId = await seed();
        await prisma.accountDomain.create({
            data: {
                accountId,
                domain: "links.test",
                status: "verified",
                method: "dns",
                dnsToken: "t",
            },
        });
        const app = buildTestApp();
        const cookie = await signIn(app, "admin@links.test");
        const url = `/api/accounts/${accountId}/invitations`;

        const inside = await app.inject({
            method: "POST",
            url,
            headers: { cookie },
            payload: {
                email: "bob@eng.links.test",
                role: "read",
                projects: await everyProjectFor(accountId, "read"),
            },
        });
        const outside = await app.inject({
            method: "POST",
            url,
            headers: { cookie },
            payload: {
                email: "eve@gmail.com",
                role: "read",
                projects: await everyProjectFor(accountId, "read"),
            },
        });
        const confirmed = await app.inject({
            method: "POST",
            url,
            headers: { cookie },
            payload: {
                email: "eve@gmail.com",
                role: "read",
                confirmExternal: true,
                projects: await everyProjectFor(accountId, "read"),
            },
        });
        const members = await app.inject({
            method: "GET",
            url: `/api/accounts/${accountId}/members`,
            headers: { cookie },
        });

        expect(inside.statusCode).toBe(201);
        expect(outside.statusCode).toBe(409);
        expect(outside.json()).toMatchObject({ external: true, domains: ["links.test"] });
        expect(confirmed.statusCode).toBe(201);
        expect(
            members
                .json()
                .invitations.map((invitation: { email: string; external: boolean }) => [
                    invitation.email,
                    invitation.external,
                ]),
        ).toEqual([
            ["bob@eng.links.test", false],
            ["eve@gmail.com", true],
        ]);
    });
});

describe("recording what was emailed", () => {
    it("stamps a link the provider took, and leaves one it did not unstamped", async () => {
        const accountId = await seed();
        const sentApp = buildTestApp();
        await invite(sentApp, accountId, "took@links.test");
        const failing = buildTestApp(async () => {
            throw new Error("smtp down");
        });
        await invite(failing, accountId, "refused@links.test");

        const took = await prisma.invitation.findFirstOrThrow({
            where: { email: "took@links.test" },
        });
        const refused = await prisma.invitation.findFirstOrThrow({
            where: { email: "refused@links.test" },
        });
        expect(took.emailedAt).not.toBeNull();
        expect(refused.emailedAt).toBeNull();
    });
});
