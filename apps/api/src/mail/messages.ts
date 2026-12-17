import { createElement } from "react";
import type { Role } from "../accounts/access.ts";
import { localizedLink } from "../i18n/links.ts";
import { translator, type Locale } from "../i18n/locale.ts";
import { AccountDeletedEmail } from "./emails/account-deleted.tsx";
import { ConfirmationEmail } from "./emails/confirmation.tsx";
import { DomainDecisionEmail } from "./emails/domain-decision.tsx";
import { ImportEmail } from "./emails/import-done.tsx";
import { INVITATION_LEAD, InvitationEmail } from "./emails/invitation.tsx";
import { ResetEmail } from "./emails/reset.tsx";
import { TwoFactorEmail } from "./emails/two-factor.tsx";
import type { Mail } from "./send.ts";

export { domainRequestedMail } from "./domain-request-mail.ts";

// Every email the product sends about a login and its account, in one place
// so their wording can be read side by side. Each has its plain text here and
// its designed version in emails/, made of the same sentences from the mail
// catalog, in the recipient's language. Every value
// reaches the HTML as a React child, so an account name is escaped, never
// markup. A link to a public page opens it in that language.

const paragraphs = (...lines: string[]) => lines.join("\n\n");

/** A day as the recipient's language writes it; English keeps "1 October 2026". */
export function mailDay(locale: Locale, date: Date, withYear = true): string {
    return new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "long",
        ...(withYear ? { year: "numeric" } : {}),
        timeZone: "UTC",
    }).format(date);
}

/** locale: the inviter's, who wrote it. */
export function invitationMail(input: {
    locale: Locale;
    accountName: string;
    email: string;
    role: Role;
    link: string;
    invitedByEmail: string;
}): Mail {
    const t = translator(input.locale, "mail");
    const link = localizedLink(input.link, input.locale);
    return {
        to: input.email,
        replyTo: input.invitedByEmail,
        kind: "invitation",
        locale: input.locale,
        subject: t("invitation.subject", { account: input.accountName }),
        email: createElement(InvitationEmail, {
            locale: input.locale,
            accountName: input.accountName,
            email: input.email,
            invitedByEmail: input.invitedByEmail,
            role: input.role,
            link,
        }),
        text: paragraphs(
            t(INVITATION_LEAD[input.role], {
                inviter: input.invitedByEmail,
                account: input.accountName,
            }),
            t("invitation.within"),
            link,
            t("invitation.once", { email: input.email }),
            t("invitation.notExpecting"),
        ),
    };
}

export function domainDecisionMail(input: {
    locale: Locale;
    to: string;
    accountName: string;
    domain: string;
    decision: { approved: true } | { approved: false; reason: string };
    domainsUrl: string;
}): Mail {
    const t = translator(input.locale, "mail");
    const names = { domain: input.domain, account: input.accountName };
    const email = createElement(DomainDecisionEmail, {
        locale: input.locale,
        accountName: input.accountName,
        domain: input.domain,
        decision: input.decision,
        domainsUrl: input.domainsUrl,
    });
    if (input.decision.approved) {
        return {
            to: input.to,
            kind: "domain-decision",
            locale: input.locale,
            subject: t("domainDecision.approved.subject", names),
            email,
            text: paragraphs(
                `${t("domainDecision.approved.lead", names)}\n${t("domainDecision.approved.external")}`,
                input.domainsUrl,
            ),
        };
    }
    return {
        to: input.to,
        kind: "domain-decision",
        locale: input.locale,
        subject: t("domainDecision.declined.subject", names),
        email,
        text: paragraphs(
            t("domainDecision.declined.lead", names),
            `  ${input.decision.reason}`,
            t("domainDecision.declined.dns"),
            input.domainsUrl,
        ),
    };
}

// Sent at signup, and again on request. It carries nothing the user typed, not
// even the account name, so a login made with someone else's address cannot
// be used to put words in their inbox.
export function confirmationMail(input: { locale: Locale; to: string; link: string }): Mail {
    const t = translator(input.locale, "mail");
    const link = localizedLink(input.link, input.locale);
    return {
        to: input.to,
        kind: "confirmation",
        locale: input.locale,
        subject: t("confirmation.subject"),
        email: createElement(ConfirmationEmail, { locale: input.locale, link }),
        text: paragraphs(
            t("confirmation.created"),
            t("confirmation.ifYou"),
            link,
            t("confirmation.until"),
            t("confirmation.notYou"),
        ),
    };
}

