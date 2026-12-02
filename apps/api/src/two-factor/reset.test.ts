import { createHash } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app.ts";
import { hashPassword } from "../accounts/auth.ts";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { factorOf, saveFactor, waitingReset } from "./store.ts";
import { injectSignIn } from "./test-sign-in.ts";

// Resetting a second factor: by an Admin of the
// member's account, by the person after 7 days, or, never said in public, by
// the operator. Each signs the login out and leads it back to setup.

const DOMAIN = "@two-factor-reset.test";
const PASSWORD = "correct horse battery";
const SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const DAY = 86_400_000;
const outbox: Mail[] = [];
const apps: ReturnType<typeof buildApp>[] = [];
type App = ReturnType<typeof buildApp>;

function buildTestApp() {
    const app = buildApp({ sendMail: async (mail) => (outbox.push(mail), "sent" as const) });
    apps.push(app);
    return app;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-2fa-reset" } } });
}
beforeEach(async () => {
    await clean();
    outbox.length = 0;
});
afterEach(() => vi.useRealTimers());
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

const email = (name: string) => `${name}${DOMAIN}`;

// An account with an Admin (ana), a Write member (sam) and, elsewhere, another Admin (zoe).
async function seed() {
    const account = await prisma.account.create({ data: { name: "vitest-2fa-reset" } });
    const elsewhere = await prisma.account.create({ data: { name: "vitest-2fa-reset-other" } });
    const passwordHash = await hashPassword(PASSWORD);
    const make = (name: string, accountId: string, role: string, isOperator = false) =>
        prisma.user.create({
            data: {
                email: email(name),
                passwordHash,
                isOperator,
                memberships: { create: { accountId, role } },
            },
        });
    const ana = await make("ana", account.id, "admin");
    const sam = await make("sam", account.id, "write");
    const zoe = await make("zoe", elsewhere.id, "admin");
    const op = await make("op", elsewhere.id, "read", true);
    for (const user of [ana, sam, zoe, op]) await saveFactor(user.id, SECRET);
    return { account, ana, sam, zoe, op };
}

function cookieOf(response: { headers: Record<string, unknown> }) {
    return String(response.headers["set-cookie"] ?? "").split(";")[0]!;
}
const signIn = async (app: App, name: string) =>
    cookieOf(await injectSignIn(app, { payload: { email: email(name), password: PASSWORD } }));
const password = async (app: App, name: string) =>
    app.inject({
        method: "POST",
        url: "/api/login",
        payload: { email: email(name), password: PASSWORD },
    });
const me = (app: App, cookie: string) =>
    app.inject({ method: "GET", url: "/api/me", headers: { cookie } });

// Mail text without its links, so a token in a URL is not mistaken for a code.
const prose = (mail: Mail) => mail.text.replace(/https?:\/\/\S+/g, "");

