import { createElement } from "react";
import { translator, type Locale } from "../i18n/locale.ts";
import { BillingEmail } from "../mail/emails/billing.tsx";
import type { Mail } from "../mail/send.ts";

// The billing emails, to an account's admins, each in their
// own language. `date` is the day the email is about:
// the trial's end, the day collection stops, or the day the data is removed.

export type BillingMailKind =
    | "trial-ending"
    | "trial-ended"
    | "stopped"
    | "final-warning"
    | "removed"
    | "welcome-back"
    | "payment-failed";

/** A billing day as the recipient's language writes it; English keeps "October 1, 2026". */
export function billingDay(locale: Locale, date: Date): string {
    return new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
    }).format(date);
}

function words(
    locale: Locale,
    account: string,
    kind: BillingMailKind,
    date: Date,
): { title: string; lines: string[] } {
    const t = translator(locale, "mail");
    const values = { account, day: billingDay(locale, date) };
    switch (kind) {
        case "trial-ending":
            return {
                title: t("billing.trialEnding.title", values),
                lines: [t("billing.trialEnding.lead", values), t("billing.trialEnding.time")],
            };
        case "trial-ended":
            return {
                title: t("billing.trialEnded.title", values),
                lines: [t("billing.trialEnded.lead", values), t("billing.trialEnded.after")],
            };
        case "stopped":
            return {
                title: t("billing.stopped.title", values),
                lines: [
                    t("billing.stopped.lead", values),
                    t("billing.stopped.kept"),
                    `${t("billing.stopped.removal", values)} ${t("billing.keep")}`,
                ],
            };
        case "final-warning":
            return {
                title: t("billing.finalWarning.title", values),
                lines: [
                    t("billing.finalWarning.lead", values),
                    `${t("billing.finalWarning.before")} ${t("billing.keep")}`,
                ],
            };
        case "removed":
            return {
                title: t("billing.removed.title", values),
                lines: [
                    t("billing.removed.lead", values),
                    `${t("billing.keep")} ${t("billing.again")}`,
                ],
            };
        case "welcome-back":
            return {
                title: t("billing.welcomeBack.title", values),
                lines: [t("billing.welcomeBack.lead", values), t("billing.welcomeBack.again")],
            };
        case "payment-failed":
            return {
                title: t("billing.paymentFailed.title", values),
                lines: [t("billing.paymentFailed.lead", values), t("billing.paymentFailed.card")],
            };
    }
}

export function billingMail(input: {
    locale: Locale;
    to: string;
    accountName: string;
    kind: BillingMailKind;
    date: Date;
    appUrl: string;
}): Mail {
    const t = translator(input.locale, "mail");
    const actionUrl = `${input.appUrl.replace(/\/+$/, "")}/account/billing`;
    const { title, lines } = words(input.locale, input.accountName, input.kind, input.date);
    return {
        to: input.to,
        kind: "billing",
        locale: input.locale,
        subject: title,
        text: [...lines, `${t("billing.page")}: ${actionUrl}`].join("\n\n"),
        email: createElement(BillingEmail, { locale: input.locale, title, lines, actionUrl }),
    };
}
