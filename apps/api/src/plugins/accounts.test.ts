import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp, type AppOptions } from "../app.ts";
import { prisma } from "../db.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";
import { type Calls, testPlugin } from "./test-plugin.ts";

// Plug-ins hear of an account made, and of one about to be deleted, which
// they can hold back. Neither ever leaves an account half made or half gone.

const DOMAIN = "@plugin-accounts.test";
const NAME = "vitest-plugin-accounts";
const apps: ReturnType<typeof buildApp>[] = [];
const appWith = (options: AppOptions) => {
    const app = buildApp({ sendMail: async () => "sent", ...options });
    apps.push(app);
    return app;
};
const boom = async () => {
    throw new Error("boom");
};

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: NAME } } });
}
const signup = process.env.SIGNUP;
beforeEach(async () => {
    process.env.SIGNUP = "open";
    await clean();
});
afterEach(() => {
    process.env.SIGNUP = signup;
});
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function admin(name: string, locale = "en") {
    const account = await prisma.account.create({ data: { name: `${NAME} ${name}` } });
    await prisma.user.create({
        data: {
            email: `${name}${DOMAIN}`,
            passwordHash: await hashPassword("a-long-enough-password"),
            emailConfirmedAt: new Date(),
            locale,
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    await prisma.project.create({
        data: {
            name: "Site",
            kind: "web",
            writeKey: `wk_plugin_accounts_${account.id}`,
            accountId: account.id,
        },
    });
    return account;
}
async function session(app: ReturnType<typeof buildApp>, name: string) {
    const response = await injectSignIn(app, {
        headers: { "content-type": "application/json" },
        payload: { email: `${name}${DOMAIN}`, password: "a-long-enough-password" },
    });
    return response.headers["set-cookie"] as string;
}
const signUp = (app: ReturnType<typeof buildApp>, name: string) =>
    app.inject({
        method: "POST",
        url: "/api/signup",
        payload: {
            email: `${name}${DOMAIN}`,
            accountName: `${NAME} ${name}`,
            password: "a-long-enough-password",
        },
    });

describe("an account made", () => {
    it("is told to the plug-in at sign-up", async () => {
        const calls: Calls = {};
        const response = await signUp(appWith({ plugins: [testPlugin(calls)] }), "new");
        expect(response.statusCode).toBeLessThan(300);
        const account = await prisma.account.findFirstOrThrow({ where: { name: `${NAME} new` } });
        expect(calls.onAccountCreated).toEqual([
            { id: account.id, name: account.name, createdAt: account.createdAt },
        ]);
    });

    it("is told when a signed-in login makes another", async () => {
        await admin("maker");
        const calls: Calls = {};
        const app = appWith({ plugins: [testPlugin(calls)] });
        const response = await app.inject({
            method: "POST",
            url: "/api/accounts",
            headers: { cookie: await session(app, "maker") },
            payload: { name: `${NAME} second` },
        });
        expect(response.statusCode).toBe(201);
        expect(calls.onAccountCreated).toEqual([
            expect.objectContaining({ id: response.json().id, name: `${NAME} second` }),
        ]);
    });

    it("stands, and sign-up answers as usual, when the plug-in throws", async () => {
        const quiet = await signUp(appWith({}), "plain");
        const loud = await signUp(
            appWith({ plugins: [testPlugin({}, { onAccountCreated: boom })] }),
            "loud",
        );
        expect(loud.statusCode).toBe(quiet.statusCode);
        expect(await prisma.account.count({ where: { name: `${NAME} loud` } })).toBe(1);
    });
});

describe("an account deleted", () => {
    const remove = async (
        app: ReturnType<typeof buildApp>,
        name: string,
        id: string,
        confirmName: string,
    ) =>
        app.inject({
            method: "DELETE",
            url: `/api/accounts/${id}`,
            headers: { cookie: await session(app, name) },
            payload: { confirmName },
        });

    it("is told to the plug-in while the account still exists", async () => {
        const account = await admin("leaving");
        const found: boolean[] = [];
        const app = appWith({
            plugins: [
                testPlugin(
                    {},
                    {
                        onAccountDeleted: async (id) => {
                            found.push((await prisma.account.count({ where: { id } })) === 1);
                        },
                    },
                ),
            ],
        });
        expect((await remove(app, "leaving", account.id, account.name)).statusCode).toBe(204);
        expect(found).toEqual([true]);
        expect(await prisma.account.count({ where: { id: account.id } })).toBe(0);
    });

    it("stops, removing nothing, when the plug-in can't let it go, and says so in the login's language", async () => {
        const account = await admin("held", "fr");
        const app = appWith({ plugins: [testPlugin({}, { onAccountDeleted: boom })] });
        const response = await remove(app, "held", account.id, account.name);
        expect(response.statusCode).toBe(503);
        expect(response.json().error).toBe(
            "Le compte n’a pas pu être supprimé pour le moment. Rien n’a été retiré. Réessayez dans quelques minutes.",
        );
        expect(await prisma.account.count({ where: { id: account.id } })).toBe(1);
        expect(await prisma.project.count({ where: { accountId: account.id } })).toBe(1);
        expect(await prisma.membership.count({ where: { accountId: account.id } })).toBe(1);
    });

    it("asks no plug-in when the name typed is wrong", async () => {
        const account = await admin("typo");
        const calls: Calls = {};
        const app = appWith({ plugins: [testPlugin(calls)] });
        expect((await remove(app, "typo", account.id, "not the name")).statusCode).toBe(400);
        expect(calls.onAccountDeleted).toBeUndefined();
    });
});
