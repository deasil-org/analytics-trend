import { prisma } from "../db.ts";
import type { NoticeKind } from "../mail/unsubscribe.ts";

// A member's own email choices for one account. The
// report is off until they turn it on. The alerts follow their role until
// they choose: a broken install and a spike are what admins and writers act
// on, and readers usually cannot.

export type Choices = { weeklyReport: boolean; noEventsAlert: boolean; spikeAlert: boolean };

export function effectiveAlert(membership: {
    role: string;
    noEventsAlert: boolean | null;
}): boolean {
    return membership.noEventsAlert ?? membership.role !== "read";
}

export function effectiveSpikeAlert(membership: {
    role: string;
    spikeAlert: boolean | null;
}): boolean {
    return membership.spikeAlert ?? membership.role !== "read";
}

export async function readChoices(userId: string, accountId: string): Promise<Choices | null> {
    const membership = await prisma.membership.findUnique({
        where: { userId_accountId: { userId, accountId } },
        select: { role: true, weeklyReport: true, noEventsAlert: true, spikeAlert: true },
    });
    if (!membership) return null;
    return {
        weeklyReport: membership.weeklyReport,
        noEventsAlert: effectiveAlert(membership),
        spikeAlert: effectiveSpikeAlert(membership),
    };
}

export async function setChoices(
    userId: string,
    accountId: string,
    choices: Partial<Choices>,
): Promise<Choices | null> {
    await prisma.membership.updateMany({
        where: { userId, accountId },
        data: {
            ...(choices.weeklyReport === undefined ? {} : { weeklyReport: choices.weeklyReport }),
            ...(choices.noEventsAlert === undefined
                ? {}
                : { noEventsAlert: choices.noEventsAlert }),
            ...(choices.spikeAlert === undefined ? {} : { spikeAlert: choices.spikeAlert }),
        },
    });
    return readChoices(userId, accountId);
}

// The choice each email's unsubscribe link turns off.
export const CHOICE_OF: Record<NoticeKind, keyof Choices> = {
    "weekly-report": "weeklyReport",
    "no-events": "noEventsAlert",
    spike: "spikeAlert",
};

// Turning an alert off from an email records an explicit false, so it stays
// off even for a role whose default is on.
export async function turnOff(userId: string, accountId: string, kind: NoticeKind): Promise<void> {
    await setChoices(userId, accountId, { [CHOICE_OF[kind]]: false });
}
