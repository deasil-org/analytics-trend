import {
    createSmtpSender,
    sendQuietly,
    type Delivery,
    type Mail as BaseMail,
    type MailSender as BaseSender,
} from "@analytics-trend/mailer";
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
export type Mail = BaseMail<MailKind>;

export type MailSender = BaseSender<MailKind>;

export type { Delivery };

// The transport lives in @analytics-trend/mailer; this wraps it with what
// belongs to the app: its address, its environment and its logo.
export function createMailSender(env: NodeJS.ProcessEnv = process.env): MailSender {
    return createSmtpSender({
        url: env.SMTP_URL,
        from: env.MAIL_FROM ?? "AnalyticsTrend <no-reply@analyticstrend.com>",
        production: env.NODE_ENV === "production",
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