describe("an Admin's reset", () => {
    it("signs the member out, sends them to setup, and mails them", async () => {
        const { account, sam } = await seed();
        const app = buildTestApp();
        const samSession = await signIn(app, "sam");
        const anaSession = await signIn(app, "ana");

        const reset = await app.inject({
            method: "POST",
            url: `/api/accounts/${account.id}/members/${sam.id}/two-factor-reset`,
            headers: { cookie: anaSession },
        });
        expect(reset.statusCode).toBe(204);
        expect(await factorOf(sam.id)).toBeNull();
        expect((await me(app, samSession)).statusCode).toBe(401);
        expect((await password(app, "sam")).json()).toEqual({ step: "setup" });
        expect(outbox.find((mail) => mail.to === email("sam"))?.text).toContain("vitest-2fa-reset");
    });

    it("a Write member cannot reset; an Admin of another account cannot; nobody resets themselves here", async () => {
        const { account, ana, sam } = await seed();
        const app = buildTestApp();
        const url = (userId: string) =>
            `/api/accounts/${account.id}/members/${userId}/two-factor-reset`;
        expect(
            (
                await app.inject({
                    method: "POST",
                    url: url(ana.id),
                    headers: { cookie: await signIn(app, "sam") },
                })
            ).statusCode,
        ).toBe(403);
        expect(
            (
                await app.inject({
                    method: "POST",
                    url: url(sam.id),
                    headers: { cookie: await signIn(app, "zoe") },
                })
            ).statusCode,
        ).toBe(404);
        expect(
            (
                await app.inject({
                    method: "POST",
                    url: url(ana.id),
                    headers: { cookie: await signIn(app, "ana") },
                })
            ).statusCode,
        ).toBe(400);
        expect(await factorOf(sam.id)).not.toBeNull();
    });

    // The second factor is the login's, not one account's: removing it, or
    // cancelling a reset the member asked for, also weakens or locks every
    // other account they belong to. So an Admin may do it only when they are an
    // Admin of each of those accounts too.
    it("refuses a member who also belongs to an account the Admin does not administer", async () => {
        const { account, ana, sam } = await seed();
        const other = await prisma.account.findFirstOrThrow({
            where: { name: "vitest-2fa-reset-other" },
        });
        await prisma.membership.create({
            data: { userId: sam.id, accountId: other.id, role: "admin" },
        });
        const app = buildTestApp();
        const anaSession = await signIn(app, "ana");
        const url = `/api/accounts/${account.id}/members/${sam.id}/two-factor-reset`;

        const reset = await app.inject({ method: "POST", url, headers: { cookie: anaSession } });
        expect(reset.statusCode).toBe(409);
        expect(reset.json().error).toContain("sign-in page");
        expect(await factorOf(sam.id)).not.toBeNull();
        const cancel = await app.inject({ method: "DELETE", url, headers: { cookie: anaSession } });
        expect(cancel.statusCode).toBe(409);

        // An Admin of both accounts may.
        await prisma.membership.create({
            data: { userId: ana.id, accountId: other.id, role: "admin" },
        });
        const allowed = await app.inject({ method: "POST", url, headers: { cookie: anaSession } });
        expect(allowed.statusCode).toBe(204);
        expect(await factorOf(sam.id)).toBeNull();
    });

    it("shows each member's state on the members list", async () => {
        const { account, sam } = await seed();
        const app = buildTestApp();
        const cookie = await signIn(app, "ana");
        await prisma.user.update({
            where: { id: sam.id },
            data: { totpSecret: null, totpEnabledAt: null },
        });
        const list = await app.inject({
            method: "GET",
            url: `/api/accounts/${account.id}/members`,
            headers: { cookie },
        });
        const states = Object.fromEntries(
            list
                .json()
                .members.map((member: { email: string; twoFactor: unknown }) => [
                    member.email,
                    member.twoFactor,
                ]),
        );
        expect(states).toEqual({ [email("ana")]: "on", [email("sam")]: "none" });
    });
});

describe("the reset that waits 7 days", () => {
    async function request(app: App, name = "sam") {
        const pending = cookieOf(await password(app, name));
        const lost = await app.inject({
            method: "POST",
            url: "/api/login/lost",
            headers: { cookie: pending },
        });
        expect(lost.statusCode).toBe(200);
        const link = outbox
            .find((mail) => mail.to === email(name))!
            .text.match(/\/two-factor-reset\/(\S+)/)!;
        return link[1]!;
    }

    it("needs the password: no pending sign-in, no link", async () => {
        await seed();
        const app = buildTestApp();
        expect((await app.inject({ method: "POST", url: "/api/login/lost" })).statusCode).toBe(401);
        expect(outbox).toHaveLength(0);
    });

    it("sends at most three links an hour, so the password cannot flood the inbox", async () => {
        await seed();
        const app = buildTestApp();
        const pending = cookieOf(await password(app, "sam"));
        const statuses = [];
        for (let i = 0; i < 4; i++)
            statuses.push(
                (
                    await app.inject({
                        method: "POST",
                        url: "/api/login/lost",
                        headers: { cookie: pending },
                    })
                ).statusCode,
            );
        expect(statuses).toEqual([200, 200, 200, 429]);
        expect(outbox.filter((mail) => mail.to === email("sam"))).toHaveLength(3);
    });

    it("does nothing for 7 days, then the next sign-in goes to setup", async () => {
        const { sam } = await seed();
        const app = buildTestApp();
        const token = await request(app);
        expect(
            (await app.inject({ method: "GET", url: `/api/two-factor-reset/${token}` })).json(),
        ).toEqual({ email: email("sam") });
        const confirmed = await app.inject({
            method: "POST",
            url: `/api/two-factor-reset/${token}`,
        });
        expect(new Date(confirmed.json().dueAt).getTime()).toBeGreaterThan(
            Date.now() + 7 * DAY - 60_000,
        );

        expect((await password(app, "sam")).json()).toEqual({ step: "code" });
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 7 * DAY + 60_000);
        expect((await password(app, "sam")).json()).toEqual({ step: "setup" });
        expect(await factorOf(sam.id)).toBeNull();
    });

    it("mails every Admin, who can cancel it", async () => {
        const { account, sam } = await seed();
        const app = buildTestApp();
        const token = await request(app);
        await app.inject({ method: "POST", url: `/api/two-factor-reset/${token}` });
        const toAdmins = outbox.filter((mail) => mail.to === email("ana"));
        expect(toAdmins).toHaveLength(1);
        expect(toAdmins[0]!.text).toContain(email("sam"));
        expect(outbox.some((mail) => mail.to === email("zoe"))).toBe(false);

        const list = await app.inject({
            method: "GET",
            url: `/api/accounts/${account.id}/members`,
            headers: { cookie: await signIn(app, "ana") },
        });
        expect(
            list.json().members.find((member: { email: string }) => member.email === email("sam"))
                .twoFactor,
        ).toEqual({ resetDue: expect.any(String) });

        const cancel = await app.inject({
            method: "DELETE",
            url: `/api/accounts/${account.id}/members/${sam.id}/two-factor-reset`,
            headers: { cookie: await signIn(app, "ana") },
        });
        expect(cancel.statusCode).toBe(204);
        expect(await waitingReset(sam.id)).toBeNull();
    });

    it("is cancelled by signing in with a working code", async () => {
        const { sam } = await seed();
        const app = buildTestApp();
        const token = await request(app);
        await app.inject({ method: "POST", url: `/api/two-factor-reset/${token}` });
        await signIn(app, "sam");
        expect(await waitingReset(sam.id)).toBeNull();
        expect(outbox.filter((mail) => mail.to === email("sam")).at(-1)!.subject).toMatch(
            /cancelled/i,
        );
    });

    it("asked again while one waits, says when the first falls due", async () => {
        await seed();
        const app = buildTestApp();
        const token = await request(app);
        const confirmed = await app.inject({
            method: "POST",
            url: `/api/two-factor-reset/${token}`,
        });
        const pending = cookieOf(await password(app, "sam"));
        const again = await app.inject({
            method: "POST",
            url: "/api/login/lost",
            headers: { cookie: pending },
        });
        expect(again.json()).toEqual({ dueAt: confirmed.json().dueAt });
    });

    it("the link expires after an hour, and its token is stored only hashed", async () => {
        const { sam } = await seed();
        const app = buildTestApp();
        const token = await request(app);
        const row = await prisma.twoFactorReset.findFirstOrThrow({ where: { userId: sam.id } });
        expect(row.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));

        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(Date.now() + 61 * 60_000);
        expect(
            (await app.inject({ method: "GET", url: `/api/two-factor-reset/${token}` })).statusCode,
        ).toBe(410);
        expect(
            (await app.inject({ method: "POST", url: `/api/two-factor-reset/${token}` }))
                .statusCode,
        ).toBe(410);
    });
});

