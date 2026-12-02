import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { hashPassword } from "./auth.ts";
import { ensureSetupCode, setupCodeMessage } from "./invites.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// A fresh self-hosted copy has no login. Its first is made with the setup code
// the server prints to its log, and becomes the operator; after that, signup
// is closed and people join by invitation. Whether a login exists is injected,
// because the shared test database always has some.

const DOMAIN = "@self-hosted-signup.test";
let noLogin = true;
const loginExists = async () => !noLogin;
const app = buildApp({ sendMail: async () => "sent", loginExists });

const signup = (email: string, inviteCode?: string) =>
    app.inject({
        method: "POST",
        url: "/api/signup",
        payload: {
            email: `${email}${DOMAIN}`,
            password: "a-long-enough-password",
            accountName: "vitest-self-hosted-signup",
            inviteCode,
        },
    });

async function cleanUp() {
    await prisma.inviteCode.deleteMany({ where: { code: { startsWith: "SETUP-" } } });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: "vitest-self-hosted-signup" } });
}

beforeAll(cleanUp);
beforeEach(async () => {
    await cleanUp();
    noLogin = true;
    process.env.EDITION = "";
});
afterEach(() => {
    process.env.EDITION = "hosted";
    delete process.env.SIGNUP;
});
afterAll(async () => {
    await cleanUp();
    await app.close();
});

