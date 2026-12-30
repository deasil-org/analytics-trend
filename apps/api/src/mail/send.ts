import {
    createSmtpSender,
    sendQuietly,
    type Delivery,
    type Mail as BaseMail,
    type MailSender as BaseSender,
} from "@analytics-trend/mailer";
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

// What a message holds is described by the mailer package; here it is fixed to
// this app's own kinds. kind, late, operatorId and locale are for the record
// (mail/record.ts), never the message.
// The package takes any string for a locale; here it is one of the app's own.
export type Mail = BaseMail<MailKind, Locale>;

export type MailSender = BaseSender<MailKind, Locale>;

export type { Delivery };

// The transport lives in @analytics-trend/mailer; this wraps it with what
// belongs to the app: its address, its environment and its logo.
export function createMailSender(env: NodeJS.ProcessEnv = process.env): MailSender {
    return createSmtpSender({
        url: env.SMTP_URL,
        from: env.MAIL_FROM ?? "AnalyticsTrend <no-reply@analyticstrend.com>",
        production: env.NODE_ENV === "production",
        hints: {
            unset: "SMTP_URL is not set.",
            production: "For a sign-in link, run the reset-link command for this address.",
        },
        inline: [
            {
                cid: LOGO_CID,
                filename: "analyticstrend.png",
                content: logoPng(),
                contentType: "image/png",
            },
        ],
    });
}

export { sendQuietly };
