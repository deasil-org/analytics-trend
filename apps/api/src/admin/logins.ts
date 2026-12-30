import { Prisma } from "@prisma/client";
import { prisma } from "../db.ts";
import { TWO_FACTOR_SELECT, twoFactorState, type TwoFactorState } from "../two-factor/reset.ts";

// Every login and the state of its emails, for the operator.

export const LOGINS_PER_PAGE = 100;

export type EmailState = {
    status: "sent" | "logged" | "suppressed" | "failed" | "not-recorded";
    at: string;
    error: string | null;
} | null;

export type LoginRow = {
    id: string;
    email: string;
    createdAt: string;
    emailConfirmedAt: string | null;
    isOperator: boolean;
    accounts: { name: string; role: string }[];
    confirmation: EmailState;
    reset: EmailState;
    // The latest confirmation or reset link was never delivered, and is still
    // wanted: the address is unconfirmed, or the reset was never completed.
    waiting: boolean;
    // On, not set up yet, or a reset that waits.
    twoFactor: TwoFactorState;
};

type Record = { kind: string; outcome: string; createdAt: Date; error: string | null };

// The outcome column is free text, so a value this code does not know (written
// by a newer version, say) reads as not recorded: nobody can say it arrived.
const RECORDED = ["sent", "logged", "suppressed", "failed"] as const;
function recordedStatus(outcome: string): NonNullable<EmailState>["status"] {
    return RECORDED.find((known) => known === outcome) ?? "not-recorded";
}

// The record is written after the link is made, so a record at or after the
// latest link is that link's. A link newer than every record was made before
// recording began, or its record could not be written: either way, nobody
// knows it arrived.
export function latestState(
    latestLink: Date | null,
    latestRecord: { outcome: string; createdAt: Date; error: string | null } | null,
): EmailState {
    if (latestLink && (!latestRecord || latestRecord.createdAt < latestLink)) {
        return { status: "not-recorded", at: latestLink.toISOString(), error: null };
    }
    if (!latestRecord) return null;
    return {
        status: recordedStatus(latestRecord.outcome),
        at: latestRecord.createdAt.toISOString(),
        error: latestRecord.error,
    };
}

const LOGIN_SELECT = {
    id: true,
    email: true,
    createdAt: true,
    emailConfirmedAt: true,
    passwordChangedAt: true,
    isOperator: true,
    ...TWO_FACTOR_SELECT,
    memberships: {
        select: { role: true, account: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
    },
    emailConfirmations: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
    passwordResetTokens: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true, usedAt: true },
    },
    emailLogs: {
        where: { kind: { in: ["confirmation", "reset"] } },
        orderBy: { createdAt: "desc" },
        select: { kind: true, outcome: true, createdAt: true, error: true },
    },
} satisfies Prisma.UserSelect;

type Loaded = {
    id: string;
    email: string;
    createdAt: Date;
    emailConfirmedAt: Date | null;
    passwordChangedAt: Date | null;
    isOperator: boolean;
    memberships: { role: string; account: { name: string } | null }[];
    emailConfirmations: { createdAt: Date }[];
    passwordResetTokens: { createdAt: Date; usedAt: Date | null }[];
    emailLogs: Record[];
    totpEnabledAt: Date | null;
    twoFactorResets: { dueAt: Date | null }[];
};

function toRow(user: Loaded): LoginRow {
    const lastOf = (kind: string) => user.emailLogs.find((row) => row.kind === kind) ?? null;
    const confirmation = latestState(
        user.emailConfirmations[0]?.createdAt ?? null,
        lastOf("confirmation"),
    );
    const resetToken = user.passwordResetTokens[0];
    const reset = latestState(resetToken?.createdAt ?? null, lastOf("reset"));

    const resetOpen = Boolean(
        resetToken &&
        !resetToken.usedAt &&
        !(user.passwordChangedAt && user.passwordChangedAt >= resetToken.createdAt),
    );
    const undelivered = (state: EmailState) => state !== null && state.status !== "sent";

    return {
        id: user.id,
        email: user.email,
        createdAt: user.createdAt.toISOString(),
        emailConfirmedAt: user.emailConfirmedAt?.toISOString() ?? null,
        isOperator: user.isOperator,
        // An account deleted mid-read comes back null: Prisma loads each relation
        // in its own query.
        accounts: user.memberships.flatMap((membership) =>
            membership.account ? [{ name: membership.account.name, role: membership.role }] : [],
        ),
        confirmation,
        reset,
        waiting:
            (!user.emailConfirmedAt && undelivered(confirmation)) ||
            (resetOpen && undelivered(reset)),
        twoFactor: twoFactorState(user),
    };
}

// Prisma passes a contains search to LIKE as it is, so % and _ would match
// anything; escaped, a search means the characters typed.
export function escapeLike(term: string): string {
    return term.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export async function listLogins(options: {
    search?: string;
    waiting?: boolean;
    page?: number;
}): Promise<{ logins: LoginRow[]; hasMore: boolean }> {
    const search = options.search?.trim().toLowerCase();
    const page = options.page ?? 1;

    // Every matching login is read and the waiting filter applied here, because
    // "waiting" depends on three tables. Fine for a few hundred logins;
    // past a few thousand, the filter and paging belong in SQL.
    const users = await prisma.user.findMany({
        where: search ? { email: { contains: escapeLike(search) } } : {},
        select: LOGIN_SELECT,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    });

    const rows = users.map((user) => toRow(user)).filter((row) => !options.waiting || row.waiting);
    const start = (page - 1) * LOGINS_PER_PAGE;
    return {
        logins: rows.slice(start, start + LOGINS_PER_PAGE),
        hasMore: rows.length > start + LOGINS_PER_PAGE,
    };
}

export type HistoryRow = {
    kind: string;
    outcome: string;
    late: boolean;
    error: string | null;
    operatorEmail: string | null;
    at: string;
};

export async function loginDetail(
    id: string,
): Promise<{ login: LoginRow; history: HistoryRow[] } | null> {
    const [user, records] = await Promise.all([
        prisma.user.findUnique({ where: { id }, select: LOGIN_SELECT }),
        prisma.emailLog.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" } }),
    ]);
    if (!user) return null;

    const operatorIds = [
        ...new Set(records.flatMap((row) => (row.operatorId ? [row.operatorId] : []))),
    ];
    const operators = operatorIds.length
        ? await prisma.user.findMany({
              where: { id: { in: operatorIds } },
              select: { id: true, email: true },
          })
        : [];
    const emailOf = new Map(operators.map((operator) => [operator.id, operator.email]));

    return {
        login: toRow(user),
        history: records.map((row) => ({
            kind: row.kind,
            outcome: row.outcome,
            late: row.late,
            error: row.error,
            // An operator since deleted still sent it; the record says so without a name.
            operatorEmail: row.operatorId
                ? (emailOf.get(row.operatorId) ?? "a former operator")
                : null,
            at: row.createdAt.toISOString(),
        })),
    };
}
