import { prisma } from "../db.ts";
import type { MailSender } from "./send.ts";

const MAX_ERROR = 200;

// Wraps the one mail sender the app uses, so every email is recorded without
// each route remembering to. The send comes
// first and its result is what the caller gets: a record that cannot be
// written costs the history, never the email.
export function recordingSender(
    inner: MailSender,
    log: { error: (details: object, message: string) => void },
): MailSender {
    async function record(mail: Parameters<MailSender>[0], outcome: string, error?: unknown) {
        const to = mail.to.trim().toLowerCase();
        try {
            const user = await prisma.user.findUnique({
                where: { email: to },
                select: { id: true },
            });
            await prisma.emailLog.create({
                data: {
                    to,
                    userId: user?.id ?? null,
                    kind: mail.kind,
                    late: mail.late ?? false,
                    outcome,
                    error:
                        error === undefined
                            ? null
                            : String(error instanceof Error ? error.message : error).slice(
                                  0,
                                  MAX_ERROR,
                              ),
                    operatorId: mail.operatorId ?? null,
                },
            });
        } catch (failure) {
            // The error only: the address is a customer's, and this is a log line.
            log.error({ err: failure }, "email not recorded");
        }
    }

    const recorded: MailSender = async (mail) => {
        let delivery: Awaited<ReturnType<MailSender>>;
        try {
            delivery = await inner(mail);
        } catch (error) {
            await record(mail, "failed", error);
            throw error;
        }
        await record(mail, delivery);
        return delivery;
    };
    // The record changes nothing about whether a real transport is behind it,
    // and a command asks that before it sends.
    if (inner.ready) recorded.ready = inner.ready;
    return recorded;
}