describe("the operator's reset", () => {
    it("only an operator can use it, and its mail does not name who reset it", async () => {
        const { sam } = await seed();
        const app = buildTestApp();
        const url = `/api/admin/logins/${sam.id}/two-factor-reset`;
        expect(
            (
                await app.inject({
                    method: "POST",
                    url,
                    headers: { cookie: await signIn(app, "ana") },
                })
            ).statusCode,
        ).toBe(404);
        expect(await factorOf(sam.id)).not.toBeNull();

        const done = await app.inject({
            method: "POST",
            url,
            headers: { cookie: await signIn(app, "op") },
        });
        expect(done.statusCode).toBe(204);
        expect(await factorOf(sam.id)).toBeNull();
        const mails = outbox.filter((mail) => mail.to === email("sam") || mail.to === email("ana"));
        expect(mails.map((mail) => mail.to).sort()).toEqual([email("ana"), email("sam")]);
        for (const mail of mails) {
            expect(mail.text).not.toContain(email("op"));
            expect(mail.text.toLowerCase()).not.toContain("operator");
        }
    });

    it("shows on the operator's page for the login", async () => {
        const { sam } = await seed();
        const app = buildTestApp();
        const view = await app.inject({
            method: "GET",
            url: `/api/admin/logins/${sam.id}`,
            headers: { cookie: await signIn(app, "op") },
        });
        expect(view.json().login.twoFactor).toBe("on");
    });
});

describe("the mail", () => {
    it("no mail sent here contains a 6-digit code or a recovery code", async () => {
        const { account, sam } = await seed();
        const app = buildTestApp();
        const pending = cookieOf(await password(app, "sam"));
        await app.inject({ method: "POST", url: "/api/login/lost", headers: { cookie: pending } });
        const token = outbox[0]!.text.match(/\/two-factor-reset\/(\S+)/)![1]!;
        await app.inject({ method: "POST", url: `/api/two-factor-reset/${token}` });
        await app.inject({
            method: "POST",
            url: `/api/accounts/${account.id}/members/${sam.id}/two-factor-reset`,
            headers: { cookie: await signIn(app, "ana") },
        });
        expect(outbox.length).toBeGreaterThanOrEqual(3);
        for (const mail of outbox) {
            expect(prose(mail)).not.toMatch(/\b\d{6}\b/);
            expect(prose(mail)).not.toMatch(/\b[a-z0-9]{4}-[a-z0-9]{4}\b/);
        }
    });
});
