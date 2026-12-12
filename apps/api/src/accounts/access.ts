import type { Prisma } from "@prisma/client";
import type { Refused } from "../i18n/locale.ts";
import { prisma } from "../db.ts";

// An account member's role, weakest first. The order is the permission model:
// each role can do everything the ones before it can.
export const ROLES = ["read", "write", "admin"] as const;
export type Role = (typeof ROLES)[number];

const RANK: Record<Role, number> = { read: 0, write: 1, admin: 2 };

export function isRole(value: unknown): value is Role {
    return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function atLeast(role: Role, minimum: Role): boolean {
    return RANK[role] >= RANK[minimum];
}

export function roleLabel(role: Role): string {
    return role === "admin" ? "Admin" : role === "write" ? "Write" : "Read";
}

// One of the caller's accounts, as the switcher and /api/me show it.
// tokensAllowed: whether they may use access tokens there, an Admin always.
export type AccountRef = {
    id: string;
    name: string;
    role: Role;
    isOrganization: boolean;
    timeZone: string;
    tokensAllowed: boolean;
};

// An account is an organization once it has a verified domain;
// one row answers that.
const VERIFIED_ONE = { where: { status: "verified" }, select: { domain: true }, take: 1 } as const;

// Oldest first, so the fallback for a session with no usable account is the
// account someone has belonged to longest: for everyone who signed up before
// memberships existed, the account they always had.
export async function membershipsOf(userId: string): Promise<AccountRef[]> {
    const rows = await prisma.membership.findMany({
        where: { userId },
        select: {
            role: true,
            tokensAllowed: true,
            account: { select: { id: true, name: true, timeZone: true, domains: VERIFIED_ONE } },
        },
        orderBy: { createdAt: "asc" },
    });
    // Prisma loads a relation in its own query, so an account deleted between
    // the two comes back null despite its type. Skipped, not dereferenced: it is
    // gone, and a member browsing while an admin deletes it should not see a 500.
    return rows.flatMap((row) =>
        row.account
            ? [
                  {
                      id: row.account.id,
                      name: row.account.name,
                      role: row.role as Role,
                      isOrganization: row.account.domains.length > 0,
                      timeZone: row.account.timeZone,
                      tokensAllowed: row.role === "admin" || row.tokensAllowed,
                  },
              ]
            : [],
    );
}

// The session's account while it is still one of the caller's, else their
// oldest. Computed on every request and never written back: a cookie a GET
// rewrites never reaches the browser, because the web server forwards cookies
// only from actions.
export function pickCurrent(
    accounts: AccountRef[],
    sessionAccountId: string | undefined,
): AccountRef | null {
    return accounts.find((account) => account.id === sessionAccountId) ?? accounts[0] ?? null;
}

export async function currentAccount(
    userId: string,
    sessionAccountId: string | undefined,
): Promise<AccountRef | null> {
    return pickCurrent(await membershipsOf(userId), sessionAccountId);
}

// Why a request was refused, ready to send. A 404 for someone outside the
// account, the same answer as an id that does not exist, so ids cannot be
// probed. A 403 for a member whose role is too low, naming the role: they
// already know the thing exists, and the useful answer is why they cannot act
// on it.
export type Denied = { ok: false; status: 403 | 404 | 409 } & Refused;

const ROLE_IS = { read: "roleIsRead", write: "roleIsWrite", admin: "roleIsAdmin" } as const;

function tooLow(accountName: string, role: Role): Denied {
    const error = ROLE_IS[role];
    return { ok: false, status: 403, error, params: { account: accountName } };
}

export async function authorizeProject(
    userId: string,
    projectId: string,
    minimum: Role,
): Promise<
    | {
          ok: true;
          project: {
              id: string;
              kind: string;
              accountId: string;
              createdAt: Date;
              visitsFrom: Date | null;
              historyFrom: Date | null;
          };
          role: Role;
      }
    | Denied
> {
    // One query: the project, the caller's membership of its account, and the
    // first day of its imported history, where its reports may start.
    const project = await prisma.project.findUnique({
        where: { id: projectId },
        select: {
            id: true,
            kind: true,
            accountId: true,
            createdAt: true,
            visitsFrom: true,
            account: {
                select: {
                    name: true,
                    memberships: {
                        where: { userId },
                        select: {
                            role: true,
                            projects: { where: { projectId }, select: { projectId: true } },
                        },
                    },
                },
            },
            imports: {
                where: { status: "done", firstDay: { not: null } },
                orderBy: { firstDay: "asc" },
                take: 1,
                select: { firstDay: true },
            },
        },
    });

    // project.account is null if the account went between the two queries.
    const membership = project?.account?.memberships[0];
    const role = membership?.role as Role | undefined;
    // A project off a Read or Write member's list answers as one that does not
    // exist, before the role is weighed, so no answer tells them it is there.
    const listed = role === "admin" || (membership?.projects.length ?? 0) > 0;
    if (!project || !project.account || !role || !listed)
        return { ok: false, status: 404, error: "noSuchProject" };
    if (!atLeast(role, minimum)) return tooLow(project.account.name, role);

    return {
        ok: true,
        project: {
            id: project.id,
            kind: project.kind,
            accountId: project.accountId,
            createdAt: project.createdAt,
            visitsFrom: project.visitsFrom,
            historyFrom: project.imports[0]?.firstDay ?? null,
        },
        role,
    };
}

// The projects a member sees: all of the account's for an Admin, else those on
// their list. Every list of projects shown to a member goes through this.
export function visibleProjects(
    account: { id: string; role: Role },
    userId: string,
): Prisma.ProjectWhereInput {
    return account.role === "admin"
        ? { accountId: account.id }
        : { accountId: account.id, members: { some: { userId } } };
}

// Whether a member hears about a project, by email: an Admin always, anyone
// else when it is on their list.
export function mayReceive(
    member: { role: string; projects: { projectId: string }[] },
    projectId: string,
): boolean {
    return member.role === "admin" || member.projects.some((each) => each.projectId === projectId);
}

export async function authorizeAccount(
    userId: string,
    accountId: string,
    minimum: Role,
): Promise<{ ok: true; account: AccountRef } | Denied> {
    const membership = await prisma.membership.findUnique({
        where: { userId_accountId: { userId, accountId } },
        select: {
            role: true,
            tokensAllowed: true,
            account: { select: { name: true, timeZone: true, domains: VERIFIED_ONE } },
        },
    });

    // membership.account is null if the account went between the two queries.
    if (!membership || !membership.account)
        return { ok: false, status: 404, error: "noSuchAccount" };
    const role = membership.role as Role;
    if (!atLeast(role, minimum)) return tooLow(membership.account.name, role);

    return {
        ok: true,
        account: {
            id: accountId,
            name: membership.account.name,
            role,
            isOrganization: membership.account.domains.length > 0,
            timeZone: membership.account.timeZone,
            tokensAllowed: role === "admin" || membership.tokensAllowed,
        },
    };
}

// For routes that act on "my account" rather than one named in the URL: the
// project list, and creating a project.
export async function authorizeCurrent(
    userId: string,
    sessionAccountId: string | undefined,
    minimum: Role,
): Promise<{ ok: true; account: AccountRef } | Denied> {
    const account = await currentAccount(userId, sessionAccountId);
    if (!account) return { ok: false, status: 409, error: "notInAnyAccount" };
    if (!atLeast(account.role, minimum)) return tooLow(account.name, account.role);

    return { ok: true, account };
}
