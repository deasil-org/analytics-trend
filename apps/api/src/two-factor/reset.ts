import { localeOr, type Locale } from "../i18n/locale.ts";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../db.ts";
import {
    twoFactorResetCancelledMail,
    twoFactorResetDoneMail,
    twoFactorResetLinkMail,
    twoFactorResetScheduledMail,
} from "../mail/messages.ts";
import { sendQuietly, type MailSender } from "../mail/send.ts";
import { removeFactor, waitingReset } from "./store.ts";

// Resets that wait or that someone else makes. The
// self-service one is asked for from a pending sign-in, so it needs the
// password; its emailed link lasts an hour and is stored only as a hash;
// confirmed, it waits 7 days, checked at sign-in rather than on a schedule.

export const LINK_MS = 60 * 60_000;
export const WAIT_MS = 7 * 86_400_000;

type Log = { error: (details: object, message: string) => void };
type Mailing = { sendMail: MailSender; log: Log; appUrl: string };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** What the members list and the operator's page show for a login. */
export type TwoFactorState = "on" | "none" | { resetDue: string };

export const TWO_FACTOR_SELECT = {
    totpEnabledAt: true,
    twoFactorResets: {
        where: { kind: "self", confirmedAt: { not: null }, cancelledAt: null, doneAt: null },
        select: { dueAt: true },
        orderBy: { createdAt: "desc" },
        take: 1,
    },
} as const;

export function twoFactorState(user: {
    totpEnabledAt: Date | null;
    twoFactorResets: { dueAt: Date | null }[];
}): TwoFactorState {
    if (!user.totpEnabledAt) return "none";
    const due = user.twoFactorResets[0]?.dueAt;
    return due ? { resetDue: due.toISOString() } : "on";
}

// Every Admin of every account the login belongs to, other than the login,
// once each, with the language each reads.
async function adminsOf(userId: string): Promise<{ to: string; locale: Locale }[]> {
    const admins = await prisma.membership.findMany({
        where: {
            role: "admin",
            userId: { not: userId },
            account: { memberships: { some: { userId } } },
        },
        select: { user: { select: { email: true, locale: true } } },
    });
    const byEmail = new Map(
        admins.flatMap((row) =>
            row.user ? [[row.user.email, localeOr(row.user.locale)] as const] : [],
        ),
    );
    return [...byEmail].map(([to, locale]) => ({ to, locale }));
}

/** Emails the link, unless a reset already waits: then says when that one falls due. */
export async function requestSelfReset(
    userId: string,
    mailing: Mailing,
): Promise<{ dueAt?: Date }> {
    const waiting = await waitingReset(userId);
    if (waiting) return { dueAt: waiting.dueAt };

    const token = randomBytes(32).toString("base64url");
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true, locale: true },
    });
    await prisma.twoFactorReset.create({
        data: {
            userId,
            kind: "self",
            tokenHash: hashToken(token),
            linkExpiresAt: new Date(Date.now() + LINK_MS),
        },
    });
    await sendQuietly(
        mailing.sendMail,
        twoFactorResetLinkMail({
            locale: localeOr(user.locale),
            to: user.email,
            link: `${mailing.appUrl}/two-factor-reset/${token}`,
        }),
        mailing.log,
    );
    return {};
}

async function liveLink(token: string) {
    const reset = await prisma.twoFactorReset.findUnique({
        where: { tokenHash: hashToken(token) },
        select: {
            id: true,
            userId: true,
            linkExpiresAt: true,
            confirmedAt: true,
            cancelledAt: true,
            user: { select: { email: true } },
        },
    });
    if (
        !reset ||
        reset.confirmedAt ||
        reset.cancelledAt ||
        !reset.linkExpiresAt ||
        reset.linkExpiresAt.getTime() < Date.now()
    )
        return null;
    return reset;
}

export async function readResetLink(token: string): Promise<{ email: string } | null> {
    const reset = await liveLink(token);
    return reset ? { email: reset.user.email } : null;
}

/** Starts the 7 days and tells every Admin; null when the link is dead. */
export async function confirmSelfReset(
    token: string,
    mailing: Mailing,
): Promise<{ dueAt: Date } | null> {
    const reset = await liveLink(token);
    if (!reset) return null;
    const waiting = await waitingReset(reset.userId);
    if (waiting) return { dueAt: waiting.dueAt };

    const dueAt = new Date(Date.now() + WAIT_MS);
    await prisma.twoFactorReset.update({
        where: { id: reset.id },
        data: { confirmedAt: new Date(), dueAt },
    });
    for (const { to, locale } of await adminsOf(reset.userId)) {
        await sendQuietly(
            mailing.sendMail,
            twoFactorResetScheduledMail({
                locale,
                to,
                login: reset.user.email,
                dueAt,
                membersUrl: `${mailing.appUrl}/account/members`,
            }),
            mailing.log,
        );
    }
    return { dueAt };
}

/** Cancels a waiting reset and tells the login; false when none waits. */
export async function cancelSelfReset(
    userId: string,
    mailing: Omit<Mailing, "appUrl">,
): Promise<boolean> {
    const waiting = await waitingReset(userId);
    if (!waiting) return false;
    await prisma.twoFactorReset.update({
        where: { id: waiting.id },
        data: { cancelledAt: new Date() },
    });
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true, locale: true },
    });
    await sendQuietly(
        mailing.sendMail,
        twoFactorResetCancelledMail({ locale: localeOr(user.locale), to: user.email }),
        mailing.log,
    );
    return true;
}

/** At sign-in: a reset past its day removes the factor. True when it did. */
export async function settleDueReset(userId: string): Promise<boolean> {
    const waiting = await waitingReset(userId);
    if (!waiting || waiting.dueAt.getTime() > Date.now()) return false;
    await removeFactor(userId, { kind: "self" });
    return true;
}

/** The operator's reset: never said in public, and its emails do not say who. */
export async function operatorReset(
    userId: string,
    operatorId: string,
    mailing: Omit<Mailing, "appUrl">,
): Promise<void> {
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { email: true, locale: true },
    });
    await removeFactor(userId, { kind: "operator", byUserId: operatorId });
    await sendQuietly(
        mailing.sendMail,
        twoFactorResetDoneMail({ locale: localeOr(user.locale), to: user.email }),
        mailing.log,
    );
    for (const { to, locale } of await adminsOf(userId)) {
        await sendQuietly(
            mailing.sendMail,
            twoFactorResetDoneMail({ locale, to, login: user.email }),
            mailing.log,
        );
    }
}
