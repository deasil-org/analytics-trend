import { localeOr, type Locale } from "../i18n/locale.ts";
import { purgeProjectRollups } from "../accounts/purge.ts";
import { prisma } from "../db.ts";
import { sendQuietly, type MailSender } from "../mail/send.ts";
import {
    addDays,
    billingOpenedAt,
    collectionStopped,
    FINAL_WARNING_DAY,
    GRACE_DAYS,
    lapseStart,
    REMINDER_DAYS,
    REMOVAL_DAY,
    stageOf,
    WELCOME_EVERY_DAYS,
} from "./lifecycle.ts";
import { billingMail, type BillingMailKind } from "./mail.ts";

// The lifecycle of an account with no plan, run every hour:
// the trial's reminders and end, the stop at day 30, the final warning at day
// 53, the removal at day 60, the welcome back, and payment problems. Each
// email is recorded in BillingNotice under what it was about, so it goes out
// once however many runs see it, and a later lapse gets emails of its own.

type JobInput = {
    now: Date;
    sendMail: MailSender;
    appUrl: string;
    log: { error: (details: object, message: string) => void };
    // Injected by tests; read from BillingSettings when absent.
    openedAt?: Date | null;
};

const DAY_MS = 86_400_000;
const dayKey = (date: Date) => date.toISOString().slice(0, 10);

// The events and every daily total of an account's projects. The projects,
// their write keys, goals, funnels and settings stay.
export async function removeAccountData(accountId: string): Promise<void> {
    const projects = await prisma.project.findMany({
        where: { accountId, isDemo: false },
        select: { id: true },
    });
    const ids = projects.map((project) => project.id);
    if (ids.length === 0) return;
    await prisma.event.deleteMany({ where: { projectId: { in: ids } } });
    await purgeProjectRollups(ids);
}

// Each with the language they read.
async function adminAddresses(accountId: string): Promise<{ to: string; locale: Locale }[]> {
    const admins = await prisma.membership.findMany({
        where: { accountId, role: "admin", user: { emailConfirmedAt: { not: null } } },
        select: { user: { select: { email: true, locale: true } } },
    });
    return admins.flatMap((admin) =>
        admin.user ? [{ to: admin.user.email, locale: localeOr(admin.user.locale) }] : [],
    );
}

const SELECT = {
    id: true,
    name: true,
    plan: true,
    billingStatus: true,
    trialEndsAt: true,
    lapsedAt: true,
    dataRemovedAt: true,
    renewsAt: true,
    refusedAt: true,
    welcomedAt: true,
} as const;

type Account = {
    id: string;
    name: string;
    plan: string;
    billingStatus: string;
    trialEndsAt: Date | null;
    lapsedAt: Date | null;
    dataRemovedAt: Date | null;
    renewsAt: Date | null;
    refusedAt: Date | null;
    welcomedAt: Date | null;
};

async function runAccount(input: JobInput, account: Account, openedAt: Date): Promise<void> {
    const { now } = input;
    // Records every key first; sends the email for the last one newly recorded.
    async function notify(keys: string[], kind: BillingMailKind, date: Date) {
        const created = await prisma.billingNotice.createMany({
            data: keys.map((key) => ({ accountId: account.id, key })),
            skipDuplicates: true,
        });
        if (created.count === 0) return;
        for (const { to, locale } of await adminAddresses(account.id)) {
            await sendQuietly(
                input.sendMail,
                billingMail({
                    locale,
                    to,
                    accountName: account.name,
                    kind,
                    date,
                    appUrl: input.appUrl,
                }),
                input.log,
            );
        }
    }

    const { stage } = stageOf(account, openedAt, now);

    if (stage === "trial" && account.trialEndsAt) {
        const daysLeft = (account.trialEndsAt.getTime() - now.getTime()) / DAY_MS;
        const due = REMINDER_DAYS.filter((days) => daysLeft <= days);
        if (due.length > 0) {
            await notify(
                due.map((days) => `trial-${days}:${dayKey(account.trialEndsAt!)}`),
                "trial-ending",
                account.trialEndsAt,
            );
        }
    }

    if (account.billingStatus === "past_due" && account.renewsAt) {
        await notify([`payment:${dayKey(account.renewsAt)}`], "payment-failed", account.renewsAt);
    }

    const start = lapseStart(account, now);
    if (start) {
        const lapse = dayKey(start);
        if (!account.lapsedAt)
            await prisma.account.update({ where: { id: account.id }, data: { lapsedAt: start } });
        // A trial's end is ours to announce; a subscription's end, the provider's.
        if (account.billingStatus === "none")
            await notify([`ended:${lapse}`], "trial-ended", addDays(start, GRACE_DAYS));

        const days = (now.getTime() - start.getTime()) / DAY_MS;
        const removal = addDays(start, REMOVAL_DAY);
        const projects = await prisma.project.findMany({
            where: { accountId: account.id },
            select: { id: true },
        });
        const collected =
            (await prisma.dailyEventCount.count({
                where: { projectId: { in: projects.map((project) => project.id) } },
            })) > 0;

        if (days >= REMOVAL_DAY && !account.dataRemovedAt) {
            await removeAccountData(account.id);
            await prisma.account.update({
                where: { id: account.id },
                data: { dataRemovedAt: now },
            });
        }
        // An account that never collected anything has nothing to lose, so hears
        // none of these; one that skipped stages hears only the latest.
        if (collected || account.dataRemovedAt) {
            const steps: [number, string, BillingMailKind][] = [
                [GRACE_DAYS, "stopped", "stopped"],
                [FINAL_WARNING_DAY, "final", "final-warning"],
                [REMOVAL_DAY, "removed", "removed"],
            ];
            const reached = steps.filter(([day]) => days >= day);
            const last = reached.at(-1);
            if (last && !(last[2] === "removed" && account.dataRemovedAt)) {
                await notify(
                    reached.map(([, key]) => `${key}:${lapse}`),
                    last[2],
                    removal,
                );
            }
        }
    }

    // Events still arriving while collection is stopped: at most once in 30 days.
    const refused = account.refusedAt;
    const welcomeDue =
        refused &&
        (!account.welcomedAt ||
            (refused > account.welcomedAt &&
                now.getTime() - account.welcomedAt.getTime() >= WELCOME_EVERY_DAYS * DAY_MS));
    if (collectionStopped(stageOf(account, openedAt, now).stage) && welcomeDue) {
        await prisma.account.update({ where: { id: account.id }, data: { welcomedAt: now } });
        for (const { to, locale } of await adminAddresses(account.id)) {
            await sendQuietly(
                input.sendMail,
                billingMail({
                    locale,
                    to,
                    accountName: account.name,
                    kind: "welcome-back",
                    date: now,
                    appUrl: input.appUrl,
                }),
                input.log,
            );
        }
    }
}

export async function runLifecycle(input: JobInput): Promise<void> {
    const openedAt = input.openedAt !== undefined ? input.openedAt : await billingOpenedAt();
    if (!openedAt) return;
    const accounts = await prisma.account.findMany({
        where: {
            projects: { none: { isDemo: true } },
            OR: [
                { trialEndsAt: { not: null } },
                { billingStatus: { not: "none" } },
                { lapsedAt: { not: null } },
                { refusedAt: { not: null } },
            ],
        },
        select: SELECT,
    });
    // Each account on its own: one failing must not hold up another's.
    for (const account of accounts) {
        await runAccount(input, account, openedAt).catch((error: unknown) =>
            input.log.error({ err: error, accountId: account.id }, "billing lifecycle failed"),
        );
    }
}
