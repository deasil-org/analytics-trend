import { prisma } from "../db.ts";
import { openSecret, sealSecret } from "./crypto.ts";
import { hashRecoveryCode, newRecoveryCodes, normaliseRecoveryCode } from "./recovery.ts";

// A login's second factor in the database. The secret is
// only ever stored sealed and recovery codes only hashed; every reset leaves a
// TwoFactorReset row, which is also the record of who reset it.

export type Factor = { secret: string; enabledAt: Date; lastStep: number | null };
export type ResetHow = { kind: "self" | "admin" | "operator"; byUserId?: string };

export async function factorOf(userId: string): Promise<Factor | null> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { totpSecret: true, totpEnabledAt: true, totpLastStep: true },
    });
    if (!user?.totpSecret || !user.totpEnabledAt) return null;
    return {
        secret: openSecret(user.totpSecret),
        enabledAt: user.totpEnabledAt,
        lastStep: user.totpLastStep,
    };
}

async function writeRecoveryCodes(userId: string): Promise<string[]> {
    const codes = newRecoveryCodes();
    await prisma.$transaction([
        prisma.recoveryCode.deleteMany({ where: { userId } }),
        prisma.recoveryCode.createMany({
            data: codes.map((code) => ({ userId, codeHash: hashRecoveryCode(code) })),
        }),
    ]);
    return codes;
}

/**
 * Saves a confirmed secret, new or moved, and returns fresh recovery codes.
 * Sessions and trusted browsers from before it stop counting.
 */
export async function saveFactor(userId: string, secret: string): Promise<string[]> {
    const now = new Date();
    await prisma.user.update({
        where: { id: userId },
        data: {
            totpSecret: sealSecret(secret),
            totpEnabledAt: now,
            totpLastStep: null,
            secondFactorChangedAt: now,
            trustResetAt: now,
        },
    });
    return writeRecoveryCodes(userId);
}

/** Settles two tabs sending the same code: only a later step is recorded. */
export async function recordStep(userId: string, step: number): Promise<boolean> {
    const { count } = await prisma.user.updateMany({
        where: {
            id: userId,
            totpSecret: { not: null },
            OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }],
        },
        data: { totpLastStep: step },
    });
    return count === 1;
}

export function replaceRecoveryCodes(userId: string): Promise<string[]> {
    return writeRecoveryCodes(userId);
}

export async function useRecoveryCode(userId: string, input: string): Promise<boolean> {
    const code = normaliseRecoveryCode(input);
    if (!code) return false;
    const { count } = await prisma.recoveryCode.updateMany({
        where: { userId, codeHash: hashRecoveryCode(code), usedAt: null },
        data: { usedAt: new Date() },
    });
    return count === 1;
}

export function recoveryCodesLeft(userId: string): Promise<number> {
    return prisma.recoveryCode.count({ where: { userId, usedAt: null } });
}

/** A self reset confirmed and still waiting, if there is one. */
export async function waitingReset(userId: string): Promise<{ id: string; dueAt: Date } | null> {
    const reset = await prisma.twoFactorReset.findFirst({
        where: {
            userId,
            kind: "self",
            confirmedAt: { not: null },
            dueAt: { not: null },
            cancelledAt: null,
            doneAt: null,
        },
        select: { id: true, dueAt: true },
        orderBy: { createdAt: "desc" },
    });
    return reset ? { id: reset.id, dueAt: reset.dueAt! } : null;
}

/**
 * Removes the factor and its codes, signs the login out everywhere and voids
 * its trusted browsers. A waiting self reset is marked done by this one; the
 * others leave a new row naming who did it.
 */
export async function removeFactor(userId: string, how: ResetHow): Promise<void> {
    const now = new Date();
    const waiting = await waitingReset(userId);
    await prisma.$transaction([
        prisma.user.update({
            where: { id: userId },
            data: {
                totpSecret: null,
                totpEnabledAt: null,
                totpLastStep: null,
                secondFactorChangedAt: now,
                trustResetAt: now,
            },
        }),
        prisma.recoveryCode.deleteMany({ where: { userId } }),
        how.kind === "self" && waiting
            ? prisma.twoFactorReset.update({ where: { id: waiting.id }, data: { doneAt: now } })
            : prisma.twoFactorReset.create({
                  data: { userId, kind: how.kind, byUserId: how.byUserId ?? null, doneAt: now },
              }),
        // Any other reset still waiting is moot now.
        prisma.twoFactorReset.updateMany({
            where: {
                userId,
                kind: "self",
                doneAt: null,
                cancelledAt: null,
                ...(waiting && how.kind === "self" ? { id: { not: waiting.id } } : {}),
            },
            data: { cancelledAt: now },
        }),
    ]);
}
