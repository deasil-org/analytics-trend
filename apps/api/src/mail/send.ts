import { render } from "@react-email/render";
import nodemailer from "nodemailer";
import type { ReactElement } from "react";
import type { Locale } from "../i18n/locale.ts";
import { LOGO_CID, logoPng } from "./logo.ts";

// replyTo for mail sent on someone's behalf, like an invitation: the sender is
// no-reply, and a question about it belongs with the person who sent it.
export type MailKind =
    | "confirmation"
    | "reset"
    | "invitation"
    | "domain-request"
    | "domain-decision"
    | "weekly-report"
    | "no-events"
    | "events-resumed"
    | "traffic-spike"
    | "two-factor"
    | "account-deleted"
    | "storage-notice"
    | "import"
    // A plug-in's own email: plugin:<plug-in>:<its kind> (plugins/context.ts).
    | `plugin:${string}`;

// kind, late, operatorId and locale are for the record (mail/record.ts),
// never the message: the transport sends to, subject, text, the rendered
// email, replyTo and headers. locale is the language the message is written
// in, the recipient's.
export type Mail = {
    to: string;
    subject: string;
    text: string;
    // The same message designed: a React Email template,
    // rendered here at send time and sent beside the text, which stays the
    // version a mail app that prefers text shows.
    email?: ReactElement;
    replyTo?: string;
    kind: MailKind;
    late?: boolean;
    operatorId?: string;
    locale: Locale;
    // Extra transport headers, such as one-click unsubscribe.
    headers?: Record<string, string>;
};

// "sent" when a provider took the message, "logged" when there is no provider
// and it went to the server log instead. The difference is what lets a screen
// say "we emailed it" only when that is true.
export type Delivery = "sent" | "logged";

export type MailSender = (mail: Mail) => Promise<Delivery>;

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
export function createMailSender(env: NodeJS.ProcessEnv = process.env): MailSender {
    const url = env.SMTP_URL;
    const from = env.MAIL_FROM ?? "AnalyticsTrend <no-reply@analyticstrend.com>";

    if (!url) {
        // Without a provider the message goes to the server log, so the flow
        // stays usable before mail is configured. It logs rather than throws: a
        // missing provider must not turn "forgot password" into a 500 that tells
        // the requester something failed.
        //
        // In production the log names the email but never holds its text, whose
        // links are credentials (privacy promise 1.6). The operator mints a link
        // with the reset-link command instead, which also confirms the address.
        // On a developer's machine the whole message is printed, to follow it.
        const production = env.NODE_ENV === "production";
        return async (mail) => {
            const body = production
                ? "  Its link is not written here. For a sign-in link, run the reset-link command for this address."
                : mail.text;
            console.warn(
                `[mail] SMTP_URL is not set, so this was not sent.\n  to: ${mail.to}\n  subject: ${mail.subject}\n${body}`,
            );
            return "logged";
        };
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

    return async (mail) => {
        const html = await designed(mail);
        await transport.sendMail({
            from,
            to: mail.to,
            subject: mail.subject,
            text: mail.text,
            ...(html
                ? {
                      html,
                      // The logo travels inside the message, so opening it loads nothing.
                      attachments: [
                          {
                              filename: "analyticstrend.png",
                              content: logoPng(),
                              contentType: "image/png",
                              cid: LOGO_CID,
                              contentDisposition: "inline" as const,
                          },
                      ],
                  }
                : {}),
            ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
            ...(mail.headers ? { headers: mail.headers } : {}),
        });
        return "sent";
    };
}

// For mail that follows an action which has already happened. A failure is
// logged for the operator and never fails or undoes the action, because every
// screen that sends mail also offers the same thing another way. Resolves
// whether a provider took the message.
export async function sendQuietly(
    sendMail: MailSender,
    mail: Mail,
    log: { error: (details: object, message: string) => void },
): Promise<boolean> {
    try {
        return (await sendMail(mail)) === "sent";
    } catch (error) {
        log.error({ err: error, to: mail.to }, `email not sent: ${mail.subject}`);
        return false;
    }
}
