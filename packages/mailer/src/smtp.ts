import { render } from "@react-email/render";
import nodemailer from "nodemailer";
import type { InlineImage, Mail, MailSender } from "./types.ts";

// Nodemailer waits two minutes for a connection and ten for a quiet socket by
// default. A request that sends mail is waiting on it, so a provider that has
// stopped answering has to fail in seconds rather than hold the request open.
const TIMEOUTS = { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 };

// Any SMTP provider, configured by one URL, for example
// smtps://user:password@smtp.example.com:465. A URL rather than five separate
// variables because it is how every provider documents its credentials, and
// one value is one thing to get wrong instead of five.
//
// Deliberately not tied to a provider's own API. Self-hosters bring whatever
// mail they already have, and switching providers is an environment change.
//
// The inline images are passed in rather than read here, so this package
// carries no brand of its own.
export function createSmtpSender(options: {
    url: string | undefined;
    from: string;
    inline?: InlineImage[];
    // Whether to keep a message's text out of the log. Defaults to whether
    // NODE_ENV is production, for a caller with no environment of its own to pass.
    production?: boolean;
    // Advice for an operator, added to the log when there is no provider. The
    // package knows nothing of how its caller is configured or run, so what to
    // set and which command mints a link is the caller's to say. `unset` is
    // always shown; `production` instead of the message's text in production.
    hints?: { unset?: string; production?: string };
}): MailSender {
    const {
        url,
        from,
        inline = [],
        production = process.env.NODE_ENV === "production",
        hints,
    } = options;

    if (!url) {
        // Without a provider the message goes to the server log, so the flow
        // stays usable before mail is configured. It logs rather than throws: a
        // missing provider must not turn "forgot password" into a 500 that tells
        // the requester something failed.
        //
        // In production the log names the email but never holds its text, whose
        // links are credentials (privacy promise 1.6). The caller's hint says what
        // the operator does instead. On a developer's machine the whole message is
        // printed, to follow it.
        const log: MailSender = async (mail) => {
            const body = production
                ? `  Its text is not written here.${hints?.production ? ` ${hints.production}` : ""}`
                : mail.text;
            console.warn(
                `[mail] No mail provider is set, so this was not sent.${hints?.unset ? ` ${hints.unset}` : ""}\n  to: ${mail.to}\n  subject: ${mail.subject}\n${body}`,
            );
            return "logged";
        };
        log.ready = async () => false;
        return log;
    }

    const transport = nodemailer.createTransport({ url, ...TIMEOUTS });

    // The design is the extra, never the message: if a template fails to
    // render, the text goes alone, as every email went before it had one, and
    // the log says why. A template bug must not stop a password reset.
    async function designed(mail: Mail): Promise<string | undefined> {
        if (!mail.email) return undefined;
        try {
            return await render(mail.email);
        } catch (error) {
            console.error(
                `[mail] the designed version of "${mail.subject}" failed to render, so the text was sent alone`,
                error,
            );
            return undefined;
        }
    }

    const send: MailSender = async (mail) => {
        const html = await designed(mail);
        await transport.sendMail({
            from,
            to: mail.to,
            subject: mail.subject,
            text: mail.text,
            ...(html
                ? {
                      html,
                      // Images travel inside the message, so opening it loads nothing.
                      ...(inline.length > 0
                          ? {
                                attachments: inline.map((image) => ({
                                    ...image,
                                    contentDisposition: "inline" as const,
                                })),
                            }
                          : {}),
                  }
                : {}),
            ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
            ...(mail.headers ? { headers: mail.headers } : {}),
        });
        return "sent";
    };
    send.ready = async () => true;
    return send;
}

// For mail that follows an action which has already happened. A failure is
// logged for the operator and never fails or undoes the action, because every
// screen that sends mail also offers the same thing another way. Resolves
// whether a provider took the message: "logged" and "suppressed" are both not
// sent.
export async function sendQuietly(
    // `any` so a sender for the app's own kinds is accepted without the caller
    // widening it, since a function of a narrower kind or locale is not assignable to one of string.
    // oxlint-disable-next-line typescript/no-explicit-any
    sendMail: MailSender<any, any>,
    // oxlint-disable-next-line typescript/no-explicit-any
    mail: Mail<any, any>,
    log: { error(details: object, message: string): void },
): Promise<boolean> {
    try {
        return (await sendMail(mail)) === "sent";
    } catch (error) {
        log.error({ err: error, to: mail.to }, `email not sent: ${mail.subject}`);
        return false;
    }
}
