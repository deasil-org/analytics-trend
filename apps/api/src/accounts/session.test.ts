import bcrypt from "bcryptjs";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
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

// Each guess costs a quarter-second of bcrypt in the one API process that also
// collects every customer's events, and a right password answers differently
// from a wrong one. So failed attempts are limited per email and per address,
// and an unknown email costs a guess as much as a known one.
describe("POST /api/login, guessed at", () => {
    it("refuses an email after 10 failed attempts, even with the right password", async () => {
        const app = buildTestApp();
        for (let i = 0; i < 10; i += 1)
            expect((await loginOn(app, EMAIL, `wrong-${i}-password`)).statusCode).toBe(401);
        const refused = await loginOn(app);
        expect(refused.statusCode).toBe(429);
        expect(Number(refused.headers["retry-after"])).toBeGreaterThan(0);
    });

    it("refuses an address after 30 failed attempts, whatever the email", async () => {
        const app = buildTestApp();
        const from = (remoteAddress: string, email: string) =>
            app.inject({
                method: "POST",
                url: "/api/login",
                remoteAddress,
                payload: { email, password: "not-the-password" },
            });
        for (let i = 0; i < 30; i += 1)
            expect((await from("203.0.113.9", `guess-${i}@session.test`)).statusCode).toBe(401);
        expect((await from("203.0.113.9", "another@session.test")).statusCode).toBe(429);
        expect((await from("198.51.100.2", "another@session.test")).statusCode).toBe(401);
    });

    it("compares a password for an unknown email too, so timing tells nothing", async () => {
        const compare = vi.spyOn(bcrypt, "compare");
        try {
            await loginOn(buildTestApp(), "nobody@session.test", PASSWORD);
            expect(compare).toHaveBeenCalledTimes(1);
        } finally {
            compare.mockRestore();
        }
    });
});

// The session cookie is sealed, not stored, so signing out cannot end a copy
// of it. Each request renews it, so a copy kept in use would last for ever:
// a session ends 24 hours after its sign-in, whatever renewed it since.
describe("a session's age", () => {
    it("ends 24 hours after the sign-in, even when renewed in between", async () => {
        vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-01T09:00:00Z") });
        try {
            const app = buildTestApp();
            const signedIn = await injectSignIn(app, {
                payload: { email: EMAIL, password: PASSWORD },
            });
            const me = (cookie: string) =>
                app.inject({ method: "GET", url: "/api/me", headers: { cookie } });
            const first = String(signedIn.headers["set-cookie"]).split(";")[0]!;
            const accountId = (await me(first)).json().account.id as string;

            vi.setSystemTime(new Date("2026-12-02T08:00:00Z"));
            const renewed = await app.inject({
                method: "POST",
                url: "/api/session/account",
                headers: { cookie: first },
                payload: { accountId },
            });
            const second = String(renewed.headers["set-cookie"]).split(";")[0]!;
            expect((await me(second)).statusCode).toBe(200);

            vi.setSystemTime(new Date("2026-12-02T09:30:00Z"));
            expect((await me(second)).statusCode).toBe(401);
        } finally {
            vi.useRealTimers();
        }
    });
});
