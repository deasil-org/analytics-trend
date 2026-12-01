import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { hashPassword } from "./auth.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// Deleting a login: the person themselves, or the
// operator, never while the login is an account's only admin.

const DOMAIN = "@delete-login.test";
const PREFIX = "vitest-delete-login";
const PASSWORD = "a-long-enough-password";
const app = buildApp({ sendMail: async () => "sent" });

async function login(email: string): Promise<string> {
    const response = await injectSignIn(app, { payload: { email, password: PASSWORD } });
    return response.headers["set-cookie"] as string;
}

async function person(name: string, isOperator = false) {
    return prisma.user.create({
        data: { email: `${name}${DOMAIN}`, passwordHash: await hashPassword(PASSWORD), isOperator },
    });
}

async function account(name: string, members: [string, "admin" | "write" | "read"][]) {
    return prisma.account.create({
        data: {
            name: `${PREFIX}-${name}`,
            memberships: { create: members.map(([userId, role]) => ({ userId, role })) },
        },
    });
}

const deleteMe = (cookie: string, confirmEmail: string) =>
    app.inject({
        method: "DELETE",
        url: "/api/me",
        headers: { cookie },
        payload: { confirmEmail },
    });

beforeEach(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: PREFIX } } });
});
afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: PREFIX } } });
    await app.close();
    await prisma.$disconnect();
});

describe("DELETE /api/me", () => {
    it("deletes a member's login and leaves the account, which has another admin", async () => {
        const owner = await person("owner");
        const member = await person("member");
        const shared = await account("shared", [
            [owner.id, "admin"],
            [member.id, "write"],
        ]);
        const cookie = await login(`member${DOMAIN}`);
        expect((await deleteMe(cookie, ` MEMBER${DOMAIN} `)).statusCode).toBe(204);
        expect(await prisma.user.findUnique({ where: { id: member.id } })).toBeNull();
        expect(await prisma.account.findUnique({ where: { id: shared.id } })).not.toBeNull();
        // The cookie it still holds signs nobody in.
        expect(
            (await app.inject({ method: "GET", url: "/api/me", headers: { cookie } })).statusCode,
        ).toBe(401);
    });

    it("refuses the only admin of an account others use, naming it", async () => {
        const owner = await person("owner");
        const member = await person("member");
        const shared = await account("shared", [
            [owner.id, "admin"],
            [member.id, "write"],
        ]);
        const response = await deleteMe(await login(`owner${DOMAIN}`), `owner${DOMAIN}`);
        expect(response.statusCode).toBe(409);
        expect(response.json()).toEqual({
            error: "Delete these accounts first: you are their only admin",
            accounts: [{ id: shared.id, name: `${PREFIX}-shared` }],
        });
    });

    it("refuses the only admin of an account that is theirs alone, too", async () => {
        const solo = await person("solo");
        const own = await account("own", [[solo.id, "admin"]]);
        const response = await deleteMe(await login(`solo${DOMAIN}`), `solo${DOMAIN}`);
        expect(response.json().accounts).toEqual([{ id: own.id, name: `${PREFIX}-own` }]);
    });

    it("goes through once another member is made an admin", async () => {
        const owner = await person("owner");
        const member = await person("member");
        await account("shared", [
            [owner.id, "admin"],
            [member.id, "admin"],
        ]);
        expect((await deleteMe(await login(`owner${DOMAIN}`), `owner${DOMAIN}`)).statusCode).toBe(
            204,
        );
    });

    it("asks for the email typed exactly", async () => {
        await person("typo");
        const response = await deleteMe(
            await login(`typo${DOMAIN}`),
            "someone-else@delete-login.test",
        );
        expect(response.json()).toEqual({ error: "Type your email exactly to delete your login" });
        expect(response.statusCode).toBe(400);
    });
});

describe("DELETE /api/admin/logins/:id", () => {
    it("lets the operator delete a login, under the same rule", async () => {
        await person("operator", true);
        const owner = await person("owner");
        const member = await person("member");
        await account("shared", [
            [owner.id, "admin"],
            [member.id, "read"],
        ]);
        const cookie = await login(`operator${DOMAIN}`);
        expect(
            (
                await app.inject({
                    method: "DELETE",
                    url: `/api/admin/logins/${owner.id}`,
                    headers: { cookie },
                })
            ).statusCode,
        ).toBe(409);
        expect(
            (
                await app.inject({
                    method: "DELETE",
                    url: `/api/admin/logins/${member.id}`,
                    headers: { cookie },
                })
            ).statusCode,
        ).toBe(204);
        expect(await prisma.user.findUnique({ where: { id: member.id } })).toBeNull();
    });

    it("is a 404 to a customer", async () => {
        const customer = await person("customer");
        const other = await person("other");
        const response = await app.inject({
            method: "DELETE",
            url: `/api/admin/logins/${other.id}`,
            headers: { cookie: await login(`customer${DOMAIN}`) },
        });
        expect(response.statusCode).toBe(404);
        expect(await prisma.user.findUnique({ where: { id: customer.id } })).not.toBeNull();
    });
});
