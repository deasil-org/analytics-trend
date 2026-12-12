import { createElement } from "react";
import { effectiveSpikeAlert } from "../accounts/notifications.ts";
import { prisma } from "../db.ts";
import { importedByValue } from "../imports/read.ts";
import { importedSpans } from "../imports/spans.ts";
import { localizedLink } from "../i18n/links.ts";
import { localeOr, translator, type Locale } from "../i18n/locale.ts";
import { TrafficSpikeEmail } from "../mail/emails/traffic-spike.tsx";
import type { Mail, MailSender } from "../mail/send.ts";
import { unsubscribeHeaders, unsubscribeUrl } from "../mail/unsubscribe.ts";
import { peopleOf } from "../projects/kinds.ts";
import { noticeFooterText } from "./no-events.ts";
import { mayReceive } from "../accounts/access.ts";

// The traffic-spike alert: one email the UTC day
// a project's visitors reach twice its usual day, and at least SPIKE_FLOOR, so
// a mention, a launch or a wave of bots is known the same day, with where it
// came from. Read from UserDay, which ingest writes as events arrive, so the
// hourly check sees today as it stands.

const DAY_MS = 86_400_000;
// Twice the usual day: an ordinary busy Monday is not news.
const SPIKE_RATIO = 2;
// Below this a jump is a handful of people, and not worth an email.
export const SPIKE_FLOOR = 100;
// The usual day is the average over up to four weeks, and needs one.
const WINDOW_DAYS = 28;
const MIN_HISTORY_DAYS = 7;
const TOP = 3;

export function isSpike(input: { today: number; average: number; historyDays: number }): boolean {
    return (
        input.historyDays >= MIN_HISTORY_DAYS &&
        input.today >= SPIKE_FLOOR &&
        input.today >= SPIKE_RATIO * input.average
    );
}

type Row = { value: string; visitors: number };
type Notice = {
    locale: Locale;
    to: string;
    projectName: string;
    projectId: string;
    appUrl: string;
    unsubscribe: string;
    accountName: string;
};
export type People = "visitors" | "users";

/** The spike's words in one language, which the text and the designed email share. */
export function spikeWords(
    locale: Locale,
    input: {
        projectName: string;
        accountName: string;
        people: People;
        today: number;
        usual: number;
        sources: Row[];
        entries: Row[];
    },
) {
    const t = translator(locale, "mail");
    const list = (rows: Row[]) =>
        rows
            .map((row) => `${row.value}: ${new Intl.NumberFormat(locale).format(row.visitors)}`)
            .join(", ");
    // How many times the usual day, to one decimal: 2.5, or 3.
    const values = {
        project: input.projectName,
        account: input.accountName,
        count: input.today,
        times: Math.round((input.today / Math.max(1, input.usual)) * 10) / 10,
        usual: input.usual,
    };
    const users = input.people === "users";
    return {
        subject: t(users ? "spike.subjectUsers" : "spike.subjectVisitors", values),
        title: t(users ? "spike.titleUsers" : "spike.titleVisitors", values),
        preview: t("spike.preview", values),
        lead: t(users ? "spike.leadUsers" : "spike.leadVisitors", values),
        cameFrom:
            input.sources.length > 0 ? t("spike.cameFrom", { list: list(input.sources) }) : null,
        landed: input.entries.length > 0 ? t("spike.landed", { list: list(input.entries) }) : null,
        because: t("spike.because", values),
    };
}

export function spikeMail(
    input: Notice & {
        people: People;
        today: number;
        usual: number;
        sources: Row[];
        entries: Row[];
    },
): Mail {
    const t = translator(input.locale, "mail");
    const base = input.appUrl.replace(/\/+$/, "");
    const words = spikeWords(input.locale, input);
    return {
        to: input.to,
        kind: "traffic-spike",
        locale: input.locale,
        subject: words.subject,
        text: [
            words.lead,
            ...(words.cameFrom || words.landed
                ? [[words.cameFrom, words.landed].filter(Boolean).join("\n")]
                : []),
            `${t("spike.dashboardPage")}: ${base}/projects/${input.projectId}`,
            t("spike.bots"),
            noticeFooterText(input.locale, words.because, input.unsubscribe, input.appUrl),
        ].join("\n\n"),
        headers: unsubscribeHeaders(input.unsubscribe),
        email: createElement(TrafficSpikeEmail, {
            locale: input.locale,
            words,
            overviewUrl: `${base}/projects/${input.projectId}`,
            unsubscribe: localizedLink(input.unsubscribe, input.locale),
            preferences: `${base}/account/notifications`,
        }),
    };
}

