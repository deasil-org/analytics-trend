import { localeOr } from "../i18n/locale.ts";
import { createHash, randomBytes } from "node:crypto";
import { isEntrypoint } from "../cli.ts";
import { prisma } from "../db.ts";
import { resetMail } from "../mail/messages.ts";
import type { MailSender } from "../mail/send.ts";
import { MIN_PASSWORD_LENGTH, hashPassword } from "./auth.ts";

// One hour: long enough to find the email and act on it, short enough that a
// link forwarded or left in an inbox stops working the same afternoon.
export const RESET_TOKEN_TTL_MS = 60 * 60_000;

// Per user, per hour. Without a limit the public form is a way to fill any
// customer's inbox; three is enough for "it did not arrive, try again" twice.
export const MAX_RESET_REQUESTS_PER_HOUR = 3;

export const DEFAULT_APP_URL = "https://analyticstrend.com";

export function hashResetToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

async function issueToken(userId: string, now: Date, ttlMs = RESET_TOKEN_TTL_MS): Promise<string> {
    // 32 random bytes, base64url so it survives a URL and an email client's
    // line wrapping without escaping.
    const token = randomBytes(32).toString("base64url");

    await prisma.passwordResetToken.create({
        data: {
            tokenHash: hashResetToken(token),
            userId,
            expiresAt: new Date(now.getTime() + ttlMs),
            createdAt: now,
        },
    });

    return token;
}

function linkFor(appUrl: string, token: string): string {
    return `${appUrl.replace(/\/+$/, "")}/reset-password?token=${token}`;
}

/**
 * Emails a reset link if the address belongs to an account. Resolves the same
 * way whether or not it does.
 *
 * The HTTP route answers identically in both cases and does not await this, so
 * neither the response nor its timing says whether an address holds an
 * account here. This function's part is to never throw for a missing user.
 */
export async function requestPasswordReset(
    email: string,
    options: { sendMail: MailSender; appUrl?: string; now?: Date },
): Promise<void> {
    const now = options.now ?? new Date();
    const user = await prisma.user.findUnique({
        where: { email: email.trim().toLowerCase() },
        select: { id: true, email: true, locale: true },
    });
    if (!user) return;

    const recent = await prisma.passwordResetToken.count({
        where: { userId: user.id, createdAt: { gt: new Date(now.getTime() - 60 * 60_000) } },
    });
    if (recent >= MAX_RESET_REQUESTS_PER_HOUR) return;

    const token = await issueToken(user.id, now);
    const link = linkFor(options.appUrl ?? DEFAULT_APP_URL, token);

    await options.sendMail(
        resetMail({ locale: localeOr(user.locale), to: user.email, link, within: "hour" }),
    );
}

/**
 * Mints a reset link without sending it, for an operator to pass on. Returns
 * null when the address has no account.
 *
 * The route for when mail is not configured, or did not arrive. It skips the
 * hourly limit, because the person running it already has shell access to the
 * server, and the limit protects inboxes, not accounts.
 */
export async function createResetLink(
    email: string,
    options: { appUrl?: string; now?: Date } = {},
): Promise<string | null> {
    const user = await prisma.user.findUnique({
        where: { email: email.trim().toLowerCase() },
        select: { id: true },
    });
    if (!user) return null;

    const token = await issueToken(user.id, options.now ?? new Date());
    return linkFor(options.appUrl ?? DEFAULT_APP_URL, token);
}

/**
 * Mints a reset link for a known login, valid for ttlMs, without sending it
 * and without the hourly limit. For operator tooling that words its own email,
 * such as catching up on mail that was never delivered (missed-mail.ts).
 */
export async function issueResetLink(
    userId: string,
    options: { appUrl?: string; now?: Date; ttlMs?: number } = {},
): Promise<string> {
    const token = await issueToken(userId, options.now ?? new Date(), options.ttlMs);
    return linkFor(options.appUrl ?? DEFAULT_APP_URL, token);
}

export type ResetResult = { ok: true } | { ok: false; reason: "invalid" | "weak" };

/**
 * Sets a new password from a reset link's token.
 *
 * "invalid" covers unknown, expired and already-used tokens alike: the person
 * holding a dead link can only do one thing about it, which is ask for a new
 * one, and telling them which kind of dead it is helps only someone probing.
 */
export async function resetPassword(
    token: string,
    password: string,
    now: Date = new Date(),
): Promise<ResetResult> {
    // Checked before the token is looked at, and without spending it: a password
    // that is too short is a typo to fix, not a reason to send another email.
    if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, reason: "weak" };

    const row = await prisma.passwordResetToken.findUnique({
        where: { tokenHash: hashResetToken(token) },
        select: { id: true, userId: true, expiresAt: true, usedAt: true },
    });
    if (!row || row.usedAt || row.expiresAt <= now) return { ok: false, reason: "invalid" };

    const passwordHash = await hashPassword(password);

    // The spend is a conditional update inside the transaction, not the read
    // above. Two submissions of one link at once both pass that read; only one of
    // them matches `usedAt: null` here, and the other must not also change the
    // password. The same pattern redeems invite codes.
    const spent = await prisma.$transaction(async (tx) => {
        const claimed = await tx.passwordResetToken.updateMany({
            where: { id: row.id, usedAt: null },
            data: { usedAt: now },
        });
        if (claimed.count !== 1) return false;

        await tx.user.update({
            where: { id: row.userId },
            data: { passwordHash, passwordChangedAt: now },
        });

        // The reset link arrived at this address, which proves it as well as a
        // confirmation link would. An earlier confirmation keeps its date.
        await tx.user.updateMany({
            where: { id: row.userId, emailConfirmedAt: null },
            data: { emailConfirmedAt: now },
        });

        // Every other outstanding link for this user dies with this one. Someone
        // who asked twice and used the second should not leave the first live.
        await tx.passwordResetToken.updateMany({
            where: { userId: row.userId, usedAt: null },
            data: { usedAt: now },
        });

        return true;
    });

    return spent ? { ok: true } : { ok: false, reason: "invalid" };
}

// CLI entrypoint: pnpm --filter api reset-link <email>
//
// Prints a reset link instead of emailing it. The fallback while mail is not
// configured, and for a customer whose email never arrived.
if (isEntrypoint(import.meta.filename)) {
    const [, , email] = process.argv;

    if (!email) {
        console.error("Usage: pnpm --filter api reset-link <email>");
        process.exitCode = 1;
    } else {
        const link = await createResetLink(email, { appUrl: process.env.APP_URL });
        if (link) {
            console.log(`Reset link for ${email}, valid for one hour and usable once:\n${link}`);
        } else {
            console.error(`No user found for ${email}.`);
            process.exitCode = 1;
        }
    }

    await prisma.$disconnect();
}