describe("a fresh self-hosted copy", () => {
    it("asks for the setup code", async () => {
        expect((await app.inject({ method: "GET", url: "/api/signup" })).json()).toEqual({
            gate: "setup",
            inviteRequired: true,
        });
    });

    it("prints the same setup code until someone uses it", async () => {
        const code = await ensureSetupCode(loginExists);
        expect(code).toMatch(/^SETUP-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
        expect(await ensureSetupCode(loginExists)).toBe(code);
    });

    // Whoever holds the setup code read it on the server, so the address needs
    // no email to prove it: a copy with no mail provider yet can still invite.
    it("counts the operator's address as confirmed", async () => {
        const code = (await ensureSetupCode(loginExists))!;
        expect((await signup("confirmed", code)).statusCode).toBe(201);
        const operator = await prisma.user.findUniqueOrThrow({
            where: { email: `confirmed${DOMAIN}` },
        });
        expect(operator.emailConfirmedAt).not.toBeNull();
    });

    it("the setup code makes exactly one operator", async () => {
        const code = (await ensureSetupCode(loginExists))!;
        const first = await signup("first", code);
        expect(first.statusCode).toBe(201);
        expect(
            (await prisma.user.findUniqueOrThrow({ where: { email: `first${DOMAIN}` } }))
                .isOperator,
        ).toBe(true);

        noLogin = false;
        const second = await signup("second", code);
        expect(second.statusCode).toBe(403);
        expect(second.json().error).toContain("closed");
        expect(await ensureSetupCode(loginExists)).toBeNull();
    });

    it("lets exactly one of two racing signups use the setup code", async () => {
        const code = (await ensureSetupCode(loginExists))!;
        const [a, b] = await Promise.all([signup("race-a", code), signup("race-b", code)]);
        expect([a.statusCode, b.statusCode].sort()).toEqual([201, 403]);
        expect(await prisma.user.count({ where: { email: { endsWith: DOMAIN } } })).toBe(1);
        expect(
            await prisma.user.count({ where: { email: { endsWith: DOMAIN }, isOperator: true } }),
        ).toBe(1);
    });

    // A setup-code signup writes its account, its login (already the operator)
    // and the spent code in one transaction. Written one by one, a wrong code's
    // login would exist, committed, until it was deleted again: long enough for
    // the real holder to be told signup is closed, and for good if the delete
    // failed.
    it("writes nothing outside one transaction, right code or wrong", async () => {
        const code = (await ensureSetupCode(loginExists))!;
        const create = vi.spyOn(prisma.user, "create");
        const update = vi.spyOn(prisma.user, "update");
        try {
            expect((await signup("wrong-tx", "SETUP-AAAA-BBBB")).statusCode).toBe(403);
            expect((await signup("right-tx", code)).statusCode).toBe(201);
            expect(create).not.toHaveBeenCalled();
            expect(update).not.toHaveBeenCalled();
        } finally {
            create.mockRestore();
            update.mockRestore();
        }
        expect(
            (await prisma.user.findUniqueOrThrow({ where: { email: `right-tx${DOMAIN}` } }))
                .isOperator,
        ).toBe(true);
        expect(await prisma.user.count({ where: { email: `wrong-tx${DOMAIN}` } })).toBe(0);
    });

    it("refuses a signup with no code, or the wrong one", async () => {
        await ensureSetupCode(loginExists);
        expect((await signup("nocode")).statusCode).toBe(400);
        const wrong = await signup("wrong", "SETUP-AAAA-BBBB");
        expect(wrong.statusCode).toBe(403);
        expect(wrong.json().error).toContain("setup code");
        expect(await prisma.user.count({ where: { email: { endsWith: DOMAIN } } })).toBe(0);
    });

    it("does not take an ordinary invite code for the setup code", async () => {
        const [code] = await prisma.$transaction([
            prisma.inviteCode.create({ data: { code: "SELF-HOST-TEST" } }),
        ]);
        try {
            expect((await signup("invited", code.code)).statusCode).toBe(403);
        } finally {
            await prisma.inviteCode.deleteMany({ where: { code: "SELF-HOST-TEST" } });
        }
    });

    it("ignores SIGNUP=open", async () => {
        process.env.SIGNUP = "open";
        expect((await app.inject({ method: "GET", url: "/api/signup" })).json().gate).toBe("setup");
    });
});

describe("a self-hosted copy with a login", () => {
    it("is closed to signup", async () => {
        noLogin = false;
        expect((await app.inject({ method: "GET", url: "/api/signup" })).json()).toEqual({
            gate: "closed",
            inviteRequired: false,
        });
        const response = await signup("late");
        expect(response.statusCode).toBe(403);
        expect(response.json().error).toContain("invitation");
    });

    it("mints no setup code", async () => {
        noLogin = false;
        expect(await ensureSetupCode(loginExists)).toBeNull();
    });

    it("has no invite codes for an operator to mint", async () => {
        noLogin = false;
        await prisma.user.create({
            data: {
                email: `op${DOMAIN}`,
                passwordHash: await hashPassword("a-long-enough-password"),
                isOperator: true,
            },
        });
        const cookie = (
            await injectSignIn(app, {
                payload: { email: `op${DOMAIN}`, password: "a-long-enough-password" },
            })
        ).headers["set-cookie"] as string;
        const routes = [
            ["GET", "/api/admin/invites"],
            ["POST", "/api/admin/invites"],
            ["DELETE", "/api/admin/invites/ABCD-EFGH"],
        ] as const;
        for (const [method, url] of routes)
            expect(
                (await app.inject({ method, url, headers: { cookie }, payload: { count: 1 } }))
                    .statusCode,
                url,
            ).toBe(404);
    });
});

describe("analyticstrend.com", () => {
    it("keeps the invite and open gates", async () => {
        process.env.EDITION = "hosted";
        expect((await app.inject({ method: "GET", url: "/api/signup" })).json()).toEqual({
            gate: "invite",
            inviteRequired: true,
        });
        process.env.SIGNUP = "open";
        expect((await app.inject({ method: "GET", url: "/api/signup" })).json()).toEqual({
            gate: "open",
            inviteRequired: false,
        });
        expect(await ensureSetupCode(loginExists)).toBeNull();
    });
});

describe("the setup code's line in the log", () => {
    it("names the signup address once, whatever APP_URL ends with", () => {
        expect(setupCodeMessage("https://analytics.example.org/", "SETUP-ABCD-EFGH")).toBe(
            "No login yet. Sign up at https://analytics.example.org/signup with the setup code SETUP-ABCD-EFGH.",
        );
    });
});
