import { Prisma } from "@prisma/client";
import { getBreakdownRows } from "../analytics/breakdown.ts";
import { getEventCounts } from "../analytics/event-counts.ts";
import { getVisitorTotals } from "../analytics/live.ts";
import { isoDay, utcDay, type Scope } from "../analytics/scope.ts";
import { createElement } from "react";
import { prisma } from "../db.ts";
import { localizedLink } from "../i18n/links.ts";
import { localeOr, translator, type Locale } from "../i18n/locale.ts";
import { countsInstalls, peopleOf } from "../projects/kinds.ts";
import {
    countIn,
    kindName,
    sourceName,
    weekChange,
    weekRange,
    WeeklyReportEmail,
} from "../mail/emails/weekly-report.tsx";
import type { Mail, MailSender } from "../mail/send.ts";
import { unsubscribeHeaders, unsubscribeUrl } from "../mail/unsubscribe.ts";
import { noticeFooterText } from "./no-events.ts";
import { mayReceive } from "../accounts/access.ts";

// The weekly report: one plain-text email per
// opted-in member per account, every Monday morning in the account's time
// zone, with the same figures the dashboard shows for that week.

const DAY_MS = 86_400_000;
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS);

export type ReportWeek = { monday: Date; sunday: Date };

/** The last full Monday-to-Sunday in UTC days, the days the reports count in. */
export function reportWeek(now: Date): ReportWeek {
    const today = utcDay(now);
    const sinceMonday = (today.getUTCDay() + 6) % 7;
    const thisMonday = addDays(today, -sinceMonday);
    return { monday: addDays(thisMonday, -7), sunday: addDays(thisMonday, -1) };
}

