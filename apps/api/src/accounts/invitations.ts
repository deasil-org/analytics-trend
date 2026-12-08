import type { Locale } from "../i18n/locale.ts";
import { isHosted } from "../edition.ts";
import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import type { Role } from "./access.ts";
import { hashPassword, MIN_PASSWORD_LENGTH } from "./auth.ts";
import { withAccountLock } from "./members.ts";

// Seven days: a week to find the link in a chat or an inbox, short enough that
// a forgotten one stops working.
export const INVITATION_TTL_MS = 7 * 86_400_000;

// On the free trial an account holds five people: whoever created it and four
// more. Open invitations count, since each holds a place for someone; revoking
// one or removing a member frees it. An account on a paid
// plan has no limit.
export const BETA_MEMBER_LIMIT = 5;

export function hashInvitationToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

export function invitationLink(appUrl: string, token: string): string {
    return `${appUrl.replace(/\/+$/, "")}/invitations/${token}`;
}

// How many invitation emails may go out in a day: to any one address from an
// account, from an account in all, and from the whole service. Every created
// or renewed link is its own row, so the rows are the count. Past any limit
// the link is still made and shown; it just is not emailed. Without the
// first, Renew is a button that mails a stranger each time it is pressed; the
// second keeps one account from spending the whole sending reputation; and
// the third bounds what many accounts can send together, now that signing up
// is free.
export const MAX_EMAILS_PER_ADDRESS_PER_DAY = 3;
export const MAX_EMAILS_PER_ACCOUNT_PER_DAY = 50;
export const MAX_INVITATION_EMAILS_PER_DAY = 200;

export async function mayEmailInvitation(
    accountId: string,
    email: string,
    now = new Date(),
): Promise<boolean> {
    const since = new Date(now.getTime() - 86_400_000);
    const [toAddress, fromAccount, fromService] = await Promise.all([
        prisma.invitation.count({ where: { accountId, email, createdAt: { gt: since } } }),
        prisma.invitation.count({ where: { accountId, createdAt: { gt: since } } }),
        // Emailed links only, across every account: a link made without an email
        // costs the service nothing, and counting it would let one login use up
        // every other account's invitations for the day (review I3).
        prisma.invitation.count({ where: { emailedAt: { gt: since } } }),
    ]);
    // The first two are counted after the new link's own row was written, so
    // their limits are <=. The new link is not emailed yet, so the service's
    // count does not include it, and its limit is <.
    return (
        toAddress <= MAX_EMAILS_PER_ADDRESS_PER_DAY &&
        fromAccount <= MAX_EMAILS_PER_ACCOUNT_PER_DAY &&
        fromService < MAX_INVITATION_EMAILS_PER_DAY
    );
}

export type InvitationView = {
    id: string;
    email: string;
    role: Role;
    invitedByEmail: string;
    expiresAt: string;
};

type Tx = Prisma.TransactionClient;
type Issued = { invitation: InvitationView; token: string };

function openWhere(now: Date) {
    return { acceptedAt: null, revokedAt: null, expiresAt: { gt: now } };
}

function view(row: {
    id: string;
    email: string;
    role: string;
    invitedByEmail: string;
    expiresAt: Date;
}): InvitationView {
    return {
        id: row.id,
        email: row.email,
        role: row.role as Role,
        invitedByEmail: row.invitedByEmail,
        expiresAt: row.expiresAt.toISOString(),
    };
}

async function issue(
    tx: Tx,
    data: {
        accountId: string;
        email: string;
        role: Role;
        invitedBy: string | null;
        invitedByEmail: string;
        now: Date;
    },
): Promise<Issued> {
    // 32 random bytes, base64url so it survives a URL and a chat client's line
    // wrapping without escaping.
    const token = randomBytes(32).toString("base64url");
    const row = await tx.invitation.create({
        data: {
            accountId: data.accountId,
            email: data.email,
            role: data.role,
            tokenHash: hashInvitationToken(token),
            invitedBy: data.invitedBy,
            invitedByEmail: data.invitedByEmail,
            expiresAt: new Date(data.now.getTime() + INVITATION_TTL_MS),
            createdAt: data.now,
        },
    });
    return { invitation: view(row), token };
}

export async function openInvitations(
    accountId: string,
    now = new Date(),
): Promise<InvitationView[]> {
    const rows = await prisma.invitation.findMany({
        where: { accountId, ...openWhere(now) },
        orderBy: { createdAt: "asc" },
    });
    return rows.map(view);
}

