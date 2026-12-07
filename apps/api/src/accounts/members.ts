import type { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { localeOr, type Locale } from "../i18n/locale.ts";
import type { Role } from "./access.ts";
import { TWO_FACTOR_SELECT, twoFactorState, type TwoFactorState } from "../two-factor/reset.ts";

type Tx = Prisma.TransactionClient;

// Runs `work` holding the account's row lock, so membership changes on one
// account happen one at a time. That is the whole defence of "at least one
// admin": two admins demoting each other at the same instant would each see
// the other still an admin and both succeed, leaving none. With the lock, the
// second waits, then counts again and is refused.
export async function withAccountLock<T>(
    accountId: string,
    work: (tx: Tx) => Promise<T>,
): Promise<T> {
    return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Account" WHERE "id" = ${accountId} FOR UPDATE`;
        return work(tx);
    });
}

export type MemberChange = { ok: true } | { ok: false; reason: "not-member" | "last-admin" };

async function isLastAdmin(tx: Tx, accountId: string, userId: string): Promise<boolean> {
    const admins = await tx.membership.findMany({
        where: { accountId, role: "admin" },
        select: { userId: true },
    });
    return admins.length === 1 && admins[0]!.userId === userId;
}

export async function changeRole(
    accountId: string,
    userId: string,
    role: Role,
): Promise<MemberChange> {
    return withAccountLock(accountId, async (tx) => {
        const where = { userId_accountId: { userId, accountId } };
        const membership = await tx.membership.findUnique({
            where,
            select: { role: true, tokensAllowed: true },
        });
        if (!membership) return { ok: false, reason: "not-member" };
        if (role !== "admin" && (await isLastAdmin(tx, accountId, userId))) {
            return { ok: false, reason: "last-admin" };
        }

        await tx.membership.update({ where, data: { role } });
        // An Admin may always have tokens. One who stops being Admin keeps them
        // only if the switch allows them anyway.
        if (role !== "admin" && !membership.tokensAllowed)
            await tx.accessToken.deleteMany({ where: { userId, accountId } });
        return { ok: true };
    });
}

// An Admin allowing a member access tokens, or taking them away. Turning it
// off deletes the member's tokens in the account in the same transaction, so
// none outlives the permission. An Admin's own tokens stay: an
// Admin may always have them.
export async function setTokensAllowed(
    accountId: string,
    userId: string,
    allowed: boolean,
): Promise<MemberChange> {
    return withAccountLock(accountId, async (tx) => {
        const where = { userId_accountId: { userId, accountId } };
        const membership = await tx.membership.findUnique({ where, select: { role: true } });
        if (!membership) return { ok: false, reason: "not-member" };
        await tx.membership.update({ where, data: { tokensAllowed: allowed } });
        if (!allowed && membership.role !== "admin")
            await tx.accessToken.deleteMany({ where: { userId, accountId } });
        return { ok: true };
    });
}

// Removing someone, and someone leaving, are the same change.
export async function removeMember(accountId: string, userId: string): Promise<MemberChange> {
    return withAccountLock(accountId, async (tx) => {
        const where = { userId_accountId: { userId, accountId } };
        const membership = await tx.membership.findUnique({ where, select: { role: true } });
        if (!membership) return { ok: false, reason: "not-member" };
        if (await isLastAdmin(tx, accountId, userId)) return { ok: false, reason: "last-admin" };

        await tx.membership.delete({ where });
        return { ok: true };
    });
}

// twoFactor: on, none (not set up since launch) or a reset that waits.
export type MemberView = {
    userId: string;
    email: string;
    role: Role;
    joinedAt: string;
    tokensAllowed: boolean;
    twoFactor: TwoFactorState;
};

export async function listMembers(accountId: string): Promise<MemberView[]> {
    const rows = await prisma.membership.findMany({
        where: { accountId },
        select: {
            role: true,
            tokensAllowed: true,
            createdAt: true,
            user: { select: { id: true, email: true, ...TWO_FACTOR_SELECT } },
        },
        orderBy: { createdAt: "asc" },
    });
    // A login deleted between the membership query and the user query comes
    // back null despite its type (Prisma loads relations separately); it has
    // left, so it is not listed.
    return rows.flatMap((row) =>
        row.user
            ? [
                  {
                      userId: row.user.id,
                      email: row.user.email,
                      role: row.role as Role,
                      joinedAt: row.createdAt.toISOString(),
                      tokensAllowed: row.tokensAllowed,
                      twoFactor: twoFactorState(row.user),
                  },
              ]
            : [],
    );
}

/**
 * The account's admins who confirmed their address, each with the language
 * they read: who hears about the account's own business, such as its plan.
 */
export async function accountAdmins(
    accountId: string,
): Promise<{ userId: string; email: string; locale: Locale }[]> {
    const admins = await prisma.membership.findMany({
        where: { accountId, role: "admin", user: { emailConfirmedAt: { not: null } } },
        select: { user: { select: { id: true, email: true, locale: true } } },
        orderBy: { createdAt: "asc" },
    });
    return admins.flatMap((admin) =>
        admin.user
            ? [
                  {
                      userId: admin.user.id,
                      email: admin.user.email,
                      locale: localeOr(admin.user.locale),
                  },
              ]
            : [],
    );
}
