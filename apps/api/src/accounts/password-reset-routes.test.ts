import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { hashPassword } from "./auth.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

const ACCOUNT = "vitest-reset-routes";
const EMAIL = "owner@reset-routes.test";
const OLD_PASSWORD = "the-original-password";
const NEW_PASSWORD = "a-brand-new-password";

const apps: ReturnType<typeof buildApp>[] = [];
const outbox: Mail[] = [];

function buildTestApp() {
    const app = buildApp({ sendMail: async (mail) => (outbox.push(mail), "sent" as const) });
    apps.push(app);
    return app;
}

async function clean() {
    outbox.length = 0;
    // Logins no longer go with their account, so they are cleaned up by address.
    await prisma.user.deleteMany({ where: { email: { endsWith: "@reset-routes.test" } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function seedUser() {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    await prisma.user.create({
        data: {
            email: EMAIL,
            passwordHash: await hashPassword(OLD_PASSWORD),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
}

function post(app: ReturnType<typeof buildApp>, url: string, payload: unknown, cookie?: string) {
    return app.inject({
        method: "POST",
        url,
        headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
        payload: payload as Record<string, unknown>,
    });
}

// The raw Set-Cookie header, as session.test.ts uses it. inject's parsed
// `cookies` array URL-decodes the value, and the decoded form is no longer the
// ciphertext the session plugin issued, so it authenticates nobody.
function sessionCookie(response: { headers: Record<string, unknown> }): string {
    const header = response.headers["set-cookie"];
    if (typeof header !== "string") throw new Error("no session cookie");
    return header;
}

// The route deliberately does not wait for the email, so a test has to.
async function nextMail(): Promise<Mail> {
    for (let attempt = 0; attempt < 100; attempt += 1) {
        if (outbox[0]) return outbox[0];
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error("no reset email was sent");
}

function tokenIn(mail: Mail): string {
    const token = mail.text.match(/token=([A-Za-z0-9_-]+)/)?.[1];
    if (!token) throw new Error("no token in the email");
    return token;
}

describe("POST /api/password-reset", () => {
    it("answers an address with an account and one without identically", async () => {
        // Any difference in status or body turns this public form into a way to
        // ask which addresses are customers here.
        await seedUser();
        const app = buildTestApp();

        const known = await post(app, "/api/password-reset", { email: EMAIL });
        const unknown = await post(app, "/api/password-reset", {
            email: "nobody@reset-routes.test",
        });

        expect(known.statusCode).toBe(202);
        expect(unknown.statusCode).toBe(known.statusCode);
        expect(unknown.body).toBe(known.body);
    });

    it("emails a link when the address has an account", async () => {
        await seedUser();

        await post(buildTestApp(), "/api/password-reset", { email: EMAIL });

        const mail = await nextMail();
        expect(mail.to).toBe(EMAIL);
        expect(mail.text).toMatch(/\/reset-password\?token=/);
    });

    it("asks for an address when none was given", async () => {
        const response = await post(buildTestApp(), "/api/password-reset", {});

        expect(response.statusCode).toBe(400);
    });
});

describe("POST /api/password-reset/confirm", () => {
    it("replaces the password: the new one signs in and the old one does not", async () => {
        await seedUser();
        const app = buildTestApp();
        await post(app, "/api/password-reset", { email: EMAIL });
        const token = tokenIn(await nextMail());

        const reset = await post(app, "/api/password-reset/confirm", {
            token,
            password: NEW_PASSWORD,
        });
        expect(reset.statusCode).toBe(204);

        const withNew = await post(app, "/api/login", { email: EMAIL, password: NEW_PASSWORD });
        const withOld = await post(app, "/api/login", { email: EMAIL, password: OLD_PASSWORD });
        expect(withNew.statusCode).toBe(200);
        expect(withOld.statusCode).toBe(401);
    });

    it("signs out every session that began before the reset", async () => {
        // The reason people reset a password is often that someone else has it.
        // Their session has to end too, not just their ability to sign in again.
        await seedUser();
        const app = buildTestApp();
        const login = await injectSignIn(app, {
            payload: { email: EMAIL, password: OLD_PASSWORD },
        });
        const oldSession = sessionCookie(login);

        const before = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: oldSession },
        });
        expect(before.statusCode).toBe(200);

        await post(app, "/api/password-reset", { email: EMAIL });
        await post(app, "/api/password-reset/confirm", {
            token: tokenIn(await nextMail()),
            password: NEW_PASSWORD,
        });

        const after = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: oldSession },
        });
        expect(after.statusCode).toBe(401);
    });

    it("lets a session that signs in after the reset stay signed in", async () => {
        await seedUser();
        const app = buildTestApp();
        await post(app, "/api/password-reset", { email: EMAIL });
        await post(app, "/api/password-reset/confirm", {
            token: tokenIn(await nextMail()),
            password: NEW_PASSWORD,
        });

        // passwordChangedAt and the new session's authAt can land in the same
        // millisecond on a fast machine; the comparison must not refuse that.
        const login = await injectSignIn(app, {
            payload: { email: EMAIL, password: NEW_PASSWORD },
        });
        const me = await app.inject({
            method: "GET",
            url: "/api/me",
            headers: { cookie: sessionCookie(login) },
        });

        expect(me.statusCode).toBe(200);
    });

    it("gives one message for every kind of dead link", async () => {
        const response = await post(buildTestApp(), "/api/password-reset/confirm", {
            token: "not-a-real-token",
            password: NEW_PASSWORD,
        });

        expect(response.statusCode).toBe(400);
        expect(response.json().error).toMatch(/expired or has already been used/i);
    });

    it("names the length rule when the new password is too short", async () => {
        await seedUser();
        const app = buildTestApp();
        await post(app, "/api/password-reset", { email: EMAIL });

        const response = await post(app, "/api/password-reset/confirm", {
            token: tokenIn(await nextMail()),
            password: "short",
        });

        expect(response.statusCode).toBe(400);
        expect(response.json().error).toMatch(/at least 12 characters/i);
    });
});
