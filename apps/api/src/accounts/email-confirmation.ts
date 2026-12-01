import { localeOr } from "../i18n/locale.ts";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../db.ts";
import { confirmationMail } from "../mail/messages.ts";
import { sendQuietly, type MailSender } from "../mail/send.ts";
import { DEFAULT_APP_URL } from "./password-reset.ts";

// A week, as for invitations: long enough to find the email after a weekend
// away, short enough that a link left in an inbox stops working.
export const CONFIRMATION_TTL_MS = 7 * 86_400_000;

// Per login, per 24 hours. Signing up sends one, which leaves two resends:
// enough for "it went to spam", too few to fill a stranger's inbox with a
// login someone made in their name.
export const MAX_CONFIRMATION_LINKS_PER_DAY = 3;

export function hashConfirmationToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

export function confirmationLink(appUrl: string, token: string): string {
    return `${appUrl.replace(/\/+$/, "")}/confirm-email/${token}`;
}

/**
 * Makes a confirmation link and emails it. "limit" when the login has had
 * three today, "failed" when the provider did not take it. Never throws for a
 * mail failure: the caller has already done what the person asked.
 */
export async function sendConfirmation(input: {
    userId: string;
    email: string;
    sendMail: MailSender;
    log: { error: (details: object, message: string) => void };
    appUrl?: string;
    now?: Date;
}): Promise<"sent" | "limit" | "failed"> {
    const now = input.now ?? new Date();
    const recent = await prisma.emailConfirmation.count({
        where: { userId: input.userId, createdAt: { gt: new Date(now.getTime() - 86_400_000) } },
    });
    if (recent >= MAX_CONFIRMATION_LINKS_PER_DAY) return "limit";

    const link = await issueConfirmationLink(input.userId, { appUrl: input.appUrl, now });
    const user = await prisma.user.findUnique({
        where: { id: input.userId },
        select: { locale: true },
    });
    const sent = await sendQuietly(
        input.sendMail,
        confirmationMail({ locale: localeOr(user?.locale), to: input.email, link }),
        input.log,
    );
    return sent ? "sent" : "failed";
}

/**
 * Makes a confirmation link without sending it. sendConfirmation emails it,
 * and operator tooling that words its own email, such as missed-mail.ts, uses
 * it directly.
 */
export async function issueConfirmationLink(
    userId: string,
    options: { appUrl?: string; now?: Date } = {},
): Promise<string> {
    const now = options.now ?? new Date();
    // 32 random bytes, base64url so it survives a URL and an email client's
    // line wrapping without escaping.
    const token = randomBytes(32).toString("base64url");
    await prisma.emailConfirmation.create({
        data: {
            userId,
            tokenHash: hashConfirmationToken(token),
            expiresAt: new Date(now.getTime() + CONFIRMATION_TTL_MS),
            createdAt: now,
        },
    });
    return confirmationLink(options.appUrl ?? process.env.APP_URL ?? DEFAULT_APP_URL, token);
}

async function live(token: string, now: Date) {
    const row = await prisma.emailConfirmation.findUnique({
        where: { tokenHash: hashConfirmationToken(token) },
        select: {
            id: true,
            userId: true,
            expiresAt: true,
            usedAt: true,
            user: { select: { email: true } },
        },
    });
    return row && !row.usedAt && row.expiresAt > now ? row : null;
}

/**
 * The address a live link confirms, or null for an unknown, used or expired
 * one. Changes nothing: mail scanners open links, and opening is not
 * confirming.
 */
export async function readConfirmation(
    token: string,
    now = new Date(),
): Promise<{ email: string } | null> {
    const row = await live(token, now);
    return row ? { email: row.user.email } : null;
}

/** Spends the link and confirms its login. False when the link cannot be used. */
export async function confirmEmail(token: string, now = new Date()): Promise<boolean> {
    const row = await live(token, now);
    if (!row) return false;

    // Spent by a conditional update, as reset tokens are, so two clicks at once
    // confirm once. A login already confirmed another way keeps its first date.
    return prisma.$transaction(async (tx) => {
        const claimed = await tx.emailConfirmation.updateMany({
            where: { id: row.id, usedAt: null },
            data: { usedAt: now },
        });
        if (claimed.count !== 1) return false;
        await tx.user.updateMany({
            where: { id: row.userId, emailConfirmedAt: null },
            data: { emailConfirmedAt: now },
        });
        return true;
    });
}
