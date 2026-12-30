import { localeOr, type Locale } from "../i18n/locale.ts";
import { isEntrypoint } from "../cli.ts";
import { prisma } from "../db.ts";
import { lateConfirmationMail, lateResetMail } from "../mail/messages.ts";
import { sendQuietly, type MailSender } from "../mail/send.ts";
import { commandMail, refuseWithoutTransport } from "../mail/transport.ts";
import { issueConfirmationLink } from "./email-confirmation.ts";
import { DEFAULT_APP_URL, issueResetLink } from "./password-reset.ts";

// Until a mail provider is configured, every confirmation and reset link is
// written to the server log instead of an inbox (mail/send.ts). This catches
// up afterwards: it finds the people still waiting on a link they asked for
// before mail worked, and sends each a fresh one, once, saying it never
// reached them.
//
// "Before mail worked" is a time the operator gives, because nothing in the
// database records whether an email went out. Anyone who has a link from after
// that time already got their email, from the app or from an earlier run of
// this, so a second run sends nothing.

// A day rather than the usual hour: the email reaches someone who asked days
// ago and may not be at their inbox when it lands.
export const MISSED_RESET_TTL_MS = 24 * 3_600_000;

export type Missed = { userId: string; email: string; locale: Locale; requestedAt: Date };

export async function findMissedMail(input: {
    before: Date;
}): Promise<{ confirmations: Missed[]; resets: Missed[] }> {
    const { before } = input;

    const unconfirmed = await prisma.user.findMany({
        where: {
            emailConfirmedAt: null,
            emailConfirmations: {
                some: { createdAt: { lt: before } },
                none: { createdAt: { gte: before } },
            },
        },
        select: {
            id: true,
            email: true,
            locale: true,
            emailConfirmations: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { createdAt: true },
            },
        },
    });

    const asked = await prisma.user.findMany({
        where: {
            passwordResetTokens: {
                some: { createdAt: { lt: before } },
                none: { createdAt: { gte: before } },
            },
        },
        select: {
            id: true,
            email: true,
            locale: true,
            passwordChangedAt: true,
            passwordResetTokens: {
                orderBy: { createdAt: "desc" },
                take: 1,
                select: { createdAt: true, usedAt: true },
            },
        },
    });

    // Prisma loads each relation in its own query, so a login deleted between
    // the two comes back matched but with no links. It is gone, and is skipped.
    return {
        confirmations: unconfirmed.flatMap((user) => {
            const latest = user.emailConfirmations[0];
            return latest
                ? [
                      {
                          userId: user.id,
                          email: user.email,
                          locale: localeOr(user.locale),
                          requestedAt: latest.createdAt,
                      },
                  ]
                : [];
        }),
        resets: asked.flatMap((user) => {
            const latest = user.passwordResetTokens[0];
            // Done already: the link was used, or the password changed since.
            if (
                !latest ||
                latest.usedAt ||
                (user.passwordChangedAt && user.passwordChangedAt >= latest.createdAt)
            )
                return [];
            return [
                {
                    userId: user.id,
                    email: user.email,
                    locale: localeOr(user.locale),
                    requestedAt: latest.createdAt,
                },
            ];
        }),
    };
}

type Tally = { sent: number; failed: number };

export async function sendMissedMail(input: {
    before: Date;
    sendMail: MailSender;
    log: { error: (details: object, message: string) => void };
    appUrl?: string;
    now?: Date;
}): Promise<{ confirmations: Tally; resets: Tally }> {
    const now = input.now ?? new Date();
    const appUrl = input.appUrl ?? DEFAULT_APP_URL;
    const missed = await findMissedMail({ before: input.before });
    const result = { confirmations: { sent: 0, failed: 0 }, resets: { sent: 0, failed: 0 } };

    // One person at a time, each on their own: a login deleted since it was
    // found, or any other failure, is logged and counted, and everyone after it
    // still gets their email.
    async function each(
        people: Missed[],
        tally: Tally,
        deliver: (person: Missed) => Promise<boolean>,
        undo: (person: Missed) => Promise<unknown>,
    ) {
        for (const person of people) {
            try {
                if (await deliver(person)) {
                    tally.sent += 1;
                    continue;
                }
                // Unsent, so the link must not count as delivered: the next run retries.
                await undo(person);
            } catch (error) {
                input.log.error({ err: error, to: person.email }, "missed mail not sent");
            }
            tally.failed += 1;
        }
    }

    await each(
        missed.confirmations,
        result.confirmations,
        async (person) => {
            const link = await issueConfirmationLink(person.userId, { appUrl, now });
            return sendQuietly(
                input.sendMail,
                lateConfirmationMail({
                    locale: person.locale,
                    to: person.email,
                    link,
                    requestedAt: person.requestedAt,
                }),
                input.log,
            );
        },
        (person) =>
            prisma.emailConfirmation.deleteMany({
                where: { userId: person.userId, createdAt: now },
            }),
    );

    await each(
        missed.resets,
        result.resets,
        async (person) => {
            const link = await issueResetLink(person.userId, {
                appUrl,
                now,
                ttlMs: MISSED_RESET_TTL_MS,
            });
            return sendQuietly(
                input.sendMail,
                lateResetMail({
                    locale: person.locale,
                    to: person.email,
                    link,
                    requestedAt: person.requestedAt,
                }),
                input.log,
            );
        },
        (person) =>
            prisma.passwordResetToken.deleteMany({
                where: { userId: person.userId, createdAt: now },
            }),
    );

    return result;
}

if (isEntrypoint(import.meta.filename)) {
    const args = process.argv.slice(2);
    const beforeArg = args[args.indexOf("--before") + 1];
    const before = args.includes("--before") && beforeArg ? new Date(beforeArg) : undefined;

    if (!before || Number.isNaN(before.getTime())) {
        console.error(
            [
                "Usage: missed-mail --before <when mail started working, e.g. 2026-10-05T00:00:00Z> [--send]",
                "",
                "Without --send it lists who would get an email and sends nothing.",
            ].join("\n"),
        );
        process.exitCode = 1;
    } else {
        const missed = await findMissedMail({ before });
        const rows = [
            ...missed.confirmations.map((row) => ({
                email: "confirm address",
                to: row.email,
                asked: row.requestedAt.toISOString(),
            })),
            ...missed.resets.map((row) => ({
                email: "reset password",
                to: row.email,
                asked: row.requestedAt.toISOString(),
            })),
        ];
        if (rows.length === 0) console.log("Nobody is waiting on an email from before that time.");
        else console.table(rows);

        if (rows.length && args.includes("--send")) {
            // Read here, not at the top: a file importing this one for its helpers must
            // not load the build's plug-ins.
            const { plugins } = await import("../plugins.ts");
            const mail = commandMail({ entries: plugins });
            try {
                if (!(await refuseWithoutTransport(mail.sendMail))) {
                    const result = await sendMissedMail({
                        before,
                        sendMail: mail.sendMail,
                        log: { error: (details, message) => console.error(message, details) },
                        appUrl: process.env.APP_URL,
                    });
                    console.log(
                        `Confirmations: ${result.confirmations.sent} sent, ${result.confirmations.failed} failed. ` +
                            `Resets: ${result.resets.sent} sent, ${result.resets.failed} failed.`,
                    );
                    if (result.confirmations.failed || result.resets.failed) process.exitCode = 1;
                }
            } finally {
                // An error still lets go of the pool a plug-in's transport opened.
                await mail.close();
            }
        } else if (rows.length) {
            console.log("Nothing sent. Run again with --send to email them.");
        }
    }

    await prisma.$disconnect();
}
