import type { FastifyBaseLogger } from "fastify";
import { prisma } from "../db.ts";
import { localeOr } from "../i18n/locale.ts";
import { invitationMail } from "../mail/messages.ts";
import type { MailSender } from "../mail/send.ts";
import type { Role } from "./access.ts";
import { mayEmailInvitation } from "./invitations.ts";

export type InvitationDelivery = {
    outcome: "sent" | "logged" | "failed" | "capped";
    error: string | null;
};

// Emails an invitation's link, and stamps it when a provider took it: the
// service-wide cap counts those stamps. "capped" when a daily limit says no,
// which the account admin's screen already explains; an operator skips the
// limits. A failure is logged and reported,
// never thrown: the link is shown on screen either way.
export async function emailInvitation(input: {
    sendMail: MailSender;
    log: Pick<FastifyBaseLogger, "error">;
    accountId: string;
    invitationId: string;
    message: {
        accountName: string;
        email: string;
        role: Role;
        link: string;
        invitedByEmail: string;
    };
    operatorId?: string;
    skipCap?: boolean;
}): Promise<InvitationDelivery> {
    if (!input.skipCap && !(await mayEmailInvitation(input.accountId, input.message.email))) {
        return { outcome: "capped", error: null };
    }

    // In the inviter's language, who wrote it; English
    // when the inviter has left since.
    const invitation = await prisma.invitation.findUnique({
        where: { id: input.invitationId },
        select: { invitedBy: true },
    });
    const inviter = invitation?.invitedBy
        ? await prisma.user.findUnique({
              where: { id: invitation.invitedBy },
              select: { locale: true },
          })
        : null;
    const mail = {
        ...invitationMail({ ...input.message, locale: localeOr(inviter?.locale) }),
        operatorId: input.operatorId,
    };
    let outcome: "sent" | "logged";
    try {
        // A message a transport refused on purpose was not sent, which is
        // what "logged" says to this screen; the core's own sender never
        // refuses.
        const delivery = await input.sendMail(mail);
        outcome = delivery === "suppressed" ? "logged" : delivery;
    } catch (error) {
        input.log.error({ err: error, to: mail.to }, `email not sent: ${mail.subject}`);
        return {
            outcome: "failed",
            error: String(error instanceof Error ? error.message : error).slice(0, 200),
        };
    }

    if (outcome === "sent") {
        await prisma.invitation.update({
            where: { id: input.invitationId },
            data: { emailedAt: new Date() },
        });
    }
    return { outcome, error: null };
}
