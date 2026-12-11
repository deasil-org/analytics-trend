import { createElement } from "react";
import { effectiveAlert } from "../accounts/notifications.ts";
import { prisma } from "../db.ts";
import { localizedLink } from "../i18n/links.ts";
import { localeOr, translator, type Locale } from "../i18n/locale.ts";
import { EventsResumedEmail } from "../mail/emails/events-resumed.tsx";
import { NoEventsEmail } from "../mail/emails/no-events.tsx";
import type { Mail, MailKind, MailSender } from "../mail/send.ts";
import { unsubscribeHeaders, unsubscribeUrl } from "../mail/unsubscribe.ts";
import { mayReceive } from "../accounts/access.ts";

// The no-events alert: one email when a project that
// was receiving events stops for 24 hours, and one when events arrive again.
// A broken release is the usual cause, and the sooner its developer hears,
// the fewer days of data are lost.

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const SILENT_AFTER_MS = DAY_MS;
// Events on at least this many of the 7 days before the last one: a test
// project, or one nobody uses any more, is not worth an alarm.
const ACTIVE_DAYS = 2;

export function isSilent(lastReceivedAt: Date | null, activeDays: number, now: Date): boolean {
    return (
        lastReceivedAt !== null &&
        now.getTime() - lastReceivedAt.getTime() > SILENT_AFTER_MS &&
        activeDays >= ACTIVE_DAYS
    );
}

async function activeDaysBefore(projectId: string, lastReceivedAt: Date): Promise<number> {
    const lastDay = Date.UTC(
        lastReceivedAt.getUTCFullYear(),
        lastReceivedAt.getUTCMonth(),
        lastReceivedAt.getUTCDate(),
    );
    const days = await prisma.dailyEventCount.groupBy({
        by: ["day"],
        where: {
            projectId,
            count: { gt: 0 },
            day: { gte: new Date(lastDay - 7 * DAY_MS), lt: new Date(lastDay) },
        },
    });
    return days.length;
}

// A moment in the account's zone, as the recipient's language writes it.
function when(date: Date, timeZone: string, locale: Locale): string {
    return date.toLocaleString(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
        timeZone,
    });
}

// "2 days and 3 hours", "5 hours", in the recipient's language.
export function lasted(ms: number, locale: Locale): string {
    const t = translator(locale, "mail");
    const hours = Math.max(1, Math.round(ms / HOUR_MS));
    const days = Math.floor(hours / 24);
    const rest = hours % 24;
    if (days === 0) return t("duration.hours", { count: rest });
    if (rest === 0) return t("duration.days", { count: days });
    return t("duration.both", {
        days: t("duration.days", { count: days }),
        hours: t("duration.hours", { count: rest }),
    });
}

// locale: the recipient's. unsubscribe: the address the
// mail app's own button posts to; the email's link to it opens the page in
// the recipient's language.
type Notice = {
    locale: Locale;
    to: string;
    projectName: string;
    projectId: string;
    appUrl: string;
    unsubscribe: string;
};

/** A notice's footer in its plain text, saying what the designed one says. */
export function noticeFooterText(
    locale: Locale,
    because: string,
    unsubscribe: string,
    appUrl: string,
): string {
    const t = translator(locale, "mail");
    return [
        t("frame.because", { because }),
        `${t("frame.turnOff")}: ${localizedLink(unsubscribe, locale)}`,
        `${t("frame.chooseEmails")}: ${appUrl.replace(/\/+$/, "")}/account/notifications`,
    ].join("\n");
}

// lastAt: the last event, written in the account's time zone.
export function noEventsMail(
    input: Notice & { accountName: string; lastAt: Date; timeZone: string },
): Mail {
    const t = translator(input.locale, "mail");
    const base = input.appUrl.replace(/\/+$/, "");
    const values = {
        project: input.projectName,
        account: input.accountName,
        when: when(input.lastAt, input.timeZone, input.locale),
    };
    return {
        to: input.to,
        kind: "no-events",
        locale: input.locale,
        subject: t("noEvents.subject", values),
        text: [
            t("noEvents.lead", values),
            t("noEvents.causes"),
            `${t("noEvents.eventsPage")}: ${base}/projects/${input.projectId}/events\n${t("noEvents.setup")}: ${base}/projects/${input.projectId}/setup`,
            t("noEvents.onceMore"),
            noticeFooterText(
                input.locale,
                t("noEvents.because", values),
                input.unsubscribe,
                input.appUrl,
            ),
        ].join("\n\n"),
        headers: unsubscribeHeaders(input.unsubscribe),
        email: createElement(NoEventsEmail, {
            locale: input.locale,
            projectName: input.projectName,
            accountName: input.accountName,
            lastAt: values.when,
            eventsUrl: `${base}/projects/${input.projectId}/events`,
            setupUrl: `${base}/projects/${input.projectId}/setup`,
            unsubscribe: localizedLink(input.unsubscribe, input.locale),
            preferences: `${base}/account/notifications`,
        }),
    };
}

