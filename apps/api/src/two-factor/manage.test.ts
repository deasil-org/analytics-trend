import { TOTP } from "otpauth";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.ts";
import { hashPassword } from "../accounts/auth.ts";
import { prisma } from "../db.ts";
import { saveFactor } from "./store.ts";

// Trusted browsers and a person's own factor.

const DOMAIN = "@two-factor-manage.test";
const PASSWORD = "correct horse battery";
const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const EMAIL = `pat${DOMAIN}`;
const apps: ReturnType<typeof buildApp>[] = [];
type App = ReturnType<typeof buildApp>;

function buildTestApp() {
    const app = buildApp({ sendMail: async () => "sent" as const });
    apps.push(app);
    return app;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: "vitest-2fa-manage" } });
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

async function login() {
    const account = await prisma.account.create({ data: { name: "vitest-2fa-manage" } });
    const user = await prisma.user.create({
        data: {
            email: EMAIL,
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
    await saveFactor(user.id, SECRET);
    return user;
}

function jar(response: { headers: Record<string, unknown> }, previous = ""): string {
    const cookies = new Map(
        previous
            ? previous
                  .split("; ")
                  .map((pair) => pair.split(/=(.*)/s).slice(0, 2) as [string, string])
            : [],
    );
    const set = response.headers["set-cookie"];
    for (const line of Array.isArray(set) ? set : set ? [String(set)] : []) {
        const [name, value] = line.split(";")[0]!.split(/=(.*)/s);
        cookies.set(name!, value!);
    }
    return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
}

// Signs in with a code, optionally trusting the browser; the cookies after.
async function signIn(app: App, { trust = false, cookie = "", at = Date.now() } = {}) {
    await prisma.user.update({ where: { email: EMAIL }, data: { totpLastStep: null } });
    const password = await app.inject({
        method: "POST",
        url: "/api/login",
        headers: { cookie },
        payload: { email: EMAIL, password: PASSWORD },
    });
    const pending = jar(password, cookie);
    if (password.json().step === "done") return { cookie: pending, step: "done" };
    const done = await app.inject({
        method: "POST",
        url: "/api/login/code",
        headers: { cookie: pending },
        payload: { code: code(SECRET, at), trust },
    });
    return { cookie: jar(done, pending), step: "code" };
}

const me = (app: App, cookie: string) =>
    app.inject({ method: "GET", url: "/api/me", headers: { cookie } });
const post = (app: App, url: string, cookie: string, payload: object = {}) =>
    app.inject({ method: "POST", url, headers: { cookie }, payload });

describe("trusted browsers", () => {
    it("a trusted browser skips the code", async () => {
        await login();
        const app = buildTestApp();
        const first = await signIn(app, { trust: true });
        expect(first.cookie).toContain("analyticstrend_trusted=");

        const again = await signIn(app, { cookie: first.cookie });
        expect(again.step).toBe("done");
        expect((await me(app, again.cookie)).statusCode).toBe(200);
    });

    it("an untrusted browser is asked again", async () => {
        await login();
        const app = buildTestApp();
        const first = await signIn(app);
        expect(first.cookie).not.toContain("analyticstrend_trusted=");
        expect((await signIn(app, { cookie: first.cookie })).step).toBe("code");
    });

    it("trust ends after 30 days", async () => {
        await login();
        const app = buildTestApp();
        const { cookie } = await signIn(app, { trust: true });
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 31 * 86_400_000);
        expect((await signIn(app, { cookie, at: Date.now() })).step).toBe("code");
    });

    it("trust ends after a password change", async () => {
        const user = await login();
        const app = buildTestApp();
        const { cookie } = await signIn(app, { trust: true });
        await prisma.user.update({
            where: { id: user.id },
            data: { passwordChangedAt: new Date(Date.now() + 1000) },
        });
        expect((await signIn(app, { cookie })).step).toBe("code");
    });

    it("trust ends when you forget trusted browsers", async () => {
        await login();
        const app = buildTestApp();
        const { cookie } = await signIn(app, { trust: true });
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 1000);
        expect((await post(app, "/api/two-factor/forget-browsers", cookie)).statusCode).toBe(204);
        vi.setSystemTime(Date.now() + 1000);
        expect((await signIn(app, { cookie, at: Date.now() })).step).toBe("code");
    });
});

describe("your own factor", () => {
    it("says when it was set up and how many recovery codes are left", async () => {
        await login();
        const app = buildTestApp();
        const { cookie } = await signIn(app);
        const status = await app.inject({
            method: "GET",
            url: "/api/two-factor",
            headers: { cookie },
        });
        expect(status.json()).toEqual({
            enabledAt: expect.any(String),
            recoveryCodesLeft: 10,
            waitingReset: null,
        });
    });

    it("new recovery codes need a current code", async () => {
        await login();
        const app = buildTestApp();
        const { cookie } = await signIn(app);
        expect(
            (await post(app, "/api/two-factor/recovery-codes", cookie, { code: "000000" }))
                .statusCode,
        ).toBe(400);

        await prisma.user.update({ where: { email: EMAIL }, data: { totpLastStep: null } });
        const fresh = await post(app, "/api/two-factor/recovery-codes", cookie, { code: code() });
        expect(fresh.json().recoveryCodes).toHaveLength(10);
    });

    it("moving keeps the old app working until the new one is confirmed, then ends other sessions but not this one", async () => {
        await login();
        const app = buildTestApp();
        const other = await signIn(app);
        const here = await signIn(app);

        await prisma.user.update({ where: { email: EMAIL }, data: { totpLastStep: null } });
        const started = await post(app, "/api/two-factor/move", here.cookie, { code: code() });
        const newKey = String(started.json().key).replace(/ /g, "");
        const cookie = jar(started, here.cookie);
        expect(newKey).not.toBe(SECRET);
        expect((await me(app, other.cookie)).statusCode).toBe(200);

        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 1000);
        const confirmed = await post(app, "/api/two-factor/move/confirm", cookie, {
            code: code(newKey),
        });
        expect(confirmed.json().recoveryCodes).toHaveLength(10);
        const after = jar(confirmed, cookie);
        expect((await me(app, after)).statusCode).toBe(200);
        expect((await me(app, other.cookie)).statusCode).toBe(401);
    });
});