// Whether the account has no place left for this address: members plus open
// invitations to anyone else, against the beta's limit. An account on a paid
// plan has unlimited members, as the pricing page says, so it is never full.
// Called under the account lock, so two invitations at once cannot both take
// the last place.
// The limit the team has reached, or null while it has room: the hosted
// trial's own (below), or a plug-in's allowance (plugins/host.ts), whichever
// is reached, the smaller if both are.
// Whose limit a full team reached: the hosted trial's, or a plug-in's, whose
// refusal says nothing of a trial.
export type SeatLimit = "trial" | "plugin";

async function full(
    tx: Tx,
    accountId: string,
    email: string,
    now: Date,
    allowance: number | null,
): Promise<{ limit: number; by: SeatLimit } | null> {
    const limits: { limit: number; by: SeatLimit }[] = [];
    // A self-hosted copy has every plan's allowance, so the trial's limit is only ever analyticstrend.com's.
    if (isHosted()) {
        const account = await tx.account.findUnique({
            where: { id: accountId },
            select: { plan: true },
        });
        if (account?.plan === "trial") limits.push({ limit: BETA_MEMBER_LIMIT, by: "trial" });
    }
    if (allowance !== null) limits.push({ limit: allowance, by: "plugin" });
    if (limits.length === 0) return null;
    const [members, open] = await Promise.all([
        tx.membership.count({ where: { accountId } }),
        tx.invitation.count({ where: { accountId, email: { not: email }, ...openWhere(now) } }),
    ]);
    const reached = limits
        .filter(({ limit }) => members + open >= limit)
        .toSorted((a, b) => a.limit - b.limit);
    return reached[0] ?? null;
}

export async function createInvitation(input: {
    accountId: string;
    email: string;
    role: Role;
    invitedBy: { id: string; email: string };
    now?: Date;
    // A plug-in's allowance of members, or null for none.
    allowance?: number | null;
}): Promise<
    | ({ ok: true } & Issued)
    | { ok: false; reason: "member" }
    | { ok: false; reason: "seats"; limit: number; by: SeatLimit }
> {
    const now = input.now ?? new Date();
    const email = input.email.trim().toLowerCase();
    const { accountId } = input;

    // Under the account lock, so revoke-then-create is one step: two admins
    // inviting the same address at once still leave one open invitation.
    return withAccountLock(accountId, async (tx) => {
        const member = await tx.membership.findFirst({
            where: { accountId, user: { email } },
            select: { userId: true },
        });
        if (member) return { ok: false, reason: "member" } as const;

        // Checked before anything changes, and without this address: a re-invite
        // replaces its own invitation, so it never needs a new place.
        const reached = await full(tx, accountId, email, now, input.allowance ?? null);
        if (reached) return { ok: false, reason: "seats", ...reached } as const;

        await tx.invitation.updateMany({
            where: { accountId, email, acceptedAt: null, revokedAt: null },
            data: { revokedAt: now },
        });
        const issued = await issue(tx, {
            accountId,
            email,
            role: input.role,
            invitedBy: input.invitedBy.id,
            invitedByEmail: input.invitedBy.email,
            now,
        });
        return { ok: true, ...issued } as const;
    });
}

// A new link and a new seven days for the same address and role. Works on an
// expired invitation too: that is when it is most often wanted.
export async function renewInvitation(
    accountId: string,
    invitationId: string,
    now = new Date(),
    allowance: number | null = null,
): Promise<
    | ({ ok: true } & Issued)
    | { ok: false; reason: "missing" }
    | { ok: false; reason: "seats"; limit: number; by: SeatLimit }
> {
    return withAccountLock(accountId, async (tx) => {
        const old = await tx.invitation.findFirst({
            where: { id: invitationId, accountId, acceptedAt: null, revokedAt: null },
        });
        if (!old) return { ok: false, reason: "missing" } as const;
        // An open invitation keeps its own place. An expired one gave it up, so
        // renewing it needs a place like a new invitation does (review I1).
        const reached =
            old.expiresAt <= now ? await full(tx, accountId, old.email, now, allowance) : null;
        if (reached) return { ok: false, reason: "seats", ...reached } as const;

        await tx.invitation.update({ where: { id: old.id }, data: { revokedAt: now } });
        const issued = await issue(tx, {
            accountId,
            email: old.email,
            role: old.role as Role,
            invitedBy: old.invitedBy,
            invitedByEmail: old.invitedByEmail,
            now,
        });
        return { ok: true, ...issued } as const;
    });
}

export async function revokeInvitation(
    accountId: string,
    invitationId: string,
    now = new Date(),
): Promise<boolean> {
    const result = await prisma.invitation.updateMany({
        where: { id: invitationId, accountId, acceptedAt: null, revokedAt: null },
        data: { revokedAt: now },
    });
    return result.count === 1;
}