// Today's visitors of a website by one visitor-day column, the most first.
async function topOf(
    projectId: string,
    today: Date,
    column: "source" | "entryPath",
): Promise<Row[]> {
    const rows = await prisma.userDay.groupBy({
        by: [column],
        where: { projectId, day: today, [column]: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { anonymousId: "desc" } },
        take: TOP,
    });
    return rows.map((row) => ({ value: String(row[column]), visitors: row._count._all }));
}

/**
 * Today's visitors, the visitor-days of the four weeks before, and how many
 * of those days the project has history for; null before any. Imported
 * history counts: its daily visitors are visitor-days, and
 * its first day starts the history.
 */
export async function spikeBaseline(
    projectId: string,
    today: Date,
): Promise<{ today: number; earlier: number; historyDays: number } | null> {
    const windowStart = new Date(today.getTime() - WINDOW_DAYS * DAY_MS);
    const yesterday = new Date(today.getTime() - DAY_MS);
    const [todayCount, earlier, first, spans] = await Promise.all([
        prisma.userDay.count({ where: { projectId, day: today } }),
        prisma.userDay.count({ where: { projectId, day: { gte: windowStart, lt: today } } }),
        prisma.userDay.findFirst({
            where: { projectId, day: { lt: today } },
            orderBy: { day: "asc" },
            select: { day: true },
        }),
        importedSpans(projectId, { from: windowStart, to: yesterday }),
    ]);
    const imported = (await importedByValue(projectId, spans, "total")).get("")?.visitors ?? 0;
    const starts = [first?.day, spans[0]?.from].filter((day): day is Date => day !== undefined);
    if (starts.length === 0) return null;
    const start = Math.min(...starts.map((day) => day.getTime()));
    const historyDays = Math.min(WINDOW_DAYS, Math.round((today.getTime() - start) / DAY_MS));
    return { today: todayCount, earlier: earlier + imported, historyDays };
}

export async function checkSpikes(input: {
    now: Date;
    sendMail: MailSender;
    appUrl: string;
    log: { error: (details: object, message: string) => void };
}): Promise<void> {
    const today = new Date(
        Date.UTC(input.now.getUTCFullYear(), input.now.getUTCMonth(), input.now.getUTCDate()),
    );
    const active = await prisma.userDay.groupBy({ by: ["projectId"], where: { day: today } });
    const projects = await prisma.project.findMany({
        where: {
            id: { in: active.map((row) => row.projectId) },
            isDemo: false,
            OR: [{ spikeAlertedOn: null }, { spikeAlertedOn: { lt: today } }],
        },
        select: { id: true, name: true, kind: true, account: { select: { id: true, name: true } } },
    });
    for (const project of projects) {
        const baseline = await spikeBaseline(project.id, today);
        if (!baseline) continue;
        const { today: todayCount, earlier, historyDays } = baseline;
        const average = earlier / Math.max(1, historyDays);
        if (!isSpike({ today: todayCount, average, historyDays })) continue;

        // Recorded before sending, so a failure never sends the alert twice.
        await prisma.project.update({ where: { id: project.id }, data: { spikeAlertedOn: today } });
        const web = project.kind === "web";
        const [sources, entries] = web
            ? await Promise.all([
                  topOf(project.id, today, "source"),
                  topOf(project.id, today, "entryPath"),
              ])
            : [[], []];
        const members = await prisma.membership.findMany({
            where: { accountId: project.account.id, user: { emailConfirmedAt: { not: null } } },
            select: {
                userId: true,
                role: true,
                spikeAlert: true,
                projects: { select: { projectId: true } },
                user: { select: { email: true, locale: true } },
            },
        });
        const recipients = members.filter(
            (member) => effectiveSpikeAlert(member) && mayReceive(member, project.id),
        );
        for (const member of recipients) {
            try {
                await input.sendMail(
                    spikeMail({
                        locale: localeOr(member.user.locale),
                        to: member.user.email,
                        projectName: project.name,
                        projectId: project.id,
                        accountName: project.account.name,
                        appUrl: input.appUrl,
                        unsubscribe: unsubscribeUrl(
                            input.appUrl,
                            member.userId,
                            project.account.id,
                            "spike",
                        ),
                        people: peopleOf(project.kind),
                        today: todayCount,
                        usual: Math.round(average),
                        sources,
                        entries,
                    }),
                );
            } catch (error) {
                input.log.error({ err: error, kind: "traffic-spike" }, "alert not sent");
            }
        }
    }
}