// "2026-10-05 08" in the zone, so local times compare as text.
function localHour(now: Date, timeZone: string): string {
    const options: Intl.DateTimeFormatOptions = {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        hourCycle: "h23",
    };
    const format = new Intl.DateTimeFormat("en-CA", options); // not shown to anyone
    const parts = Object.fromEntries(
        format.formatToParts(now).map((part) => [part.type, part.value]),
    );
    return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}`;
}

/**
 * Whether an account's report for the last week may go out: it is Monday
 * 08:00 or later in the account's zone, and the UTC week ended at least an
 * hour ago, so the hourly rollup has counted its last day.
 */
export function reportDue(now: Date, timeZone: string): boolean {
    const followingMonday = addDays(reportWeek(now).sunday, 1);
    if (now.getTime() < followingMonday.getTime() + 3_600_000) return false;
    return localHour(now, timeZone) >= `${isoDay(followingMonday)} 08`;
}

export type ProjectWeek = {
    id: string;
    name: string;
    kind: string;
    visitors: number;
    previousVisitors: number | null;
    events: number;
    topEvents: { name: string; count: number }[];
    installs: number;
    uninstalls: number;
    // value: null for visits with no source, which the report calls Direct.
    sources: { value: string | null; visitors: number }[];
    quiet: boolean;
};

async function eventsOver(projectId: string, from: Date, to: Date): Promise<number> {
    const sum = await prisma.dailyEventCount.aggregate({
        _sum: { count: true },
        where: { projectId, day: { gte: from, lte: to } },
    });
    return sum._sum.count ?? 0;
}

/**
 * Every project in the account, for the week. Null when no project had an
 * event in the week or the one before: there is nothing worth an email.
 */
export async function buildAccountReport(
    accountId: string,
    week: ReportWeek,
    now: Date,
): Promise<ProjectWeek[] | null> {
    return (await buildAccountWeeks(accountId, week, now))?.weeks ?? null;
}

// The account's report, and which of its projects had events in the week or
// the week before: each member's copy keeps their projects, and goes out only
// if one of those was active.
async function buildAccountWeeks(
    accountId: string,
    week: ReportWeek,
    now: Date,
): Promise<{ weeks: ProjectWeek[]; active: Set<string> } | null> {
    const projects = await prisma.project.findMany({
        where: { accountId, createdAt: { lt: addDays(week.sunday, 1) } },
        select: { id: true, name: true, kind: true, createdAt: true },
        orderBy: { createdAt: "asc" },
    });

    const active = new Set<string>();
    const weeks: ProjectWeek[] = [];
    for (const project of projects) {
        // A project created during the week starts on its first day, as the
        // dashboard's range does; the week before counts only if it existed then.
        const created = utcDay(project.createdAt);
        const from = created > week.monday ? created : week.monday;
        const previous = { from: addDays(week.monday, -7), to: addDays(week.sunday, -7) };
        const hadPrevious = previous.to >= created;
        const scope: Scope = {
            from,
            to: week.sunday,
            previous: hadPrevious ? previous : null,
            filters: [],
            all: false,
            today: utcDay(now),
        };

        const [totals, before, events, previousEvents, uninstalls, sources] = await Promise.all([
            getVisitorTotals(project.id, [], scope),
            hadPrevious ? getVisitorTotals(project.id, [], previous) : null,
            getEventCounts(project.id, scope, now, 3),
            hadPrevious ? eventsOver(project.id, previous.from, previous.to) : 0,
            countsInstalls(project.kind)
                ? prisma.event.count({
                      where: {
                          projectId: project.id,
                          name: "uninstall",
                          ts: { gte: from, lt: addDays(week.sunday, 1) },
                      },
                  })
                : 0,
            project.kind === "web" ? getBreakdownRows(project.id, scope, "source", 3) : null,
        ]);

        if (events.total > 0 || previousEvents > 0) active.add(project.id);
        weeks.push({
            id: project.id,
            name: project.name,
            kind: project.kind,
            visitors: totals.visitors,
            previousVisitors: before ? before.visitors : null,
            events: events.total,
            topEvents: events.rows.map(({ name, count }) => ({ name, count })),
            installs: totals.newVisitors,
            uninstalls,
            sources: sources
                ? sources.rows.map(({ value, visitors }) => ({ value: value ?? null, visitors }))
                : [],
            quiet: events.total === 0,
        });
    }
    return active.size > 0 ? { weeks, active } : null;
}

export function weeklyReportMail(input: {
    locale: Locale;
    to: string;
    accountName: string;
    week: ReportWeek;
    projects: ProjectWeek[];
    appUrl: string;
    unsubscribe: string;
}): Mail {
    const { locale } = input;
    const t = translator(locale, "mail");
    const count = (value: number) => countIn(locale, value);
    const base = input.appUrl.replace(/\/+$/, "");
    const dates = `from=${isoDay(input.week.monday)}&to=${isoDay(input.week.sunday)}`;
    const range = weekRange(locale, input.week);
    const lines = [
        t("weekly.textHeading", { account: input.accountName, range }),
        `(${t("weekly.days")}).`,
        "",
    ];

    for (const project of input.projects) {
        const people = t(peopleOf(project.kind) === "users" ? "weekly.users" : "weekly.visitors");
        lines.push(`${project.name} (${kindName(locale, project.kind, true)})`);
        if (project.quiet) {
            lines.push(`  ${t("weekly.quiet")}`);
        } else {
            const change = weekChange(project.visitors, project.previousVisitors, locale);
            lines.push(
                `  ${people}: ${count(project.visitors)}${change ? `, ${change.words}` : ""}`,
            );
            lines.push(`  ${t("weekly.events")}: ${count(project.events)}`);
            lines.push(
                `  ${t("weekly.topEvents")}: ${project.topEvents.map((row) => `${row.name} ${count(row.count)}`).join(" · ")}`,
            );
            if (countsInstalls(project.kind)) {
                const installs = t(
                    project.kind === "app" ? "weekly.installsApp" : "weekly.installs",
                );
                lines.push(
                    `  ${installs}: ${count(project.installs)} · ${t("weekly.uninstalls")}: ${count(project.uninstalls)}`,
                );
            } else if (project.sources.length > 0) {
                lines.push(
                    `  ${t("weekly.topSources")}: ${project.sources.map((row) => `${sourceName(locale, row.value)} ${count(row.visitors)}`).join(" · ")}`,
                );
            }
        }
        lines.push(`  ${base}/projects/${project.id}?${dates}`, "");
    }

    lines.push(
        noticeFooterText(
            locale,
            t("weekly.because", { account: input.accountName }),
            input.unsubscribe,
            input.appUrl,
        ),
    );

    return {
        to: input.to,
        kind: "weekly-report",
        locale,
        subject: t("weekly.subject", { account: input.accountName }),
        text: lines.join("\n"),
        headers: unsubscribeHeaders(input.unsubscribe),
        email: createElement(WeeklyReportEmail, {
            locale,
            accountName: input.accountName,
            range,
            projects: input.projects,
            projectUrl: (project) => `${base}/projects/${project.id}?${dates}`,
            unsubscribe: localizedLink(input.unsubscribe, locale),
            preferences: `${base}/account/notifications`,
        }),
    };
}

/**
 * Sends every report that is due. Each send is recorded before it goes out,
 * so a second run, or a restart, never sends it twice; a refused send drops
 * its record so the next hour tries again.
 */
export async function sendWeeklyReports(input: {
    now: Date;
    sendMail: MailSender;
    appUrl: string;
    log: { error: (details: object, message: string) => void };
}): Promise<void> {
    const week = reportWeek(input.now);
    const accounts = await prisma.account.findMany({
        where: {
            memberships: {
                some: { weeklyReport: true, user: { emailConfirmedAt: { not: null } } },
            },
        },
        select: { id: true, name: true, timeZone: true },
    });

    for (const account of accounts) {
        if (!reportDue(input.now, account.timeZone)) continue;
        const recipients = await prisma.membership.findMany({
            where: {
                accountId: account.id,
                weeklyReport: true,
                user: { emailConfirmedAt: { not: null } },
                reportSends: { none: { week: week.monday } },
            },
            select: {
                userId: true,
                role: true,
                projects: { select: { projectId: true } },
                user: { select: { email: true, locale: true } },
            },
        });
        if (recipients.length === 0) continue;

        // Built once per account, however many members receive it.
        let report: Awaited<ReturnType<typeof buildAccountWeeks>>;
        try {
            report = await buildAccountWeeks(account.id, week, input.now);
        } catch (error) {
            input.log.error({ err: error }, "weekly report not built");
            continue;
        }
        if (!report) continue;

        for (const recipient of recipients) {
            // A Read or Write member's copy names only their projects, and is
            // not sent when none of those had events.
            const projects = report.weeks.filter((project) => mayReceive(recipient, project.id));
            if (!projects.some((project) => report.active.has(project.id))) continue;
            const key = { userId: recipient.userId, accountId: account.id, week: week.monday };
            try {
                await prisma.reportSend.create({ data: { ...key, sentAt: input.now } });
            } catch (error) {
                // Another run already took this one.
                if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
                    continue;
                throw error;
            }
            try {
                await input.sendMail(
                    // Each member's in their own language.
                    weeklyReportMail({
                        locale: localeOr(recipient.user.locale),
                        to: recipient.user.email,
                        accountName: account.name,
                        week,
                        projects,
                        appUrl: input.appUrl,
                        unsubscribe: unsubscribeUrl(
                            input.appUrl,
                            recipient.userId,
                            account.id,
                            "weekly-report",
                        ),
                    }),
                );
            } catch (error) {
                input.log.error({ err: error }, "weekly report not sent");
                await prisma.reportSend.deleteMany({ where: key });
            }
        }
    }
}
