import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { hashPassword, verifyPassword } from "./auth.ts";
import {
    MAX_RESET_REQUESTS_PER_HOUR,
    RESET_TOKEN_TTL_MS,
    createResetLink,
    hashResetToken,
    requestPasswordReset,
    resetPassword,
} from "./password-reset.ts";

const ACCOUNT = "vitest-password-reset";
const EMAIL = "owner@reset.test";
const APP_URL = "https://app.example";

async function clean() {
    // Logins no longer go with their account, so they are cleaned up by address.
    await prisma.user.deleteMany({ where: { email: { endsWith: "@reset.test" } } });
    await prisma.account.deleteMany({ where: { name: ACCOUNT } });
}

beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

async function seedUser(password = "the-original-password") {
    const account = await prisma.account.create({ data: { name: ACCOUNT } });
    return prisma.user.create({
        data: {
            email: EMAIL,
            passwordHash: await hashPassword(password),
            memberships: { create: { accountId: account.id, role: "admin" } },
        },
    });
}

function mailbox() {
    const sent: Mail[] = [];
    return { sent, sendMail: vi.fn(async (mail: Mail) => (sent.push(mail), "sent" as const)) };
}

function tokenFrom(mail: Mail): string {
    const match = mail.text.match(/token=([A-Za-z0-9_-]+)/);
    if (!match?.[1]) throw new Error(`no token in:\n${mail.text}`);
    return match[1];
}

describe("requestPasswordReset", () => {
    it("emails a link to the user's reset page", async () => {
        await seedUser();
        const { sent, sendMail } = mailbox();

        await requestPasswordReset(EMAIL, { sendMail, appUrl: APP_URL });

        expect(sent).toHaveLength(1);
        expect(sent[0]?.to).toBe(EMAIL);
        expect(sent[0]?.text).toContain(`${APP_URL}/reset-password?token=`);
    });

    it("stores only a hash of the token, never the token itself", async () => {
        // A copy of the table must not be a list of working reset links.
        const user = await seedUser();
        const { sent, sendMail } = mailbox();

        await requestPasswordReset(EMAIL, { sendMail, appUrl: APP_URL });

        const token = tokenFrom(sent[0]!);
        const rows = await prisma.passwordResetToken.findMany({ where: { userId: user.id } });
        expect(rows).toHaveLength(1);
        expect(rows[0]?.tokenHash).toBe(hashResetToken(token));
        expect(rows[0]?.tokenHash).not.toContain(token);
    });

    it("sends nothing, and does not fail, for an address with no account", async () => {
        // The caller answers the same way either way. This pins that there is
        // nothing to distinguish the two cases by on this side either.
        const { sendMail } = mailbox();

        await expect(
            requestPasswordReset("nobody@reset.test", { sendMail, appUrl: APP_URL }),
        ).resolves.toBeUndefined();
        expect(sendMail).not.toHaveBeenCalled();
    });

    it("matches the address case-insensitively, as login does", async () => {
        await seedUser();
        const { sendMail } = mailbox();

        await requestPasswordReset("OWNER@Reset.Test", { sendMail, appUrl: APP_URL });

        expect(sendMail).toHaveBeenCalledTimes(1);
    });

    it(`stops sending after ${MAX_RESET_REQUESTS_PER_HOUR} requests in an hour`, async () => {
        // Without a limit the form is a way to fill somebody's inbox.
        await seedUser();
        const { sendMail } = mailbox();

        for (let index = 0; index < MAX_RESET_REQUESTS_PER_HOUR + 2; index += 1) {
            await requestPasswordReset(EMAIL, { sendMail, appUrl: APP_URL });
        }

        expect(sendMail).toHaveBeenCalledTimes(MAX_RESET_REQUESTS_PER_HOUR);
    });

    it("allows requests again once the hour has passed", async () => {
        await seedUser();
        const { sendMail } = mailbox();
        const start = new Date("2026-09-17T10:00:00.000Z");

        for (let index = 0; index < MAX_RESET_REQUESTS_PER_HOUR; index += 1) {
            await requestPasswordReset(EMAIL, { sendMail, appUrl: APP_URL, now: start });
        }
        await requestPasswordReset(EMAIL, {
            sendMail,
            appUrl: APP_URL,
            now: new Date(start.getTime() + 61 * 60_000),
        });

        expect(sendMail).toHaveBeenCalledTimes(MAX_RESET_REQUESTS_PER_HOUR + 1);
    });
});

