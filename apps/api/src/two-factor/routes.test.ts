import { TOTP } from "otpauth";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.ts";
import { hashPassword } from "../accounts/auth.ts";
import { prisma } from "../db.ts";
import { saveFactor } from "./store.ts";

// Signing in with a password and a code: a correct
// password alone opens nothing; a code, or setup for a login with none,
// finishes the sign-in.

const DOMAIN = "@two-factor-routes.test";
const PASSWORD = "correct horse battery";
const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const apps: ReturnType<typeof buildApp>[] = [];

function buildTestApp() {
    const app = buildApp({ sendMail: async () => "sent" as const });
    apps.push(app);
    return app;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-2fa-routes" } } });
}
beforeEach(clean);
afterEach(() => vi.useRealTimers());
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

const code = (secret = SECRET, at = Date.now()) =>
    new TOTP({ secret, algorithm: "SHA1", digits: 6, period: 30 }).generate({ timestamp: at });
const wrong = (secret = SECRET) => (code(secret) === "000000" ? "111111" : "000000");

async function login(name = "pat", withFactor = true) {
    const account = await prisma.account.create({ data: { name: `vitest-2fa-routes-${name}` } });
    const user = await prisma.user.create({
        data: {
            email: `${name}${DOMAIN}`,
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    if (withFactor) await saveFactor(user.id, SECRET);
    return user;
}

// The cookies an answer set, as the next request's Cookie header.
function cookies(response: { headers: Record<string, unknown> }, previous = ""): string {
    const jar = new Map(
        previous ? previous.split("; ").map((pair) => pair.split("=", 2) as [string, string]) : [],
    );
    const set = response.headers["set-cookie"];
    for (const line of Array.isArray(set) ? set : set ? [String(set)] : []) {
        const [pair] = line.split(";");
        const [name, value] = pair!.split(/=(.*)/s);
        jar.set(name!, value!);
    }
    return [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
}

async function password(app: ReturnType<typeof buildApp>, name = "pat") {
    const response = await app.inject({
        method: "POST",
        url: "/api/login",
        payload: { email: `${name}${DOMAIN}`, password: PASSWORD },
    });
    return { response, cookie: cookies(response) };
}

const me = (app: ReturnType<typeof buildApp>, cookie: string) =>
    app.inject({ method: "GET", url: "/api/me", headers: { cookie } });
const sendCode = (app: ReturnType<typeof buildApp>, cookie: string, payload: object) =>
    app.inject({ method: "POST", url: "/api/login/code", headers: { cookie }, payload });

describe("signing in", () => {
    it("a correct password alone opens nothing", async () => {
        await login();
        const app = buildTestApp();
        const { response, cookie } = await password(app);
        expect(response.json()).toEqual({ step: "code" });
        expect((await me(app, cookie)).statusCode).toBe(401);
    });

    it("names the pending login's email, for a password manager, and nothing without one", async () => {
        await login();
        const app = buildTestApp();
        const { cookie } = await password(app);
        expect(
            (
                await app.inject({ method: "GET", url: "/api/login/pending", headers: { cookie } })
            ).json(),
        ).toEqual({ email: `pat${DOMAIN}` });
        expect((await app.inject({ method: "GET", url: "/api/login/pending" })).statusCode).toBe(
            401,
        );
    });

    it("a correct code finishes the sign-in", async () => {
        await login();
        const app = buildTestApp();
        const { cookie } = await password(app);
        const done = await sendCode(app, cookie, { code: code() });
        expect(done.json()).toEqual({ done: true });
        expect((await me(app, cookies(done, cookie))).statusCode).toBe(200);
    });

    it("a wrong code is refused with the agreed words", async () => {
        await login();
        const app = buildTestApp();
        const { cookie } = await password(app);
        const refused = await sendCode(app, cookie, { code: wrong() });
        expect(refused.statusCode).toBe(400);
        expect(refused.json()).toEqual({
            error: "That code is not right. Codes change every 30 seconds.",
        });
    });

    it("the same code in two tabs works once", async () => {
        await login();
        const app = buildTestApp();
        const first = await password(app);
        const second = await password(app);
        const now = code();
        expect((await sendCode(app, first.cookie, { code: now })).statusCode).toBe(200);
        expect((await sendCode(app, second.cookie, { code: now })).statusCode).toBe(400);
    });

    it("five wrong codes end the pending sign-in", async () => {
        await login();
        const app = buildTestApp();
        let { cookie } = await password(app);
        for (let i = 0; i < 5; i++)
            cookie = cookies(await sendCode(app, cookie, { code: wrong() }), cookie);
        const late = await sendCode(app, cookie, { code: code() });
        expect(late.statusCode).toBe(401);
        expect(late.json()).toEqual({ error: "Sign in again" });
    });

    it("ten wrong codes in an hour lock a login out of codes across sign-ins", async () => {
        await login();
        const app = buildTestApp();
        for (let round = 0; round < 2; round++) {
            let { cookie } = await password(app);
            for (let i = 0; i < 5; i++)
                cookie = cookies(await sendCode(app, cookie, { code: wrong() }), cookie);
        }
        const { cookie } = await password(app);
        const locked = await sendCode(app, cookie, { code: code() });
        expect(locked.statusCode).toBe(429);
        expect(locked.json()).toEqual({ error: "Too many codes. Try again later." });
    });

    it("a recovery code signs in once", async () => {
        const user = await login();
        const [recovery] = await saveFactor(user.id, SECRET);
        const app = buildTestApp();
        const first = await password(app);
        expect((await sendCode(app, first.cookie, { recoveryCode: recovery })).statusCode).toBe(
            200,
        );
        const second = await password(app);
        expect((await sendCode(app, second.cookie, { recoveryCode: recovery })).statusCode).toBe(
            400,
        );
    });

    it("a pending sign-in older than ten minutes is refused", async () => {
        await login();
        const app = buildTestApp();
        const { cookie } = await password(app);
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 11 * 60_000);
        const late = await sendCode(app, cookie, { code: code() });
        expect(late.statusCode).toBe(401);
        expect(late.json()).toEqual({ error: "Sign in again" });
    });
});

describe("setting it up", () => {
    it("a login with no factor is sent to setup, and setup shows the same key twice", async () => {
        await login("pat", false);
        const app = buildTestApp();
        const { response, cookie } = await password(app);
        expect(response.json()).toEqual({ step: "setup" });

        const first = await app.inject({
            method: "GET",
            url: "/api/login/setup",
            headers: { cookie },
        });
        const second = await app.inject({
            method: "GET",
            url: "/api/login/setup",
            headers: { cookie: cookies(first, cookie) },
        });
        expect(first.json().key).toMatch(/^([A-Z2-7]{4} ){7}[A-Z2-7]{4}$/);
        expect(second.json().key).toBe(first.json().key);
        expect(first.json().uri).toContain("issuer=AnalyticsTrend");
        expect(first.json().qrSvg).toMatch(/^<svg/);
    });

    it("setup with a working code returns ten recovery codes and signs in", async () => {
        await login("pat", false);
        const app = buildTestApp();
        const { cookie } = await password(app);
        const shown = await app.inject({
            method: "GET",
            url: "/api/login/setup",
            headers: { cookie },
        });
        const jar = cookies(shown, cookie);
        const key = String(shown.json().key).replace(/ /g, "");

        const refused = await app.inject({
            method: "POST",
            url: "/api/login/setup",
            headers: { cookie: jar },
            payload: { code: wrong(key) },
        });
        expect(refused.statusCode).toBe(400);

        const done = await app.inject({
            method: "POST",
            url: "/api/login/setup",
            headers: { cookie: jar },
            payload: { code: code(key) },
        });
        expect(done.json().recoveryCodes).toHaveLength(10);
        expect((await me(app, cookies(done, jar))).statusCode).toBe(200);
    });

    it("sign-up leads to setup, not a session", async () => {
        const before = process.env.SIGNUP;
        process.env.SIGNUP = "open";
        try {
            const app = buildTestApp();
            const signedUp = await app.inject({
                method: "POST",
                url: "/api/signup",
                payload: {
                    email: `new${DOMAIN}`,
                    accountName: "vitest-2fa-routes-new",
                    password: PASSWORD,
                },
            });
            expect(signedUp.statusCode).toBe(201);
            const cookie = cookies(signedUp);
            expect((await me(app, cookie)).statusCode).toBe(401);
            const shown = await app.inject({
                method: "GET",
                url: "/api/login/setup",
                headers: { cookie },
            });
            expect(shown.statusCode).toBe(200);
        } finally {
            if (before === undefined) delete process.env.SIGNUP;
            else process.env.SIGNUP = before;
        }
    });
});

describe("sessions", () => {
    async function signedIn(app: ReturnType<typeof buildApp>) {
        const { cookie } = await password(app);
        return cookies(await sendCode(app, cookie, { code: code() }), cookie);
    }

    it("a session of a login with no factor is refused", async () => {
        const user = await login();
        const app = buildTestApp();
        const cookie = await signedIn(app);
        await prisma.user.update({
            where: { id: user.id },
            data: { totpSecret: null, totpEnabledAt: null },
        });
        expect((await me(app, cookie)).statusCode).toBe(401);
    });

    it("a session older than secondFactorChangedAt is refused", async () => {
        const user = await login();
        const app = buildTestApp();
        const cookie = await signedIn(app);
        await prisma.user.update({
            where: { id: user.id },
            data: { secondFactorChangedAt: new Date(Date.now() + 1000) },
        });
        expect((await me(app, cookie)).statusCode).toBe(401);
    });
});
