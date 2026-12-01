import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import { readUnsubscribeToken, unsubscribeHeaders, unsubscribeToken } from "../mail/unsubscribe.ts";
import { hashPassword } from "./auth.ts";
import { effectiveAlert } from "./notifications.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// Each member chooses their own emails for each account, and can turn one off
// from the email itself.

const DOMAIN = "@notices.test";
const PASSWORD = "a-long-enough-password";
const apps: ReturnType<typeof buildApp>[] = [];

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: "vitest-notices" } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

async function setup() {
    const account = await prisma.account.create({ data: { name: "vitest-notices" } });
    const make = (name: string, role: string) =>
        prisma.user.create({
            data: {
                email: `${name}${DOMAIN}`,
                passwordHash: PASSWORD,
                memberships: { create: { accountId: account.id, role } },
            },
        });
    const admin = await make("admin", "admin");
    const reader = await make("reader", "read");
    await prisma.user.updateMany({
        where: { email: { endsWith: DOMAIN } },
        data: { passwordHash: await hashPassword(PASSWORD) },
    });
    const app = buildApp();
    apps.push(app);
    const signIn = async (name: string) =>
        (await injectSignIn(app, { payload: { email: `${name}${DOMAIN}`, password: PASSWORD } }))
            .headers["set-cookie"] as string;
    return { account, admin, reader, app, signIn };
}

describe("effectiveAlert", () => {
    it("follows the role until the member chooses", () => {
        expect(effectiveAlert({ role: "admin", noEventsAlert: null })).toBe(true);
        expect(effectiveAlert({ role: "write", noEventsAlert: null })).toBe(true);
        expect(effectiveAlert({ role: "read", noEventsAlert: null })).toBe(false);
        expect(effectiveAlert({ role: "admin", noEventsAlert: false })).toBe(false);
        expect(effectiveAlert({ role: "read", noEventsAlert: true })).toBe(true);
    });
});

describe("the notifications routes", () => {
    it("give each member their own choices, with the alert's default resolved", async () => {
        const { account, app, signIn } = await setup();
        const url = `/api/accounts/${account.id}/notifications`;
        const admin = await app.inject({
            method: "GET",
            url,
            headers: { cookie: await signIn("admin") },
        });
        const reader = await app.inject({
            method: "GET",
            url,
            headers: { cookie: await signIn("reader") },
        });
        expect(admin.json()).toEqual({
            weeklyReport: false,
            noEventsAlert: true,
            spikeAlert: true,
        });
        expect(reader.json()).toEqual({
            weeklyReport: false,
            noEventsAlert: false,
            spikeAlert: false,
        });
    });

    it("set only the caller's own choices", async () => {
        const { account, admin, reader, app, signIn } = await setup();
        const response = await app.inject({
            method: "PUT",
            url: `/api/accounts/${account.id}/notifications`,
            headers: { cookie: await signIn("reader") },
            payload: { weeklyReport: true, noEventsAlert: true, spikeAlert: true },
        });
        expect(response.json()).toEqual({
            weeklyReport: true,
            noEventsAlert: true,
            spikeAlert: true,
        });
        const membership = (userId: string) =>
            prisma.membership.findUniqueOrThrow({
                where: { userId_accountId: { userId, accountId: account.id } },
            });
        expect(await membership(reader.id)).toMatchObject({
            weeklyReport: true,
            noEventsAlert: true,
            spikeAlert: true,
        });
        expect(await membership(admin.id)).toMatchObject({
            weeklyReport: false,
            noEventsAlert: null,
            spikeAlert: null,
        });
    });

    it("refuse a value that is not true or false", async () => {
        const { account, app, signIn } = await setup();
        const response = await app.inject({
            method: "PUT",
            url: `/api/accounts/${account.id}/notifications`,
            headers: { cookie: await signIn("admin") },
            payload: { weeklyReport: "yes" },
        });
        expect(response.statusCode).toBe(400);
    });
});

