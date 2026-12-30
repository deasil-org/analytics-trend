import { createElement } from "react";
import { isEntrypoint } from "../cli.ts";
import { prisma } from "../db.ts";
import { localeOr, translator, type Locale } from "../i18n/locale.ts";
import { StorageNoticeEmail } from "../mail/emails/storage-notice.tsx";
import { mailDay } from "../mail/messages.ts";
import type { Mail, MailSender } from "../mail/send.ts";
import { commandMail, refuseWithoutTransport } from "../mail/transport.ts";
import { docsOrigin } from "../mcp/search-docs.ts";
import { DEFAULT_APP_URL } from "../accounts/password-reset.ts";

// One email, once, to each Admin of every account with a website project,
// saying that website visitors are now counted with nothing stored on their
// devices, and where to read when to turn Storage on. A notice about a change
// to the service they use: factual, no promotion, no link but the docs page,
// so no unsubscribe either. An operator runs it after the deploy: first
// without --send, which counts who would get it, then with --send.
// NoticeSent remembers who got it, so a second run sends nothing new.

export const STORAGE_NOTICE = "storage-2026-12";

export type NoticeRecipient = {
    userId: string;
    accountId: string;
    accountName: string;
    email: string;
    locale: Locale;
};

/**
 * Admins with a confirmed address, of accounts with a website project that
 * isn't a demo, who haven't had the notice. accountIds narrows it to those
 * accounts, to try it on one first.
 */
export async function storageNoticeRecipients(
    input: { accountIds?: string[] } = {},
): Promise<NoticeRecipient[]> {
    const memberships = await prisma.membership.findMany({
        where: {
            role: "admin",
            user: { emailConfirmedAt: { not: null } },
            account: {
                ...(input.accountIds ? { id: { in: input.accountIds } } : {}),
                projects: { some: { kind: "web", isDemo: false } },
            },
        },
        select: {
            userId: true,
            accountId: true,
            user: { select: { email: true, locale: true } },
            account: { select: { name: true } },
        },
        orderBy: [{ accountId: "asc" }, { userId: "asc" }],
    });
    const sent = await prisma.noticeSent.findMany({
        where: { notice: STORAGE_NOTICE },
        select: { userId: true, accountId: true },
    });
    const done = new Set(sent.map((row) => `${row.userId} ${row.accountId}`));
    return memberships
        .filter((row) => !done.has(`${row.userId} ${row.accountId}`))
        .map((row) => ({
            userId: row.userId,
            accountId: row.accountId,
            accountName: row.account.name,
            email: row.user.email,
            locale: localeOr(row.user.locale),
        }));
}

/** The notice's sentences in one language, shared by the text and the designed email. */
export function storageNoticeWords(locale: Locale, input: { accountName: string; day: Date }) {
    const t = translator(locale, "mail");
    const names = { account: input.accountName, day: mailDay(locale, input.day) };
    return {
        subject: t("storageNotice.subject"),
        lead: t("storageNotice.lead", names),
        changes: t("storageNotice.changes", names),
        same: t("storageNotice.same"),
        off: t("storageNotice.off"),
        turnOn: t("storageNotice.turnOn"),
        when: t("storageNotice.when"),
        nothingElse: t("storageNotice.nothingElse"),
        because: t("storageNotice.because", names),
    };
}

/** The docs page on when to turn Storage on, in the recipient's language. */
export function storagePage(appUrl: string, locale: Locale): string {
    const origin = docsOrigin(appUrl.replace(/\/+$/, ""));
    return `${origin}/docs/${locale === "en" ? "" : `${locale}/`}guide/storage`;
}

export function storageNoticeMail(
    person: NoticeRecipient,
    input: { appUrl: string; now: Date },
): Mail {
    const words = storageNoticeWords(person.locale, {
        accountName: person.accountName,
        day: input.now,
    });
    const page = storagePage(input.appUrl, person.locale);
    return {
        to: person.email,
        kind: "storage-notice",
        locale: person.locale,
        subject: words.subject,
        text: [
            words.lead,
            [words.changes, `- ${words.same}`, `- ${words.off}`].join("\n"),
            words.turnOn,
            `${words.when}: ${page}`,
            words.nothingElse,
            words.because,
        ].join("\n\n"),
        email: createElement(StorageNoticeEmail, {
            locale: person.locale,
            words,
            storagePage: page,
        }),
    };
}

export type NoticeResult = {
    byLocale: Partial<Record<Locale, number>>;
    sent: number;
    failed: number;
};

/**
 * Without send, counts who would get the notice, by language, and sends
 * nothing. With send, sends each one and remembers it once the mail went out
 * (or, with no mail provider, was written to the log; a delivery a
 * transport held back because the address is on a do-not-send list counts as
 * done too, so the notice is not retried forever); a failure is logged,
 * counted and tried again on the next run.
 */
export async function sendStorageNotice(input: {
    send: boolean;
    sendMail: MailSender;
    now: Date;
    appUrl?: string;
    log: { error: (details: object, message: string) => void };
    accountIds?: string[];
}): Promise<NoticeResult> {
    const people = await storageNoticeRecipients({ accountIds: input.accountIds });
    const result: NoticeResult = { byLocale: {}, sent: 0, failed: 0 };
    for (const person of people)
        result.byLocale[person.locale] = (result.byLocale[person.locale] ?? 0) + 1;
    if (!input.send) return result;

    const appUrl = input.appUrl ?? DEFAULT_APP_URL;
    for (const person of people) {
        try {
            // "sent", "logged" with no mail provider, or "suppressed" when the address
            // is on a do-not-send list; all three are remembered so the notice is
            // not retried. A failure throws.
            await input.sendMail(storageNoticeMail(person, { appUrl, now: input.now }));
            await prisma.noticeSent.create({
                data: {
                    notice: STORAGE_NOTICE,
                    userId: person.userId,
                    accountId: person.accountId,
                    sentAt: input.now,
                },
            });
            result.sent += 1;
            continue;
        } catch (error) {
            // The error only: the address is a customer's, and this is a log line.
            input.log.error({ err: error }, "storage notice not sent");
        }
        result.failed += 1;
    }
    return result;
}

if (isEntrypoint(import.meta.filename)) {
    const args = process.argv.slice(2);
    const send = args.includes("--send");
    const accountArg = args[args.indexOf("--account") + 1];
    const accountIds = args.includes("--account") && accountArg ? [accountArg] : undefined;
    const log = { error: (details: object, message: string) => console.error(message, details) };

    // Read here, not at the top: a file importing this one for its helpers must not
    // load the build's plug-ins.
    const { plugins } = await import("../plugins.ts");
    // Only a pool for a plug-in's transport, and only if one is asked for.
    const mail = commandMail({ entries: plugins });
    try {
        if (!(send && (await refuseWithoutTransport(mail.sendMail)))) {
            const result = await sendStorageNotice({
                send,
                sendMail: mail.sendMail,
                now: new Date(),
                appUrl: process.env.APP_URL,
                log,
                accountIds,
            });
            const counts = Object.entries(result.byLocale)
                .map(([locale, count]) => `${locale}: ${count}`)
                .join(", ");
            // Counts only, never addresses: this output ends up in terminals and logs.
            console.log(`Admins to tell: ${counts || "none"}.`);
            if (send) {
                console.log(`Sent: ${result.sent}. Failed: ${result.failed}.`);
                if (result.failed) process.exitCode = 1;
            } else if (counts) {
                console.log("Nothing sent. Run again with --send to email them.");
            }
        }
    } finally {
        // An error still lets go of the pool a plug-in's transport opened.
        await mail.close();
        await prisma.$disconnect();
    }
}