// For a link asked for but never delivered: mail was off, or the provider
// refused it. Sent by the catch-up command and by an operator's button. Like
// the usual emails, these carry nothing the person typed:
// only the date they asked, which the server recorded itself.
export function lateConfirmationMail(input: {
    locale: Locale;
    to: string;
    link: string;
    requestedAt: Date;
    operatorId?: string;
}): Mail {
    const t = translator(input.locale, "mail");
    const link = localizedLink(input.link, input.locale);
    const requestedOn = mailDay(input.locale, input.requestedAt);
    return {
        to: input.to,
        kind: "confirmation",
        late: true,
        operatorId: input.operatorId,
        locale: input.locale,
        subject: t("confirmation.subject"),
        email: createElement(ConfirmationEmail, { locale: input.locale, link, requestedOn }),
        text: paragraphs(
            t("confirmation.createdLate", { day: requestedOn }),
            t("confirmation.ifYou"),
            link,
            t("confirmation.until"),
            t("confirmation.notYou"),
        ),
    };
}

// A day to act on it rather than the usual hour: it reaches someone who asked
// days ago and may not be at their inbox when it lands.
export function lateResetMail(input: {
    locale: Locale;
    to: string;
    link: string;
    requestedAt: Date;
    operatorId?: string;
}): Mail {
    const t = translator(input.locale, "mail");
    const link = localizedLink(input.link, input.locale);
    const requestedOn = mailDay(input.locale, input.requestedAt);
    return {
        to: input.to,
        kind: "reset",
        late: true,
        operatorId: input.operatorId,
        locale: input.locale,
        subject: t("reset.subject"),
        email: createElement(ResetEmail, {
            locale: input.locale,
            link,
            within: "day",
            requestedOn,
        }),
        text: paragraphs(
            t("reset.askedLate", { day: requestedOn }),
            t("reset.stillNeed"),
            link,
            t("reset.notYouLate"),
        ),
    };
}

// The usual reset email. within says how long the link lasts: an hour from
// the sign-in page, a day when an operator sends it.
export function resetMail(input: {
    locale: Locale;
    to: string;
    link: string;
    within: "hour" | "day";
    operatorId?: string;
}): Mail {
    const t = translator(input.locale, "mail");
    const link = localizedLink(input.link, input.locale);
    return {
        to: input.to,
        kind: "reset",
        operatorId: input.operatorId,
        locale: input.locale,
        subject: t("reset.subject"),
        email: createElement(ResetEmail, { locale: input.locale, link, within: input.within }),
        text: paragraphs(
            t("reset.asked"),
            input.within === "hour" ? t("reset.withinHour") : t("reset.withinDay"),
            link,
            t("reset.notYou"),
        ),
    };
}

// Two-factor sign-in. About the login's security, so
// sent whatever the notification settings say; never with a code in them.

function twoFactorMail(input: {
    locale: Locale;
    to: string;
    subject: string;
    heading: string;
    paragraphs: string[];
    action?: { href: string; label: string };
    note?: string;
}): Mail {
    const { locale, to, subject, heading, action, note } = input;
    return {
        to,
        kind: "two-factor",
        locale,
        subject,
        email: createElement(TwoFactorEmail, {
            locale,
            heading,
            paragraphs: input.paragraphs,
            action,
            note,
        }),
        text: paragraphs(
            ...input.paragraphs,
            ...(action ? [`${action.label}:\n${action.href}`] : []),
            ...(note ? [note] : []),
        ),
    };
}

/**
 * To an Admin of an account just deleted. deletedBy is the address of the
 * Admin who deleted it, or null when that is the recipient.
 */
export function accountDeletedMail(input: {
    locale: Locale;
    to: string;
    accountName: string;
    deletedBy: string | null;
    deletedAt: Date;
}): Mail {
    const { locale } = input;
    const t = translator(locale, "mail");
    const names = {
        account: input.accountName,
        day: mailDay(locale, input.deletedAt),
        person: input.deletedBy ?? "",
    };
    const heading = t("accountDeleted.heading", names);
    const lines = [
        input.deletedBy === null
            ? t("accountDeleted.leadByYou", names)
            : t("accountDeleted.lead", names),
        t("accountDeleted.gone"),
        t("accountDeleted.stays"),
    ];
    const note = input.deletedBy === null ? undefined : t("accountDeleted.note", names);
    return {
        to: input.to,
        kind: "account-deleted",
        locale,
        subject: t("accountDeleted.subject", names),
        email: createElement(AccountDeletedEmail, { locale, heading, paragraphs: lines, note }),
        text: paragraphs(...lines, ...(note ? [note] : [])),
    };
}

export function twoFactorAdminResetMail(input: {
    locale: Locale;
    to: string;
    accountName: string;
}): Mail {
    const t = translator(input.locale, "mail");
    return twoFactorMail({
        locale: input.locale,
        to: input.to,
        subject: t("twoFactor.wasReset"),
        heading: t("twoFactor.wasReset"),
        paragraphs: [
            t("twoFactor.adminReset.lead", { account: input.accountName }),
            t("twoFactor.setUpAgain"),
        ],
        note: t("twoFactor.adminReset.note"),
    });
}

