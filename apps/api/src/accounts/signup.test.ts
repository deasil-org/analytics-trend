import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { createInviteCodes } from "./invites.ts";

const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

// Codes this file created. The InviteCode table is shared with
// invites.test.ts, which vitest runs in parallel, so wiping the table would
// throw away that file's fixtures mid-run. Codes are random, so there is no
// prefix to filter on and tracking them is the only way to scope cleanup.
const created: string[] = [];

async function mint(count: number): Promise<string[]> {
    const codes = await createInviteCodes(count);
    created.push(...codes);
    return codes;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@signup.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-signup" } } });
}

beforeEach(clean);

afterAll(async () => {
    await clean();
    await prisma.inviteCode.deleteMany({ where: { code: { in: created } } });
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

function signup(body: Record<string, unknown>) {
    return buildTestApp().inject({
        method: "POST",
        url: "/api/signup",
        headers: { "content-type": "application/json" },
        payload: body,
    });
}

describe("POST /api/signup", () => {
    it("starts the account on the browser's zone, or UTC when it is not one", async () => {
        const [first, second] = await mint(2);
        const good = await signup({
            inviteCode: first,
            email: "tz@signup.test",
            accountName: "vitest-signup-tz",
            password: "a-long-enough-password",
            timeZone: "America/Toronto",
        });
        const bad = await signup({
            inviteCode: second,
            email: "tz2@signup.test",
            accountName: "vitest-signup-tz2",
            password: "a-long-enough-password",
            timeZone: "",
        });
        const zoneOf = async (id: string) =>
            (await prisma.account.findUnique({ where: { id } }))?.timeZone;
        expect(await zoneOf(good.json().accountId)).toBe("America/Toronto");
        expect(await zoneOf(bad.json().accountId)).toBe("UTC");
    });

    it("creates an account and a user for a valid invite code", async () => {
        const [code] = await mint(1);

        const response = await signup({
            inviteCode: code,
            email: "founder@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-acme",
        });

        expect(response.statusCode).toBe(201);
        const user = await prisma.user.findUnique({ where: { email: "founder@signup.test" } });
        expect(user).not.toBeNull();
        expect(user?.isOperator).toBe(false);
        expect(user?.passwordHash).not.toBe("a-long-enough-password");
    });

    it("makes the person who signs up the admin of their new account", async () => {
        const [code] = await mint(1);

        const response = await signup({
            inviteCode: code,
            email: "admin@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-admin",
        });

        expect(response.statusCode).toBe(201);
        const membership = await prisma.membership.findFirst({
            where: { user: { email: "admin@signup.test" } },
            select: { role: true, accountId: true },
        });
        expect(membership).toEqual({ role: "admin", accountId: response.json().accountId });
    });

    it("leaves no login behind when the invite code is refused", async () => {
        const response = await signup({
            inviteCode: "NOPE-NOPE",
            email: "refused@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-refused",
        });

        expect(response.statusCode).toBe(403);
        // Logins no longer go with their account, so a refused signup must remove
        // both; a login left behind would block the address from ever signing up.
        expect(
            await prisma.user.findUnique({ where: { email: "refused@signup.test" } }),
        ).toBeNull();
        expect(await prisma.account.count({ where: { name: "vitest-signup-refused" } })).toBe(0);
    });

    it("logs the new user straight in", async () => {
        const [code] = await mint(1);

        const response = await signup({
            inviteCode: code,
            email: "session@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-session",
        });

        // Making someone sign up and then immediately log in with the credentials
        // they typed ten seconds ago is a pointless second step, and the session
        // cookie is what every screen after this depends on.
        expect(response.headers["set-cookie"]).toBeDefined();
    });

    it("spends the invite code", async () => {
        const [code] = await mint(1);

        await signup({
            inviteCode: code,
            email: "first@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-one",
        });
        const second = await signup({
            inviteCode: code,
            email: "second@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-two",
        });

        expect(second.statusCode).toBe(403);
        expect(await prisma.user.findUnique({ where: { email: "second@signup.test" } })).toBeNull();
    });

    it("leaves nothing behind when the invite code is unknown", async () => {
        const response = await signup({
            inviteCode: "ZZZZ-ZZZZ",
            email: "nobody@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-nobody",
        });

        expect(response.statusCode).toBe(403);
        expect(await prisma.account.count({ where: { name: "vitest-signup-nobody" } })).toBe(0);
        expect(await prisma.user.count({ where: { email: "nobody@signup.test" } })).toBe(0);
    });

    it("rejects a duplicate email without spending the code", async () => {
        const [first, second] = await mint(2);

        await signup({
            inviteCode: first,
            email: "taken@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-a",
        });
        const response = await signup({
            inviteCode: second,
            email: "taken@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-b",
        });

        expect(response.statusCode).toBe(409);
        // Burning someone's invite because they mistyped an address they had
        // already used would be an unrecoverable dead end with no self-serve fix.
        const codes = await prisma.inviteCode.findMany({ where: { code: second } });
        expect(codes[0]?.usedBy).toBeNull();
    });

    it("rejects a password that is too short", async () => {
        const [code] = await mint(1);

        const response = await signup({
            inviteCode: code,
            email: "short@signup.test",
            password: "abc",
            accountName: "vitest-signup-short",
        });

        expect(response.statusCode).toBe(400);
        expect(response.json().error).toMatch(/at least 12 characters/);
    });

    it("rejects a missing field rather than storing a partial account", async () => {
        const [code] = await mint(1);

        const response = await signup({
            inviteCode: code,
            email: "",
            password: "",
            accountName: "",
        });

        expect(response.statusCode).toBe(400);
    });

    it("rejects something that is not an email address", async () => {
        const [code] = await mint(1);

        const response = await signup({
            inviteCode: code,
            email: "not-an-address",
            password: "a-long-enough-password",
            accountName: "vitest-signup-bad-email",
        });

        expect(response.statusCode).toBe(400);
    });
});

describe("with signup open", () => {
    const before = process.env.SIGNUP;
    beforeEach(() => {
        process.env.SIGNUP = "open";
    });
    afterEach(() => {
        if (before === undefined) delete process.env.SIGNUP;
        else process.env.SIGNUP = before;
    });

    it("creates an account with no invite code", async () => {
        const response = await signup({
            email: "open@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-open",
        });

        expect(response.statusCode).toBe(201);
        expect(await prisma.user.count({ where: { email: "open@signup.test" } })).toBe(1);
    });

    it("says no code is required", async () => {
        const response = await buildTestApp().inject({ method: "GET", url: "/api/signup" });
        expect(response.json()).toEqual({ gate: "open", inviteRequired: false });
    });

    it("still requires an email and an account name", async () => {
        const response = await signup({
            email: "",
            password: "a-long-enough-password",
            accountName: "",
        });
        expect(response.statusCode).toBe(400);
        expect(response.json().error).toBe("Email and account name are required");
    });
});

describe("with signup by invite code", () => {
    it("requires a code, and says so", async () => {
        const refused = await signup({
            email: "nocode@signup.test",
            password: "a-long-enough-password",
            accountName: "vitest-signup-nocode",
        });
        expect(refused.statusCode).toBe(400);

        const mode = await buildTestApp().inject({ method: "GET", url: "/api/signup" });
        expect(mode.json()).toEqual({ gate: "invite", inviteRequired: true });
    });
});

// The login's language: the language of the page it
// signed up on, which the web sends, and English for anything else.
describe("POST /api/signup and the login's language", () => {
    async function signUpIn(locale: unknown, email: string) {
        const [code] = await mint(1);
        return signup({
            inviteCode: code,
            email,
            accountName: "vitest-signup-locale",
            password: "a-long-enough-password",
            locale,
        });
    }

    it("keeps the language the person signed up in", async () => {
        expect((await signUpIn("de", "de@signup.test")).statusCode).toBe(201);
        expect((await prisma.user.findUnique({ where: { email: "de@signup.test" } }))?.locale).toBe(
            "de",
        );
    });

    it("keeps English when no language, or one it does not speak, is sent", async () => {
        await signUpIn(undefined, "none@signup.test");
        await signUpIn("xx", "xx@signup.test");
        expect(
            (await prisma.user.findUnique({ where: { email: "none@signup.test" } }))?.locale,
        ).toBe("en");
        expect((await prisma.user.findUnique({ where: { email: "xx@signup.test" } }))?.locale).toBe(
            "en",
        );
    });

    it("answers its errors in the page's language", async () => {
        const response = await buildTestApp().inject({
            method: "POST",
            url: "/api/signup",
            headers: { "content-type": "application/json", "accept-language": "fr" },
            payload: {
                email: "not-an-email",
                accountName: "vitest-signup-x",
                password: "a-long-enough-password",
                inviteCode: "X",
            },
        });
        expect(response.statusCode).toBe(400);
        expect(response.json().error).not.toMatch(/does not look like/);
        expect(response.json().error).toMatch(/adresse e-mail/);
    });
});