export type InvitationSummary = {
    accountName: string;
    email: string;
    role: Role;
    invitedByEmail: string;
    open: boolean;
    hasLogin: boolean;
};

// What the public invitation page shows. Only someone holding the link can
// ask, and the link is a 32-byte secret, so saying whether the address has a
// login tells them nothing they could not learn by trying to sign in.
export async function readInvitation(
    token: string,
    now = new Date(),
): Promise<InvitationSummary | null> {
    const row = await prisma.invitation.findUnique({
        where: { tokenHash: hashInvitationToken(token) },
        select: {
            email: true,
            role: true,
            invitedByEmail: true,
            expiresAt: true,
            acceptedAt: true,
            revokedAt: true,
            account: { select: { name: true } },
        },
    });
    // row.account is null if the account went between the two queries.
    if (!row || !row.account) return null;

    const login = await prisma.user.findUnique({
        where: { email: row.email },
        select: { id: true },
    });
    return {
        accountName: row.account.name,
        email: row.email,
        role: row.role as Role,
        invitedByEmail: row.invitedByEmail,
        open: !row.acceptedAt && !row.revokedAt && row.expiresAt > now,
        hasLogin: login !== null,
    };
}

export type Acceptance =
    | { ok: true; accountId: string }
    | { ok: false; reason: "closed" }
    | { ok: false; reason: "wrong-email"; email: string };

export async function acceptInvitation(
    token: string,
    userId: string,
    now = new Date(),
): Promise<Acceptance> {
    const invitation = await prisma.invitation.findUnique({
        where: { tokenHash: hashInvitationToken(token) },
    });
    if (!invitation) return { ok: false, reason: "closed" };

    // Only the address it was sent to: that address is what the admin chose,
    // and what stage two's domain label is judged on.
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (user?.email !== invitation.email) {
        return { ok: false, reason: "wrong-email", email: invitation.email };
    }

    const { accountId } = invitation;
    return prisma.$transaction(async (tx): Promise<Acceptance> => {
        // A conditional update, as invite-code redemption does: the database
        // decides which of two simultaneous clicks claims the link.
        const claimed = await tx.invitation.updateMany({
            where: { id: invitation.id, ...openWhere(now) },
            data: { acceptedAt: now },
        });
        const existing = await tx.membership.findUnique({
            where: { userId_accountId: { userId, accountId } },
        });

        if (claimed.count === 0) {
            // The link is used up; if it made them a member, say they are in rather
            // than calling the link closed.
            return existing ? { ok: true, accountId } : { ok: false, reason: "closed" };
        }
        // An existing member keeps their role: an invitation is not a way to
        // change one.
        if (!existing)
            await tx.membership.create({ data: { userId, accountId, role: invitation.role } });
        return { ok: true, accountId };
    });
}

export type InvitedSignup =
    | { ok: true; userId: string; accountId: string }
    | { ok: false; reason: "closed" | "weak" | "has-login" };

// A new login made from an invitation: no beta code, because an admin vouched
// for this address. The address is the invitation's, never typed.
export async function signUpWithInvitation(
    token: string,
    password: string,
    now = new Date(),
    locale: Locale = "en",
): Promise<InvitedSignup> {
    const invitation = await prisma.invitation.findUnique({
        where: { tokenHash: hashInvitationToken(token) },
    });
    if (
        !invitation ||
        invitation.acceptedAt ||
        invitation.revokedAt ||
        invitation.expiresAt <= now
    ) {
        return { ok: false, reason: "closed" };
    }
    if (
        await prisma.user.findUnique({ where: { email: invitation.email }, select: { id: true } })
    ) {
        return { ok: false, reason: "has-login" };
    }
    if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, reason: "weak" };

    const passwordHash = await hashPassword(password);
    try {
        return await prisma.$transaction(async (tx): Promise<InvitedSignup> => {
            const claimed = await tx.invitation.updateMany({
                where: { id: invitation.id, ...openWhere(now) },
                data: { acceptedAt: now },
            });
            if (claimed.count === 0) return { ok: false, reason: "closed" };

            const user = await tx.user.create({
                data: {
                    email: invitation.email,
                    passwordHash,
                    // The invitation page's language, the inviter's.
                    locale,
                    // Not confirmed: the inviter sees this link too, so opening it
                    // proves nothing about who reads mail at the address. The route
                    // sends a confirmation email instead (open beta review I5).
                    memberships: {
                        create: { accountId: invitation.accountId, role: invitation.role },
                    },
                },
            });
            return { ok: true, userId: user.id, accountId: invitation.accountId };
        });
    } catch (error) {
        // A login for this address appeared between the check and the insert.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            return { ok: false, reason: "has-login" };
        }
        throw error;
    }
}
