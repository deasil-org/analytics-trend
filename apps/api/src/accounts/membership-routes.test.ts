import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { hashPassword } from "./auth.ts";
import type { Mail } from "../mail/send.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

const PASSWORD = "a-long-enough-password";
const apps: ReturnType<typeof buildApp>[] = [];
function buildTestApp() {
    const app = buildApp();
    apps.push(app);
    return app;
}

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: "@members.test" } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-members" } } });
    await prisma.inviteCode.deleteMany({ where: { code: { startsWith: "VT-MEMB" } } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

// A login in two accounts: an admin of "first" (joined earlier) and a
// reader of "second", which has one project.
async function seed() {
    const first = await prisma.account.create({ data: { name: "vitest-members-first" } });
    const second = await prisma.account.create({ data: { name: "vitest-members-second" } });
    const user = await prisma.user.create({
        data: { email: "pat@members.test", passwordHash: await hashPassword(PASSWORD) },
    });
    await prisma.membership.create({
        data: {
            userId: user.id,
            accountId: first.id,
            role: "admin",
            createdAt: new Date("2026-01-01"),
        },
    });
    await prisma.membership.create({
        data: {
            userId: user.id,
            accountId: second.id,
            role: "read",
            createdAt: new Date("2026-02-01"),
        },
    });
    const secondProject = await prisma.project.create({
        data: {
            name: "theirs",
            kind: "web",
            writeKey: `wk_members_${second.id}`,
            accountId: second.id,
        },
    });
    // On the reader's list, so a link to it opens their account.
    await prisma.membershipProject.create({
        data: { userId: user.id, accountId: second.id, projectId: secondProject.id },
    });
    return { first, second, user, secondProject };
}

async function signIn(app: ReturnType<typeof buildApp>, email = "pat@members.test") {
    const response = await injectSignIn(app, { payload: { email, password: PASSWORD } });
    return response.headers["set-cookie"] as string;
}

async function me(app: ReturnType<typeof buildApp>, cookie: string) {
    return (await app.inject({ method: "GET", url: "/api/me", headers: { cookie } })).json();
}

describe("POST /api/session/account", () => {
    it("switches to another of the caller's accounts", async () => {
        const { second } = await seed();
        const app = buildTestApp();
        const cookie = await signIn(app);

        const response = await app.inject({
            method: "POST",
            url: "/api/session/account",
            headers: { cookie },
            payload: { accountId: second.id },
        });

        expect(response.statusCode).toBe(204);
        const switched = response.headers["set-cookie"] as string;
        expect((await me(app, switched)).account).toMatchObject({ id: second.id, role: "read" });
    });

    it("switches to the account that owns a project, which is how a shared link opens", async () => {
        const { second, secondProject } = await seed();
        const app = buildTestApp();
        const cookie = await signIn(app);

        const response = await app.inject({
            method: "POST",
            url: "/api/session/account",
            headers: { cookie },
            payload: { projectId: secondProject.id },
        });

        expect(response.statusCode).toBe(204);
        expect((await me(app, response.headers["set-cookie"] as string)).account.id).toBe(
            second.id,
        );
    });

    it("is a 404 for an account or project the caller is not in", async () => {
        await seed();
        const stranger = await prisma.account.create({ data: { name: "vitest-members-stranger" } });
        const app = buildTestApp();
        const cookie = await signIn(app);

        for (const payload of [{ accountId: stranger.id }, { projectId: "no-such-project" }, {}]) {
            const response = await app.inject({
                method: "POST",
                url: "/api/session/account",
                headers: { cookie },
                payload,
            });
            expect(response.statusCode).toBe(404);
        }
    });

    it("falls back to the oldest remaining account once removed from the current one", async () => {
        const { first, second, user } = await seed();
        const app = buildTestApp();
        const cookie = await signIn(app);
        const switched = (
            await app.inject({
                method: "POST",
                url: "/api/session/account",
                headers: { cookie },
                payload: { accountId: second.id },
            })
        ).headers["set-cookie"] as string;

        await prisma.membership.delete({
            where: { userId_accountId: { userId: user.id, accountId: second.id } },
        });

        expect((await me(app, switched)).account.id).toBe(first.id);
        const projects = await app.inject({
            method: "GET",
            url: "/api/projects",
            headers: { cookie: switched },
        });
        expect(projects.statusCode).toBe(200);
    });

    it("answers account null once the login is in no account at all", async () => {
        const { user } = await seed();
        const app = buildTestApp();
        const cookie = await signIn(app);
        await prisma.membership.deleteMany({ where: { userId: user.id } });

        expect(await me(app, cookie)).toMatchObject({ account: null, accounts: [] });
    });
});

describe("POST /api/accounts", () => {
    it("creates an account with an invite code, makes the caller its admin, and switches to it", async () => {
        await seed();
        await prisma.inviteCode.create({ data: { code: "VT-MEMB-0001" } });
        const app = buildTestApp();
        const cookie = await signIn(app);

        const response = await app.inject({
            method: "POST",
            url: "/api/accounts",
            headers: { cookie },
            payload: { name: "vitest-members-new", inviteCode: "vt-memb-0001" },
        });

        expect(response.statusCode).toBe(201);
        expect(response.json()).toMatchObject({ name: "vitest-members-new", role: "admin" });
        expect((await me(app, response.headers["set-cookie"] as string)).account.name).toBe(
            "vitest-members-new",
        );
    });

    it("refuses a bad code and leaves no account behind", async () => {
        await seed();
        const app = buildTestApp();
        const cookie = await signIn(app);

        const response = await app.inject({
            method: "POST",
            url: "/api/accounts",
            headers: { cookie },
            payload: { name: "vitest-members-refused", inviteCode: "NOPE-NOPE" },
        });

        expect(response.statusCode).toBe(403);
        expect(await prisma.account.count({ where: { name: "vitest-members-refused" } })).toBe(0);
    });

    it("requires a name and a code", async () => {
        await seed();
        const app = buildTestApp();
        const cookie = await signIn(app);

        const noName = await app.inject({
            method: "POST",
            url: "/api/accounts",
            headers: { cookie },
            payload: { inviteCode: "X" },
        });
        const noCode = await app.inject({
            method: "POST",
            url: "/api/accounts",
            headers: { cookie },
            payload: { name: "x" },
        });
        expect(noName.statusCode).toBe(400);
        expect(noCode.statusCode).toBe(400);
    });

    it("needs no code when signup is open", async () => {
        const before = process.env.SIGNUP;
        process.env.SIGNUP = "open";
        try {
            await seed();
            const app = buildTestApp();
            const cookie = await signIn(app);

            const response = await app.inject({
                method: "POST",
                url: "/api/accounts",
                headers: { cookie },
                payload: { name: "vitest-members-open" },
            });

            expect(response.statusCode).toBe(201);
            expect(response.json()).toMatchObject({ name: "vitest-members-open", role: "admin" });
        } finally {
            if (before === undefined) delete process.env.SIGNUP;
            else process.env.SIGNUP = before;
        }
    });
});

async function withTeammate() {
    const seeded = await seed();
    const teammate = await prisma.user.create({
        data: {
            email: "sam@members.test",
            passwordHash: await hashPassword(PASSWORD),
            memberships: { create: { accountId: seeded.first.id, role: "read" } },
        },
    });
    return { ...seeded, teammate };
}

describe("account and member routes", () => {
    it("lists members to an Admin, and to nobody else", async () => {
        const { first } = await withTeammate();
        const app = buildTestApp();
        const url = `/api/accounts/${first.id}/members`;
        const teammate = await signIn(app, "sam@members.test");
        const refused = await app.inject({ method: "GET", url, headers: { cookie: teammate } });
        expect(refused.statusCode).toBe(403);

        const cookie = await signIn(app);
        const response = await app.inject({ method: "GET", url, headers: { cookie } });

        expect(response.statusCode).toBe(200);
        expect(response.json().members.map((member: { email: string }) => member.email)).toEqual([
            "pat@members.test",
            "sam@members.test",
        ]);
    });

    it("lets an admin change a role, and refuses a role that does not exist", async () => {
        const { first, teammate } = await withTeammate();
        const app = buildTestApp();
        const cookie = await signIn(app);
        const url = `/api/accounts/${first.id}/members/${teammate.id}`;

        const changed = await app.inject({
            method: "PATCH",
            url,
            headers: { cookie },
            payload: { role: "write" },
        });
        const invalid = await app.inject({
            method: "PATCH",
            url,
            headers: { cookie },
            payload: { role: "owner" },
        });

        expect(changed.statusCode).toBe(200);
        expect(invalid.statusCode).toBe(400);
    });

    it("refuses to leave the account without an admin, with a reason", async () => {
        const { first, user } = await withTeammate();
        const app = buildTestApp();
        const cookie = await signIn(app);

        const response = await app.inject({
            method: "PATCH",
            url: `/api/accounts/${first.id}/members/${user.id}`,
            headers: { cookie },
            payload: { role: "read" },
        });

        expect(response.statusCode).toBe(409);
        expect(response.json().error).toBe(
            "vitest-members-first needs at least one admin. Make someone else an admin first.",
        );
    });

    it("lets any member leave, and only an admin remove someone else", async () => {
        const { first, user, teammate } = await withTeammate();
        const app = buildTestApp();
        const samCookie = await signIn(app, "sam@members.test");

        const removeOther = await app.inject({
            method: "DELETE",
            url: `/api/accounts/${first.id}/members/${user.id}`,
            headers: { cookie: samCookie },
        });
        const leave = await app.inject({
            method: "DELETE",
            url: `/api/accounts/${first.id}/members/${teammate.id}`,
            headers: { cookie: samCookie },
        });

        expect(removeOther.statusCode).toBe(403);
        expect(leave.statusCode).toBe(204);
    });

    it("renames the account for an admin", async () => {
        const { first } = await withTeammate();
        const app = buildTestApp();
        const cookie = await signIn(app);

        const response = await app.inject({
            method: "PATCH",
            url: `/api/accounts/${first.id}`,
            headers: { cookie },
            payload: { name: "vitest-members-renamed" },
        });

        expect(response.statusCode).toBe(200);
        expect((await prisma.account.findUnique({ where: { id: first.id } }))?.name).toBe(
            "vitest-members-renamed",
        );
    });

    it("deletes the account only with its name typed, and the dashboard falls back", async () => {
        const { first, second } = await withTeammate();
        const app = buildTestApp();
        const cookie = await signIn(app);
        const url = `/api/accounts/${first.id}`;

        const wrong = await app.inject({
            method: "DELETE",
            url,
            headers: { cookie },
            payload: { confirmName: "nope" },
        });
        const right = await app.inject({
            method: "DELETE",
            url,
            headers: { cookie },
            payload: { confirmName: "vitest-members-first" },
        });

        expect(wrong.statusCode).toBe(400);
        expect(right.statusCode).toBe(204);
        expect((await me(app, cookie)).account.id).toBe(second.id);
        expect(
            await prisma.user.findUnique({ where: { email: "sam@members.test" } }),
        ).not.toBeNull();
    });
});

describe("an account's deletion", () => {
    it("tells its Admins with a confirmed address, each in their language, once it is gone", async () => {
        const { first } = await withTeammate();
        const confirmed = new Date("2026-01-02");
        await prisma.user.update({
            where: { email: "pat@members.test" },
            data: { emailConfirmedAt: confirmed },
        });
        await prisma.user.update({
            where: { email: "sam@members.test" },
            data: { emailConfirmedAt: confirmed },
        });
        await prisma.user.create({
            data: {
                email: "lee@members.test",
                passwordHash: await hashPassword(PASSWORD),
                emailConfirmedAt: confirmed,
                locale: "fr",
                memberships: { create: { accountId: first.id, role: "admin" } },
            },
        });
        await prisma.user.create({
            data: {
                email: "kim@members.test",
                passwordHash: await hashPassword(PASSWORD),
                memberships: { create: { accountId: first.id, role: "admin" } },
            },
        });
        const sent: Mail[] = [];
        const app = buildApp({
            sendMail: async (mail) => {
                sent.push(mail);
                return "sent";
            },
        });
        apps.push(app);
        const cookie = await signIn(app);
        const deletion = () => sent.filter((mail) => mail.kind === "account-deleted");
        const url = `/api/accounts/${first.id}`;

        await app.inject({
            method: "DELETE",
            url,
            headers: { cookie },
            payload: { confirmName: "nope" },
        });
        expect(deletion()).toEqual([]);

        const response = await app.inject({
            method: "DELETE",
            url,
            headers: { cookie },
            payload: { confirmName: "vitest-members-first" },
        });
        expect(response.statusCode).toBe(204);

        const mails = deletion().toSorted((a, b) => a.to.localeCompare(b.to));
        expect(mails.map((mail) => [mail.to, mail.locale])).toEqual([
            ["lee@members.test", "fr"],
            ["pat@members.test", "en"],
        ]);
        const [lee, pat] = mails as [Mail, Mail];
        expect(pat.subject).toBe("vitest-members-first was deleted from AnalyticsTrend");
        expect(pat.text).toContain("You deleted the account vitest-members-first on ");
        expect(pat.text).toContain("Its projects and all the data they collected are gone");
        expect(pat.text).not.toContain("ask pat@members.test why");
        expect(lee.text).toContain(
            "pat@members.test a supprimé le compte vitest-members-first le ",
        );
        expect(lee.text).toContain("demandez à pat@members.test pourquoi");
    });
});

describe("labels", () => {
    it("labels members against the verified domains, and nobody without one", async () => {
        const { first } = await withTeammate();
        await prisma.user.update({
            where: { email: "sam@members.test" },
            data: { email: "sam@gmail.com" },
        });
        const app = buildTestApp();
        const cookie = await signIn(app);
        const url = `/api/accounts/${first.id}/members`;

        try {
            const before = (await app.inject({ method: "GET", url, headers: { cookie } })).json();
            await prisma.accountDomain.create({
                data: {
                    accountId: first.id,
                    domain: "members.test",
                    status: "verified",
                    method: "dns",
                    dnsToken: "t",
                },
            });
            const after = (await app.inject({ method: "GET", url, headers: { cookie } })).json();
            await prisma.accountDomain.deleteMany({ where: { accountId: first.id } });
            const removed = (await app.inject({ method: "GET", url, headers: { cookie } })).json();

            expect(before.domains).toEqual([]);
            expect(before.members.map((member: { external: unknown }) => member.external)).toEqual([
                null,
                null,
            ]);
            expect(after.domains).toEqual(["members.test"]);
            expect(after.members.map((member: { external: unknown }) => member.external)).toEqual([
                false,
                true,
            ]);
            expect(removed.members.map((member: { external: unknown }) => member.external)).toEqual(
                [null, null],
            );
            expect((await me(app, cookie)).account.isOrganization).toBe(false);
        } finally {
            await prisma.user.deleteMany({ where: { email: "sam@gmail.com" } });
        }
    });

    it("tags the account as an organization in /api/me once a domain is verified", async () => {
        const { first } = await withTeammate();
        await prisma.accountDomain.create({
            data: {
                accountId: first.id,
                domain: "members.test",
                status: "verified",
                method: "approval",
                dnsToken: "t",
            },
        });
        const app = buildTestApp();
        const cookie = await signIn(app);

        expect((await me(app, cookie)).account).toMatchObject({
            id: first.id,
            isOrganization: true,
        });
    });
});

describe("the account's time zone", () => {
    it("sets the time zone for an admin, without touching the name, and refuses an unknown one", async () => {
        const { first } = await withTeammate();
        const app = buildTestApp();
        const cookie = await signIn(app);
        const url = `/api/accounts/${first.id}`;

        const set = await app.inject({
            method: "PATCH",
            url,
            headers: { cookie },
            payload: { timeZone: "America/Toronto" },
        });
        const bad = await app.inject({
            method: "PATCH",
            url,
            headers: { cookie },
            payload: { timeZone: "Mars/Olympus" },
        });

        expect(set.statusCode).toBe(200);
        expect(bad.statusCode).toBe(400);
        expect(bad.json().error).toBe("Choose a time zone from the list");
        const account = await prisma.account.findUnique({ where: { id: first.id } });
        expect(account).toMatchObject({
            name: "vitest-members-first",
            timeZone: "America/Toronto",
        });
        expect((await me(app, cookie)).account.timeZone).toBe("America/Toronto");
    });

    it("keeps the zone when only the name changes", async () => {
        const { first } = await withTeammate();
        await prisma.account.update({
            where: { id: first.id },
            data: { timeZone: "Asia/Kolkata" },
        });
        const app = buildTestApp();
        const cookie = await signIn(app);
        await app.inject({
            method: "PATCH",
            url: `/api/accounts/${first.id}`,
            headers: { cookie },
            payload: { name: "vitest-members-renamed" },
        });
        expect((await prisma.account.findUnique({ where: { id: first.id } }))?.timeZone).toBe(
            "Asia/Kolkata",
        );
    });

    it("does not let a reader set the time zone", async () => {
        const { second } = await withTeammate();
        const app = buildTestApp();
        const cookie = await signIn(app);
        const response = await app.inject({
            method: "PATCH",
            url: `/api/accounts/${second.id}`,
            headers: { cookie },
            payload: { timeZone: "America/Toronto" },
        });
        expect(response.statusCode).toBe(403);
    });

    it("starts a new account on the zone it is given, or UTC", async () => {
        const before = process.env.SIGNUP;
        process.env.SIGNUP = "open";
        try {
            await seed();
            const app = buildTestApp();
            const cookie = await signIn(app);
            const create = (name: string, timeZone: string) =>
                app.inject({
                    method: "POST",
                    url: "/api/accounts",
                    headers: { cookie },
                    payload: { name, timeZone },
                });
            const given = await create("vitest-members-tz", "Europe/Lisbon");
            const bad = await create("vitest-members-tz2", "nope");
            expect(
                (await prisma.account.findUnique({ where: { id: given.json().id } }))?.timeZone,
            ).toBe("Europe/Lisbon");
            expect(
                (await prisma.account.findUnique({ where: { id: bad.json().id } }))?.timeZone,
            ).toBe("UTC");
        } finally {
            if (before === undefined) delete process.env.SIGNUP;
            else process.env.SIGNUP = before;
        }
    });
});
