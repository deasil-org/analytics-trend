import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { hashPassword } from "./auth.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

const EMAIL = "member@session.test";
const PASSWORD = "a-long-enough-password";

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@session.test" } } });
    await prisma.account.deleteMany({ where: { name: "vitest-session" } });
}

beforeEach(async () => {
    await clean();
    const account = await prisma.account.create({ data: { name: "vitest-session" } });
    await prisma.user.create({
        data: {
            email: EMAIL,
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
});

afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

function loginOn(app: ReturnType<typeof buildApp>, email = EMAIL, password = PASSWORD) {
    return app.inject({
        method: "POST",
        url: "/api/login",
        headers: { "content-type": "application/json" },
        payload: { email, password },
    });
}

describe("POST /api/login", () => {
    it("accepts the right password and sets a session cookie", async () => {
        const response = await loginOn(buildTestApp());

        expect(response.statusCode).toBe(200);
        expect(response.headers["set-cookie"]).toBeDefined();
    });

    it("rejects the wrong password", async () => {
        const response = await loginOn(buildTestApp(), EMAIL, "not-the-password");

        expect(response.statusCode).toBe(401);
    });

    it("gives the same answer for an unknown email as for a wrong password", async () => {
        const unknown = await loginOn(buildTestApp(), "nobody@session.test", PASSWORD);
        const wrong = await loginOn(buildTestApp(), EMAIL, "not-the-password");

        // Distinguishing the two turns the sign-in form into a directory of which
        // email addresses hold accounts here.
        expect(unknown.statusCode).toBe(wrong.statusCode);
        expect(unknown.json()).toEqual(wrong.json());
    });
});

describe("GET /api/me", () => {
    it("returns the signed-in user and account, without the password hash", async () => {
        const app = buildTestApp();
        const loggedIn = await injectSignIn(app, { payload: { email: EMAIL, password: PASSWORD } });

        const response = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: loggedIn.headers["set-cookie"] as string },
        });

        expect(response.statusCode).toBe(200);
        expect(response.json().email).toBe(EMAIL);
        expect(response.json().account).toMatchObject({ name: "vitest-session", role: "admin" });
        expect(response.json().accounts).toHaveLength(1);
        expect(response.json().passwordHash).toBeUndefined();
    });

    it("401s without a session", async () => {
        const response = await buildTestApp().inject({ method: "GET", url: "/api/me" });

        expect(response.statusCode).toBe(401);
    });

    it("401s for a session whose user has since been deleted", async () => {
        const app = buildTestApp();
        const loggedIn = await loginOn(app);
        await prisma.user.deleteMany({ where: { email: EMAIL } });

        // A cookie outliving its user must not authenticate anybody. This is the
        // path a deleted account takes, and it has to fail closed.
        const response = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: loggedIn.headers["set-cookie"] as string },
        });

        expect(response.statusCode).toBe(401);
    });
});

describe("POST /api/logout", () => {
    it("ends the session", async () => {
        const app = buildTestApp();
        const loggedIn = await loginOn(app);
        const loggedOut = await app.inject({
            method: "POST",
            url: "/api/logout",
            headers: { cookie: loggedIn.headers["set-cookie"] as string },
        });

        const after = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: loggedOut.headers["set-cookie"] as string },
        });

        expect(after.statusCode).toBe(401);
    });
});