describe("resetPassword", () => {
    async function issue() {
        const user = await seedUser();
        const { sent, sendMail } = mailbox();
        await requestPasswordReset(EMAIL, { sendMail, appUrl: APP_URL });
        return { user, token: tokenFrom(sent[0]!) };
    }

    it("sets the new password and stamps when it changed", async () => {
        const { user, token } = await issue();

        const result = await resetPassword(token, "a-brand-new-password");

        expect(result).toEqual({ ok: true });
        const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        expect(await verifyPassword("a-brand-new-password", updated.passwordHash)).toBe(true);
        expect(await verifyPassword("the-original-password", updated.passwordHash)).toBe(false);
        expect(updated.passwordChangedAt).not.toBeNull();
    });

    // The reset link arrived at this address, so the address is proved, as a
    // confirmation link would prove it.
    it("confirms an unconfirmed email address, and keeps an earlier confirmation", async () => {
        const { user, token } = await issue();
        expect(user.emailConfirmedAt).toBeNull();

        await resetPassword(token, "a-brand-new-password");

        const confirmed = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        expect(confirmed.emailConfirmedAt).not.toBeNull();

        const earlier = new Date("2026-01-01T00:00:00Z");
        await prisma.user.update({ where: { id: user.id }, data: { emailConfirmedAt: earlier } });
        const { sent, sendMail } = mailbox();
        await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
        await requestPasswordReset(EMAIL, { sendMail, appUrl: APP_URL });
        await resetPassword(tokenFrom(sent[0]!), "a-third-new-password");
        expect(
            (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).emailConfirmedAt,
        ).toEqual(earlier);
    });

    it("works once: the same link cannot be used again", async () => {
        // Links sit in inboxes. One that still works after use is a standing
        // password-reset credential for anyone who later reads that inbox.
        const { token } = await issue();

        expect(await resetPassword(token, "a-brand-new-password")).toEqual({ ok: true });
        expect(await resetPassword(token, "another-new-password")).toEqual({
            ok: false,
            reason: "invalid",
        });
    });

    it("spends every other outstanding link for the user as well", async () => {
        // Somebody who requested twice and used the second link should not leave
        // the first one live.
        await seedUser();
        const { sent, sendMail } = mailbox();
        await requestPasswordReset(EMAIL, { sendMail, appUrl: APP_URL });
        await requestPasswordReset(EMAIL, { sendMail, appUrl: APP_URL });
        const [first, second] = sent.map(tokenFrom);

        expect(await resetPassword(second!, "a-brand-new-password")).toEqual({ ok: true });
        expect(await resetPassword(first!, "another-new-password")).toEqual({
            ok: false,
            reason: "invalid",
        });
    });

    it("refuses an expired link", async () => {
        const { token } = await issue();
        const later = new Date(Date.now() + RESET_TOKEN_TTL_MS + 1000);

        expect(await resetPassword(token, "a-brand-new-password", later)).toEqual({
            ok: false,
            reason: "invalid",
        });
    });

    it("refuses a token that was never issued", async () => {
        expect(await resetPassword("not-a-real-token", "a-brand-new-password")).toEqual({
            ok: false,
            reason: "invalid",
        });
    });

    it("refuses a password shorter than signup allows, without spending the link", async () => {
        // A too-short password is a typo to correct, not a reason to make the
        // person request another email.
        const { token } = await issue();

        expect(await resetPassword(token, "short")).toEqual({ ok: false, reason: "weak" });
        expect(await resetPassword(token, "a-brand-new-password")).toEqual({ ok: true });
    });
});

describe("createResetLink", () => {
    it("mints a working link without sending anything, for an operator to pass on", async () => {
        const user = await seedUser();

        const link = await createResetLink(EMAIL, { appUrl: APP_URL });

        expect(link).toMatch(new RegExp(`^${APP_URL}/reset-password\\?token=`));
        const token = new URL(link!).searchParams.get("token")!;
        expect(await resetPassword(token, "a-brand-new-password")).toEqual({ ok: true });
        expect(
            (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).passwordChangedAt,
        ).not.toBeNull();
    });

    it("returns null for an address with no account", async () => {
        expect(await createResetLink("nobody@reset.test", { appUrl: APP_URL })).toBeNull();
    });
});
