import type { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { localeOr, type Locale } from "../i18n/locale.ts";
import type { Role } from "./access.ts";
import { projectsProblem } from "./invitations.ts";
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

// What a member or an invitation may see: "all" for an Admin, else the
// projects on their list.
export type ProjectAccess = "all" | { id: string; name: string }[];

// A list of project ids as a request sends it: at least one, no repeats.
export function parseProjects(value: unknown): string[] | null {
    if (!Array.isArray(value) || value.length === 0) return null;
    if (!value.every((id) => typeof id === "string" && id.length > 0)) return null;
    return [...new Set(value as string[])];
}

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
        // An Admin sees every project and keeps no list. Someone who stops
        // being one keeps what they saw: every project the account has now.
        if (role === "admin") {
            await tx.membershipProject.deleteMany({ where: { userId, accountId } });
        } else if (membership.role === "admin") {
            const projects = await tx.project.findMany({
                where: { accountId },
                select: { id: true },
            });
            await tx.membershipProject.createMany({
                data: projects.map(({ id }) => ({ userId, accountId, projectId: id })),
                skipDuplicates: true,
            });
        }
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

// An Admin choosing a Read or Write member's projects: the list replaces the
// one they had. An Admin has none to choose.
export async function setProjects(
    accountId: string,
    userId: string,
    projects: string[],
): Promise<MemberChange | { ok: false; reason: "admin" | "unknown-project" }> {
    return withAccountLock(accountId, async (tx) => {
        const where = { userId_accountId: { userId, accountId } };
        const membership = await tx.membership.findUnique({ where, select: { role: true } });
        if (!membership) return { ok: false, reason: "not-member" } as const;
        const problem = await projectsProblem(tx, accountId, membership.role as Role, projects);
        if (problem) return { ok: false, reason: problem } as const;
        await tx.membershipProject.deleteMany({ where: { userId, accountId } });
        await tx.membershipProject.createMany({
            data: projects.map((projectId) => ({ userId, accountId, projectId })),
        });
        return { ok: true } as const;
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
    projects: ProjectAccess;
};

export async function listMembers(accountId: string): Promise<MemberView[]> {
    const rows = await prisma.membership.findMany({
        where: { accountId },
        select: {
            role: true,
            tokensAllowed: true,
            createdAt: true,
            user: { select: { id: true, email: true, ...TWO_FACTOR_SELECT } },
            projects: {
                select: { project: { select: { id: true, name: true } } },
                orderBy: { project: { createdAt: "asc" } },
            },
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
                      projects:
                          row.role === "admin" ? "all" : row.projects.map(({ project }) => project),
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
