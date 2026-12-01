import { localeOr, translateError, type Locale } from "../i18n/locale.ts";
import {
    isInside,
    isUnder,
    normalizeDomain,
    protectedError,
    protectedMatch,
} from "../accounts/domains.ts";
import { prisma } from "../db.ts";

export type DomainRequest = {
    accountId: string;
    accountName: string;
    domain: string;
    requestedByEmail: string | null;
    requestedAt: string;
    members: number;
    // The strongest sign a request is genuine: people already there.
    membersAtDomain: number;
};

// The whole queue, or with `only` the one request an operator notice is about.
export async function pendingRequests(only?: {
    accountId: string;
    domain: string;
}): Promise<DomainRequest[]> {
    const rows = await prisma.accountDomain.findMany({
        where: { status: "pending", ...only },
        orderBy: { requestedAt: "asc" },
        select: {
            accountId: true,
            domain: true,
            requestedBy: true,
            requestedAt: true,
            account: {
                select: {
                    name: true,
                    memberships: { select: { user: { select: { email: true } } } },
                },
            },
        },
    });

    const requesterIds = rows.flatMap((row) => (row.requestedBy ? [row.requestedBy] : []));
    const requesters = await prisma.user.findMany({
        where: { id: { in: requesterIds } },
        select: { id: true, email: true },
    });
    const emailOf = new Map(requesters.map((user) => [user.id, user.email]));

    // Relations load in separate queries, so an account or login deleted
    // mid-read comes back null despite its type; either is simply gone.
    return rows.flatMap((row) => {
        if (!row.account) return [];
        const emails = row.account.memberships.flatMap((membership) =>
            membership.user ? [membership.user.email] : [],
        );
        return {
            accountId: row.accountId,
            accountName: row.account.name,
            domain: row.domain,
            requestedByEmail: row.requestedBy ? (emailOf.get(row.requestedBy) ?? null) : null,
            requestedAt: (row.requestedAt ?? new Date(0)).toISOString(),
            members: emails.length,
            membersAtDomain: emails.filter((email) => isInside(email, [row.domain])).length,
        };
    });
}

export async function operatorEmails(): Promise<string[]> {
    const operators = await prisma.user.findMany({
        where: { isOperator: true },
        select: { email: true },
    });
    return operators.map((operator) => operator.email);
}

// Whoever asked for approval, to hear the decision. Null when nobody did (a
// row from before requests were recorded) or their login is gone.
export async function requesterOf(
    accountId: string,
    domain: string,
): Promise<{ email: string; locale: Locale; accountName: string } | null> {
    const row = await prisma.accountDomain.findUnique({
        where: { accountId_domain: { accountId, domain } },
        select: { requestedBy: true, account: { select: { name: true } } },
    });
    if (!row?.requestedBy || !row.account) return null;
    const user = await prisma.user.findUnique({
        where: { id: row.requestedBy },
        select: { email: true, locale: true },
    });
    return user
        ? { email: user.email, locale: localeOr(user.locale), accountName: row.account.name }
        : null;
}

export async function countPending(): Promise<number> {
    return prisma.accountDomain.count({ where: { status: "pending" } });
}

type Refusal = { ok: false; status: 400 | 404 | 409; error: string };

export async function approveDomain(
    accountId: string,
    domain: string,
    now = new Date(),
): Promise<{ ok: true } | Refusal> {
    const where = { accountId_domain: { accountId, domain } };
    const row = await prisma.accountDomain.findUnique({ where });
    if (!row || row.status !== "pending")
        return { ok: false, status: 404, error: "No such request" };

    // Checked again here, not only when the domain was added: the list may have
    // grown since, and approval must never verify a public provider.
    const match = await protectedMatch(domain);
    if (match) return { ok: false, status: 409, error: protectedError(match) };

    await prisma.accountDomain.update({
        where,
        data: {
            status: "verified",
            method: "approval",
            verifiedAt: now,
            reviewedAt: now,
            rejectedReason: null,
        },
    });
    return { ok: true };
}

const MAX_REASON_LENGTH = 200;

export async function rejectDomain(
    accountId: string,
    domain: string,
    reason: string,
    now = new Date(),
): Promise<{ ok: true } | Refusal> {
    const trimmed = reason.trim();
    if (!trimmed || trimmed.length > MAX_REASON_LENGTH) {
        return {
            ok: false,
            status: 400,
            error: `Give a reason the admin will see, up to ${MAX_REASON_LENGTH} characters`,
        };
    }

    const result = await prisma.accountDomain.updateMany({
        where: { accountId, domain, status: "pending" },
        data: { status: "rejected", rejectedReason: trimmed, reviewedAt: now },
    });
    if (result.count === 0) return { ok: false, status: 404, error: "No such request" };
    return { ok: true };
}

export async function listProtected(): Promise<string[]> {
    const rows = await prisma.protectedDomain.findMany({
        select: { domain: true },
        orderBy: { domain: "asc" },
    });
    return rows.map((row) => row.domain);
}

export type Claim = { accountName: string; domain: string; status: string };

// Protecting a domain accounts have already claimed shows those claims first;
// confirming rejects every one of them, verified ones included, because a
// public provider cannot be anyone's domain.
export async function protectDomain(
    input: string,
    confirm: boolean,
    now = new Date(),
): Promise<
    { ok: true; domain: string; rejectedClaims: number } | (Refusal & { claims?: Claim[] })
> {
    const normalized = normalizeDomain(input);
    if (!normalized.ok) return { ok: false, status: 400, error: translateError("en", normalized) };
    const { domain } = normalized;

    if (await prisma.protectedDomain.findUnique({ where: { domain } })) {
        return { ok: false, status: 409, error: `${domain} is already protected` };
    }

    const rows = await prisma.accountDomain.findMany({
        where: {
            status: { not: "rejected" },
            OR: [{ domain }, { domain: { endsWith: `.${domain}` } }],
        },
        select: {
            accountId: true,
            domain: true,
            status: true,
            account: { select: { name: true } },
        },
    });
    const claims = rows.filter((row) => isUnder(row.domain, domain));

    if (claims.length > 0 && !confirm) {
        const one = claims.length === 1;
        return {
            ok: false,
            status: 409,
            error: `${claims.length} ${one ? "account has" : "accounts have"} claimed ${domain}. Protecting it rejects ${one ? "that claim" : "those claims"}.`,
            claims: claims.map((row) => ({
                accountName: row.account.name,
                domain: row.domain,
                status: row.status,
            })),
        };
    }

    await prisma.$transaction([
        prisma.protectedDomain.create({ data: { domain, createdAt: now } }),
        ...claims.map((row) =>
            prisma.accountDomain.update({
                where: { accountId_domain: { accountId: row.accountId, domain: row.domain } },
                data: {
                    status: "rejected",
                    rejectedReason: "protected provider",
                    method: null,
                    verifiedAt: null,
                    reviewedAt: now,
                },
            }),
        ),
    ]);
    return { ok: true, domain, rejectedClaims: claims.length };
}

export async function unprotectDomain(domain: string): Promise<boolean> {
    const result = await prisma.protectedDomain.deleteMany({ where: { domain } });
    return result.count === 1;
}