// silentForMs: how long the project had no events.
export function eventsResumedMail(
    input: Notice & { accountName: string; silentForMs: number },
): Mail {
    const t = translator(input.locale, "mail");
    const base = input.appUrl.replace(/\/+$/, "");
    const values = {
        project: input.projectName,
        account: input.accountName,
        duration: lasted(input.silentForMs, input.locale),
    };
    return {
        to: input.to,
        kind: "events-resumed",
        locale: input.locale,
        subject: t("resumed.subject", values),
        text: [
            t("resumed.lead", values),
            `${t("resumed.overviewPage")}: ${base}/projects/${input.projectId}`,
            noticeFooterText(
                input.locale,
                t("noEvents.because", values),
                input.unsubscribe,
                input.appUrl,
            ),
        ].join("\n\n"),
        headers: unsubscribeHeaders(input.unsubscribe),
        email: createElement(EventsResumedEmail, {
            locale: input.locale,
            projectName: input.projectName,
            accountName: input.accountName,
            silentFor: values.duration,
            overviewUrl: `${base}/projects/${input.projectId}`,
            unsubscribe: localizedLink(input.unsubscribe, input.locale),
            preferences: `${base}/account/notifications`,
        }),
    };
}

// Members whose alert is on and who can see the project.
async function recipients(accountId: string, projectId: string) {
    const memberships = await prisma.membership.findMany({
        where: { accountId, user: { emailConfirmedAt: { not: null } } },
        select: {
            userId: true,
            role: true,
            noEventsAlert: true,
            projects: { select: { projectId: true } },
            user: { select: { email: true, locale: true } },
        },
    });
    return memberships.filter((member) => effectiveAlert(member) && mayReceive(member, projectId));
}

async function notify(
    input: {
        sendMail: MailSender;
        appUrl: string;
        log: { error: (details: object, message: string) => void };
    },
    project: { id: string; name: string; account: { id: string; name: string } },
    kind: MailKind,
    build: (notice: Notice) => Mail,
): Promise<void> {
    for (const member of await recipients(project.account.id, project.id)) {
        const notice = {
            locale: localeOr(member.user.locale),
            to: member.user.email,
            projectName: project.name,
            projectId: project.id,
            appUrl: input.appUrl,
            unsubscribe: unsubscribeUrl(
                input.appUrl,
                member.userId,
                project.account.id,
                "no-events",
            ),
        };
        try {
            await input.sendMail(build(notice));
        } catch (error) {
            // The record of the silence stands, so nobody is alerted twice; the
            // failure is logged and in the email record.
            input.log.error({ err: error, kind }, "alert not sent");
        }
    }
}

export async function checkSilences(input: {
    now: Date;
    sendMail: MailSender;
    appUrl: string;
    log: { error: (details: object, message: string) => void };
}): Promise<void> {
    const projectSelect = {
        id: true,
        name: true,
        lastReceivedAt: true,
        account: { select: { id: true, name: true, timeZone: true } },
    } as const;

    // Recoveries first: a silence whose project has received events since.
    const open = await prisma.projectSilence.findMany({
        where: { recoveredAt: null },
        select: { id: true, since: true, project: { select: projectSelect } },
    });
    for (const silence of open) {
        const { project } = silence;
        if (!project?.account || !project.lastReceivedAt || project.lastReceivedAt <= silence.since)
            continue;
        await prisma.projectSilence.update({
            where: { id: silence.id },
            data: { recoveredAt: input.now },
        });
        const silentForMs = project.lastReceivedAt.getTime() - silence.since.getTime();
        await notify(input, project, "events-resumed", (notice) =>
            eventsResumedMail({ ...notice, accountName: project.account.name, silentForMs }),
        );
    }

    // New silences: nothing received for a day, and no silence already open.
    const quiet = await prisma.project.findMany({
        where: {
            lastReceivedAt: { lt: new Date(input.now.getTime() - SILENT_AFTER_MS) },
            silences: { none: { recoveredAt: null } },
        },
        select: projectSelect,
    });
    for (const project of quiet) {
        if (!project.account || !project.lastReceivedAt) continue;
        // A silence already alerted and recovered starts again only after new events.
        const alreadyFor = await prisma.projectSilence.count({
            where: { projectId: project.id, since: project.lastReceivedAt },
        });
        if (alreadyFor > 0) continue;
        if (
            !isSilent(
                project.lastReceivedAt,
                await activeDaysBefore(project.id, project.lastReceivedAt),
                input.now,
            )
        )
            continue;

        await prisma.projectSilence.create({
            data: { projectId: project.id, since: project.lastReceivedAt, alertedAt: input.now },
        });
        const lastAt = project.lastReceivedAt;
        await notify(input, project, "no-events", (notice) =>
            noEventsMail({
                ...notice,
                accountName: project.account.name,
                lastAt,
                timeZone: project.account.timeZone,
            }),
        );
    }
}
