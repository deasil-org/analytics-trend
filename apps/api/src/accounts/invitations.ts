import type { Locale } from "../i18n/locale.ts";
import { createHash, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import type { Role } from "./access.ts";
import type { ProjectAccess } from "./members.ts";
import { hashPassword, MIN_PASSWORD_LENGTH } from "./auth.ts";
import { withAccountLock } from "./members.ts";

// Seven days: a week to find the link in a chat or an inbox, short enough that
// a forgotten one stops working.
export const INVITATION_TTL_MS = 7 * 86_400_000;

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

// projects: what the invitation gives; "all" for an Admin, who sees every one.
export type InvitationView = {
    id: string;
    email: string;
    role: Role;
    invitedByEmail: string;
    expiresAt: string;
    projects: ProjectAccess;
};

// What view() needs of an invitation's projects.
const PROJECTS_SELECT = {
    projects: {
        select: { project: { select: { id: true, name: true } } },
        orderBy: { project: { createdAt: "asc" } },
    },
} as const;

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
    projects: { project: { id: string; name: string } }[];
}): InvitationView {
    return {
        id: row.id,
        email: row.email,
        role: row.role as Role,
        invitedByEmail: row.invitedByEmail,
        expiresAt: row.expiresAt.toISOString(),
        projects: row.role === "admin" ? "all" : row.projects.map(({ project }) => project),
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
        projects: string[];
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
            projects: { create: data.projects.map((projectId) => ({ projectId })) },
        },
        include: PROJECTS_SELECT,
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
        include: PROJECTS_SELECT,
    });
    return rows.map(view);
}

// The limit the team has reached, or null while it has room: a plug-in's
// allowance of members (plugins/host.ts). The core sets none of its own, so
// with no plug-in a team is never full. Called under the account lock, so two
// invitations at once cannot both take the last place.
async function full(
    tx: Tx,
    accountId: string,
    email: string,
    now: Date,
    allowance: number | null,
): Promise<number | null> {
    if (allowance === null) return null;
    const [members, open] = await Promise.all([
        tx.membership.count({ where: { accountId } }),
        tx.invitation.count({ where: { accountId, email: { not: email }, ...openWhere(now) } }),
    ]);
    return members + open >= allowance ? allowance : null;
}

export async function createInvitation(input: {
    accountId: string;
    email: string;
    role: Role;
    // The projects a Read or Write invitation gives: at least one, all of this
    // account's. An Admin's gives none, and sees every project.
    projects: string[];
    invitedBy: { id: string; email: string };
    now?: Date;
    // A plug-in's allowance of members, or null for none.
    allowance?: number | null;
}): Promise<
    | ({ ok: true } & Issued)
    | { ok: false; reason: "member" | "admin" | "unknown-project" }
    | { ok: false; reason: "seats"; limit: number }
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
        const problem = await projectsProblem(tx, accountId, input.role, input.projects);
        if (problem) return { ok: false, reason: problem } as const;

        // Checked before anything changes, and without this address: a re-invite
        // replaces its own invitation, so it never needs a new place.
        const limit = await full(tx, accountId, email, now, input.allowance ?? null);
        if (limit !== null) return { ok: false, reason: "seats", limit } as const;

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
            projects: input.role === "admin" ? [] : [...new Set(input.projects)],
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
    | { ok: false; reason: "seats"; limit: number }
> {
    return withAccountLock(accountId, async (tx) => {
        const old = await tx.invitation.findFirst({
            where: { id: invitationId, accountId, acceptedAt: null, revokedAt: null },
            include: { projects: { select: { projectId: true } } },
        });
        if (!old) return { ok: false, reason: "missing" } as const;
        // An open invitation keeps its own place. An expired one gave it up, so
        // renewing it needs a place like a new invitation does (review I1).
        const limit =
            old.expiresAt <= now ? await full(tx, accountId, old.email, now, allowance) : null;
        if (limit !== null) return { ok: false, reason: "seats", limit } as const;

        await tx.invitation.update({ where: { id: old.id }, data: { revokedAt: now } });
        const issued = await issue(tx, {
            accountId,
            email: old.email,
            role: old.role as Role,
            invitedBy: old.invitedBy,
            invitedByEmail: old.invitedByEmail,
            now,
            // The same projects: renewing never changes what it gives.
            projects: old.projects.map(({ projectId }) => projectId),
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
    // A Read or Write invitation none of whose projects is left: it cannot be
    // accepted, and the page says so.
    projectGone: boolean;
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
            _count: { select: { projects: true } },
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
        projectGone: row.role !== "admin" && row._count.projects === 0,
    };
}

export type Acceptance =
    | { ok: true; accountId: string }
    | { ok: false; reason: "closed" | "project-gone" }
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
        const existing = await tx.membership.findUnique({
            where: { userId_accountId: { userId, accountId } },
        });
        // What it gives, read before the link is used: with none of its
        // projects left it gives nothing, and stays open for an Admin to revoke.
        const projects = await givenProjects(tx, invitation);
        if (!existing && projects === null) return { ok: false, reason: "project-gone" };
        // A conditional update, as invite-code redemption does: the database
        // decides which of two simultaneous clicks claims the link.
        const claimed = await tx.invitation.updateMany({
            where: { id: invitation.id, ...openWhere(now) },
            data: { acceptedAt: now },
        });

        if (claimed.count === 0) {
            // The link is used up; if it made them a member, say they are in rather
            // than calling the link closed.
            return existing ? { ok: true, accountId } : { ok: false, reason: "closed" };
        }
        // An existing member keeps their role and projects: an invitation is not
        // a way to change either.
        if (!existing)
            await tx.membership.create({
                data: { userId, accountId, role: invitation.role, projects: given(projects) },
            });
        return { ok: true, accountId };
    });
}

export type InvitedSignup =
    | { ok: true; userId: string; accountId: string }
    | { ok: false; reason: "closed" | "weak" | "has-login" | "project-gone" };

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
            const projects = await givenProjects(tx, invitation);
            if (projects === null) return { ok: false, reason: "project-gone" };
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
                        create: {
                            accountId: invitation.accountId,
                            role: invitation.role,
                            projects: given(projects),
                        },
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

// Why a role and a list of projects cannot go together, or null when they can:
// an Admin has no list, and anyone else needs one, all of this account's.
export async function projectsProblem(
    tx: Tx,
    accountId: string,
    role: Role,
    projects: string[],
): Promise<"admin" | "unknown-project" | null> {
    if (role === "admin") return projects.length > 0 ? "admin" : null;
    const ids = [...new Set(projects)];
    if (ids.length === 0) return "unknown-project";
    const found = await tx.project.count({ where: { accountId, id: { in: ids } } });
    return found === ids.length ? null : "unknown-project";
}

// The projects an invitation gives now, as ids: "all" for an Admin's, and
// null for a Read or Write one none of whose projects is left.
async function givenProjects(
    tx: Tx,
    invitation: { id: string; role: string },
): Promise<string[] | "all" | null> {
    if (invitation.role === "admin") return "all";
    const rows = await tx.invitationProject.findMany({
        where: { invitationId: invitation.id },
        select: { projectId: true },
    });
    return rows.length > 0 ? rows.map(({ projectId }) => projectId) : null;
}

// A new membership's project rows, from givenProjects.
function given(projects: string[] | "all" | null) {
    return Array.isArray(projects)
        ? { create: projects.map((projectId) => ({ projectId })) }
        : undefined;
}
