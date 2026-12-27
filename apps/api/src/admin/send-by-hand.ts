import { localeOr } from "../i18n/locale.ts";
import { issueConfirmationLink } from "../accounts/email-confirmation.ts";
import { MISSED_RESET_TTL_MS } from "../accounts/missed-mail.ts";
import { issueResetLink } from "../accounts/password-reset.ts";
import { prisma } from "../db.ts";
import {
    confirmationMail,
    lateConfirmationMail,
    lateResetMail,
    resetMail,
} from "../mail/messages.ts";
import type { Mail, MailSender } from "../mail/send.ts";
import { latestState } from "./logins.ts";

// An operator sends these on purpose, from the Logins page. The limits that
// protect a stranger's inbox from the public forms (three confirmations a day,
// three resets an hour) do not apply.

export type HandResult =
    | { ok: true; outcome: "sent" | "logged" | "failed"; error: string | null; to: string }
    | { ok: false; status: 404 | 409; error: string };

type HandInput = {
    userId: string;
    operatorId: string;
    sendMail: MailSender;
    appUrl?: string;
    now?: Date;
};

const LAST_RECORD = {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { outcome: true, createdAt: true, error: true },
} as const;

// The sender passed in records the attempt (mail/record.ts); this only turns
// its answer into one the page can word.
async function deliver(sendMail: MailSender, mail: Mail): Promise<HandResult> {
    try {
        // A message a transport refused on purpose was not sent, which is what
        // "logged" says to this page; the core's own sender never refuses.
        const delivery = await sendMail(mail);
        const outcome = delivery === "suppressed" ? "logged" : delivery;
        return { ok: true, outcome, error: null, to: mail.to };
    } catch (error) {
        return {
            ok: true,
            outcome: "failed",
            error: String(error instanceof Error ? error.message : error).slice(0, 200),
            to: mail.to,
        };
    }
}

export async function sendConfirmationByHand(input: HandInput): Promise<HandResult> {
    const now = input.now ?? new Date();
    const user = await prisma.user.findUnique({
        where: { id: input.userId },
        select: {
            email: true,
            locale: true,
            emailConfirmedAt: true,
            emailConfirmations: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { createdAt: true },
            },
            emailLogs: { where: { kind: "confirmation" }, ...LAST_RECORD },
        },
    });
    if (!user) return { ok: false, status: 404, error: "No such login" };
    if (user.emailConfirmedAt)
        return { ok: false, status: 409, error: "That address is already confirmed" };

    // The apology only when the person asked and the link never arrived.
    const lastLink = user.emailConfirmations[0]?.createdAt ?? null;
    const late =
        lastLink !== null && latestState(lastLink, user.emailLogs[0] ?? null)?.status !== "sent";

    const link = await issueConfirmationLink(input.userId, { appUrl: input.appUrl, now });
    const mail = late
        ? lateConfirmationMail({
              locale: localeOr(user.locale),
              to: user.email,
              link,
              requestedAt: lastLink!,
              operatorId: input.operatorId,
          })
        : {
              ...confirmationMail({ locale: localeOr(user.locale), to: user.email, link }),
              operatorId: input.operatorId,
          };
    return deliver(input.sendMail, mail);
}

export async function sendResetByHand(input: HandInput): Promise<HandResult> {
    const now = input.now ?? new Date();
    const user = await prisma.user.findUnique({
        where: { id: input.userId },
        select: {
            email: true,
            locale: true,
            passwordChangedAt: true,
            passwordResetTokens: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { createdAt: true, usedAt: true },
            },
            emailLogs: { where: { kind: "reset" }, ...LAST_RECORD },
        },
    });
    if (!user) return { ok: false, status: 404, error: "No such login" };

    // A reset still wanted: asked for, never used, not overtaken by a password
    // change. If its email never arrived, this one says so.
    const last = user.passwordResetTokens[0];
    const open = Boolean(
        last &&
        !last.usedAt &&
        !(user.passwordChangedAt && user.passwordChangedAt >= last.createdAt),
    );
    const late = open && latestState(last!.createdAt, user.emailLogs[0] ?? null)?.status !== "sent";

    // A day rather than an hour: an operator's email may reach someone who is
    // not at their inbox when it lands.
    const link = await issueResetLink(input.userId, {
        appUrl: input.appUrl,
        now,
        ttlMs: MISSED_RESET_TTL_MS,
    });
    const mail = late
        ? lateResetMail({
              locale: localeOr(user.locale),
              to: user.email,
              link,
              requestedAt: last!.createdAt,
              operatorId: input.operatorId,
          })
        : resetMail({
              locale: localeOr(user.locale),
              to: user.email,
              link,
              within: "day",
              operatorId: input.operatorId,
          });
    return deliver(input.sendMail, mail);
}