export function twoFactorResetLinkMail(input: { locale: Locale; to: string; link: string }): Mail {
    const t = translator(input.locale, "mail");
    return twoFactorMail({
        locale: input.locale,
        to: input.to,
        subject: t("twoFactor.link.subject"),
        heading: t("twoFactor.link.heading"),
        paragraphs: [t("twoFactor.link.lead"), t("twoFactor.link.how")],
        action: {
            href: localizedLink(input.link, input.locale),
            label: t("twoFactor.link.button"),
        },
        note: t("twoFactor.link.note"),
    });
}

export function twoFactorResetScheduledMail(input: {
    locale: Locale;
    to: string;
    login: string;
    dueAt: Date;
    membersUrl: string;
}): Mail {
    const t = translator(input.locale, "mail");
    const day = mailDay(input.locale, input.dueAt, false);
    return twoFactorMail({
        locale: input.locale,
        to: input.to,
        subject: t("twoFactor.scheduled.subject", { login: input.login, day }),
        heading: t("twoFactor.scheduled.heading"),
        paragraphs: [
            t("twoFactor.scheduled.lead", { login: input.login, day }),
            t("twoFactor.scheduled.cancel"),
        ],
        action: { href: input.membersUrl, label: t("twoFactor.scheduled.button") },
    });
}

export function twoFactorResetCancelledMail(input: { locale: Locale; to: string }): Mail {
    const t = translator(input.locale, "mail");
    return twoFactorMail({
        locale: input.locale,
        to: input.to,
        subject: t("twoFactor.cancelled.subject"),
        heading: t("twoFactor.cancelled.subject"),
        paragraphs: [t("twoFactor.cancelled.lead"), t("twoFactor.cancelled.nothing")],
    });
}

/** login: set when it goes to the login's Admins rather than the login itself. */
export function twoFactorResetDoneMail(input: {
    locale: Locale;
    to: string;
    login?: string;
}): Mail {
    const t = translator(input.locale, "mail");
    return twoFactorMail({
        locale: input.locale,
        to: input.to,
        subject: input.login
            ? t("twoFactor.done.subjectFor", { login: input.login })
            : t("twoFactor.wasReset"),
        heading: t("twoFactor.done.heading"),
        paragraphs: input.login
            ? [t("twoFactor.done.leadFor", { login: input.login })]
            : [t("twoFactor.done.lead"), t("twoFactor.setUpAgain")],
    });
}

// An import's end, to every Admin of the account, whatever
// their notification settings: they started it, or share the account it
// changed.

export type ImportMailSource = "ga4" | "plausible" | "fathom";
export type ImportErrorKey =
    | "importSignedOut"
    | "importQuota"
    | "importInterrupted"
    | "importFailed"
    | "importNoDays";

export function importDoneMail(input: {
    locale: Locale;
    to: string;
    projectName: string;
    source: ImportMailSource;
    from: Date;
    until: Date;
    link: string;
    withheld: boolean;
}): Mail {
    const t = translator(input.locale, "mail");
    const source = t(`import.source.${input.source}`);
    const values = {
        source,
        project: input.projectName,
        from: mailDay(input.locale, input.from),
        until: mailDay(input.locale, input.until),
    };
    const lines = [
        t("import.done.lead", values),
        t("import.done.numbers", values),
        ...(input.withheld ? [t("import.done.withheld")] : []),
    ];
    const action = { href: input.link, label: t("import.button") };
    return {
        to: input.to,
        kind: "import",
        locale: input.locale,
        subject: t("import.done.subject", values),
        email: createElement(ImportEmail, {
            locale: input.locale,
            heading: t("import.done.heading"),
            paragraphs: lines,
            action,
        }),
        text: paragraphs(...lines, `${action.label}:\n${action.href}`),
    };
}

export function importFailedMail(input: {
    locale: Locale;
    to: string;
    projectName: string;
    source: ImportMailSource;
    error: ImportErrorKey;
    link: string;
}): Mail {
    const t = translator(input.locale, "mail");
    const values = { source: t(`import.source.${input.source}`), project: input.projectName };
    const lines = [t(`import.failed.${input.error}`, values)];
    const action = { href: input.link, label: t("import.button") };
    return {
        to: input.to,
        kind: "import",
        locale: input.locale,
        subject: t("import.failed.subject", values),
        email: createElement(ImportEmail, {
            locale: input.locale,
            heading: t("import.failed.heading"),
            paragraphs: lines,
            action,
        }),
        text: paragraphs(...lines, `${action.label}:\n${action.href}`),
    };
}