describe("unsubscribe tokens", () => {
    it("round-trip, and refuse anything altered", () => {
        const token = unsubscribeToken("user-1", "account-1", "weekly-report");
        expect(readUnsubscribeToken(token)).toEqual({
            userId: "user-1",
            accountId: "account-1",
            kind: "weekly-report",
        });
        // One run of URL-safe characters, so the web server's log masks it whole.
        expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
        const signature = token.slice(-43);
        const other = Buffer.from(JSON.stringify(["user-1", "account-1", "no-events"])).toString(
            "base64url",
        );
        expect(readUnsubscribeToken(`${other}${signature}`)).toBeNull();
        expect(readUnsubscribeToken(`${token.slice(0, -2)}xx`)).toBeNull();
        expect(readUnsubscribeToken("nonsense")).toBeNull();
    });

    it("give the headers mail apps use for their own Unsubscribe button", () => {
        expect(unsubscribeHeaders("https://app.test/unsubscribe/t")).toEqual({
            "List-Unsubscribe": "<https://app.test/unsubscribe/t>",
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        });
    });
});

describe("the unsubscribe routes", () => {
    it("say what the link turns off without changing anything, and turn it off on POST", async () => {
        const { account, reader, app } = await setup();
        await prisma.membership.update({
            where: { userId_accountId: { userId: reader.id, accountId: account.id } },
            data: { weeklyReport: true },
        });
        const token = unsubscribeToken(reader.id, account.id, "weekly-report");

        const shown = await app.inject({ method: "GET", url: `/api/unsubscribe?token=${token}` });
        expect(shown.json()).toEqual({
            accountName: "vitest-notices",
            kind: "weekly-report",
            on: true,
        });
        const membership = () =>
            prisma.membership.findUniqueOrThrow({
                where: { userId_accountId: { userId: reader.id, accountId: account.id } },
            });
        expect((await membership()).weeklyReport).toBe(true);

        const off = await app.inject({
            method: "POST",
            url: "/api/unsubscribe",
            payload: { token },
        });
        expect(off.json()).toEqual({
            accountName: "vitest-notices",
            kind: "weekly-report",
            on: false,
        });
        expect((await membership()).weeklyReport).toBe(false);
    });

    it("turn the alert off as an explicit choice, not back to the role's default", async () => {
        const { account, admin, app } = await setup();
        await app.inject({
            method: "POST",
            url: "/api/unsubscribe",
            payload: { token: unsubscribeToken(admin.id, account.id, "no-events") },
        });
        const membership = await prisma.membership.findUniqueOrThrow({
            where: { userId_accountId: { userId: admin.id, accountId: account.id } },
        });
        expect(membership.noEventsAlert).toBe(false);
    });

    it("turn the traffic-spike alert off from its own link, leaving the others alone", async () => {
        const { account, admin, app } = await setup();
        const token = unsubscribeToken(admin.id, account.id, "spike");
        const shown = await app.inject({ method: "GET", url: `/api/unsubscribe?token=${token}` });
        expect(shown.json()).toEqual({ accountName: "vitest-notices", kind: "spike", on: true });
        await app.inject({ method: "POST", url: "/api/unsubscribe", payload: { token } });
        const membership = await prisma.membership.findUniqueOrThrow({
            where: { userId_accountId: { userId: admin.id, accountId: account.id } },
        });
        expect(membership).toMatchObject({ spikeAlert: false, noEventsAlert: null });
    });

    it("answer a membership gone since the email as already off, and a bad token as not found", async () => {
        const { account, reader, app } = await setup();
        const token = unsubscribeToken(reader.id, account.id, "weekly-report");
        await prisma.membership.delete({
            where: { userId_accountId: { userId: reader.id, accountId: account.id } },
        });
        const gone = await app.inject({
            method: "POST",
            url: "/api/unsubscribe",
            payload: { token },
        });
        const bad = await app.inject({ method: "GET", url: "/api/unsubscribe?token=nonsense" });
        expect(gone.statusCode).toBe(200);
        expect(gone.json()).toMatchObject({ on: false });
        expect(bad.statusCode).toBe(404);
    });
});
