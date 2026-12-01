import { localeOr, type Locale } from "../i18n/locale.ts";
import { prisma } from "../db.ts";
import { sendQuietly, type MailSender } from "../mail/send.ts";
import { eventsOf, pauseAt, planFitting, WARN_PERCENT, type PlanId } from "./plans.ts";
import { monthStart, planOf, usageByAccount } from "./usage.ts";
import { resumesOn, usageMail, type UsageLevel } from "./usage-mail.ts";

// The hourly usage check, run after the rollup
// has written the hour's counts. It marks an account over its plan or paused
// for the month, which the banner and the collector read, and emails its
// admins once per level per month.

type CheckInput = {
    now: Date;
    sendMail: MailSender;
    appUrl: string;
    log: { error: (details: object, message: string) => void };
};

// The levels a month's events have reached, lowest first. A trial has no
// limit, so its only level is the pause.
export function levelsReached(plan: PlanId, events: number): UsageLevel[] {
    const levels: UsageLevel[] = [];
    const limit = eventsOf(plan);
    if (limit !== null) {
        if (events * 100 >= limit * WARN_PERCENT) levels.push("80");
        if (events >= limit) levels.push("100");
    }
    if (events >= pauseAt(plan)) levels.push("paused");
    return levels;
}

// Admins whose address is confirmed: mail to an unproven address could reach
// a stranger (the no-events alert's rule). Each with the language they read.
async function adminAddresses(accountId: string): Promise<{ to: string; locale: Locale }[]> {
    const admins = await prisma.membership.findMany({
        where: { accountId, role: "admin", user: { emailConfirmedAt: { not: null } } },
        select: { user: { select: { email: true, locale: true } } },
    });
    return admins.flatMap((admin) =>
        admin.user ? [{ to: admin.user.email, locale: localeOr(admin.user.locale) }] : [],
    );
}

async function checkAccount(
    input: CheckInput,
    account: {
        id: string;
        name: string;
        plan: string;
        overLimitFor: Date | null;
        pausedFor: Date | null;
    },
    events: number,
    previousEvents: number,
    month: Date,
): Promise<void> {
    const plan = planOf(account.plan);
    const levels = levelsReached(plan, events);
    if (levels.length === 0) return;

    const data: { overLimitFor?: Date; pausedFor?: Date } = {};
    if (levels.includes("100") && account.overLimitFor?.getTime() !== month.getTime())
        data.overLimitFor = month;
    if (levels.includes("paused") && account.pausedFor?.getTime() !== month.getTime())
        data.pausedFor = month;
    if (data.overLimitFor || data.pausedFor)
        await prisma.account.update({ where: { id: account.id }, data });

    // The record decides: a level already there is never sent again, however
    // many runs see it or whether the process restarted between them.
    const already = await prisma.usageNotice.findMany({
        where: { accountId: account.id, month },
        select: { level: true },
    });
    const fresh = levels.filter((level) => !already.some((row) => row.level === level));
    if (fresh.length === 0) return;
    const created = await prisma.usageNotice.createMany({
        data: fresh.map((level) => ({ accountId: account.id, month, level })),
        skipDuplicates: true,
    });
    if (created.count === 0) return;

    // One email, for the highest level just reached: an account that jumped
    // from nothing to its pause in an hour needs to hear that it paused.
    const level = fresh[fresh.length - 1]!;
    const limit = eventsOf(plan);
    for (const { to, locale } of await adminAddresses(account.id)) {
        await sendQuietly(
            input.sendMail,
            usageMail({
                locale,
                to,
                accountName: account.name,
                level,
                plan,
                events,
                resumesOn: resumesOn(month),
                fits: planFitting(events),
                overLastMonth: limit !== null && previousEvents > limit,
                appUrl: input.appUrl,
            }),
            input.log,
        );
    }
}

export async function checkUsage(input: CheckInput): Promise<void> {
    const month = monthStart(input.now);
    const [usage, previous] = await Promise.all([
        usageByAccount(month),
        usageByAccount(monthStart(input.now, -1)),
    ]);
    if (usage.size === 0) return;
    const accounts = await prisma.account.findMany({
        where: { id: { in: [...usage.keys()] } },
        select: { id: true, name: true, plan: true, overLimitFor: true, pausedFor: true },
    });
    // Each account on its own: one failing must not keep another's pause or
    // warning from happening.
    for (const account of accounts) {
        await checkAccount(
            input,
            account,
            usage.get(account.id) ?? 0,
            previous.get(account.id) ?? 0,
            month,
        ).catch((error: unknown) =>
            input.log.error({ err: error, accountId: account.id }, "usage check failed"),
        );
    }
}
