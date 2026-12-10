import type { FastifyBaseLogger } from "fastify";
import type { Role } from "../accounts/access.ts";
import { emailInvitation } from "../accounts/invitation-mail.ts";
import { invitationLink, renewInvitation } from "../accounts/invitations.ts";
import { prisma } from "../db.ts";
import type { MailSender } from "../mail/send.ts";
import type { HandResult } from "./send-by-hand.ts";
import { latestState, type EmailState } from "./logins.ts";

// Every open invitation, and a way to send one again.

export type AdminInvitation = {
    id: string;
    accountId: string;
    accountName: string;
    email: string;
    role: string;
    invitedByEmail: string;
    expiresAt: string;
    emailState: EmailState;
};

export async function allOpenInvitations(now = new Date()): Promise<AdminInvitation[]> {
    const rows = await prisma.invitation.findMany({
        where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
        include: { account: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
    });
    if (rows.length === 0) return [];

    // Matched by address in code, from one query: an invitation's email is the
    // one sent at or after its link was made.
    const records = await prisma.emailLog.findMany({
        where: { kind: "invitation", to: { in: [...new Set(rows.map((row) => row.email))] } },
        orderBy: { createdAt: "desc" },
        select: { to: true, outcome: true, createdAt: true, error: true },
    });

    return rows.flatMap((row) => {
        // An account deleted mid-read comes back null; its invitations went with it.
        if (!row.account) return [];
        const record =
            records.find(
                (candidate) => candidate.to === row.email && candidate.createdAt >= row.createdAt,
            ) ?? null;
        return [
            {
                id: row.id,
                accountId: row.accountId,
                accountName: row.account.name,
                email: row.email,
                role: row.role,
                invitedByEmail: row.invitedByEmail,
                expiresAt: row.expiresAt.toISOString(),
                emailState: latestState(row.createdAt, record),
            },
        ];
    });
}

// A new link, the old one dead, emailed at once: what the account admin's
// Renew does, without the daily caps, because an operator is asking on purpose.
export async function resendInvitation(input: {
    // A plug-in's allowance of members for the account, or none (plugins/host.ts).
    allowance?: (accountId: string) => Promise<number | null>;
    invitationId: string;
    operatorId: string;
    sendMail: MailSender;
    log: Pick<FastifyBaseLogger, "error">;
    appUrl: string;
}): Promise<HandResult> {
    const found = await prisma.invitation.findFirst({
        where: { id: input.invitationId, acceptedAt: null, revokedAt: null },
        include: { account: { select: { name: true } } },
    });
    if (!found?.account) return { ok: false, status: 404, error: "No such invitation" };

    const renewed = await renewInvitation(
        found.accountId,
        found.id,
        new Date(),
        (await input.allowance?.(found.accountId)) ?? null,
    );
    if (!renewed.ok && renewed.reason === "missing")
        return { ok: false, status: 404, error: "No such invitation" };
    if (!renewed.ok)
        return { ok: false, status: 409, error: "That account has no room for another member" };

    const delivery = await emailInvitation({
        sendMail: input.sendMail,
        log: input.log,
        accountId: found.accountId,
        invitationId: renewed.invitation.id,
        message: {
            accountName: found.account.name,
            email: renewed.invitation.email,
            role: renewed.invitation.role as Role,
            link: invitationLink(input.appUrl, renewed.token),
            invitedByEmail: renewed.invitation.invitedByEmail,
        },
        operatorId: input.operatorId,
        skipCap: true,
    });
    // skipCap means "capped" cannot come back; it is folded into failed so the
    // type stays the page's three outcomes.
    return {
        ok: true,
        outcome: delivery.outcome === "capped" ? "failed" : delivery.outcome,
        error: delivery.error,
        to: renewed.invitation.email,
    };
}
