import type { ReactElement } from "react";

// "sent" when a provider took the message, "logged" when there is no provider
// and it went to the server log instead, "suppressed" when a transport refused
// the address on purpose. The difference is what lets a screen say "we emailed
// it" only when that is true.
export type Delivery = "sent" | "logged" | "suppressed";

// kind, late, operatorId and locale are for whoever keeps a record of the mail,
// never the message: a transport sends to, subject, text, the rendered email,
// replyTo and headers. locale is the language the message is written in, the
// recipient's. kind is the caller's own label and is passed through unchanged.
// A caller with a fixed set of kinds or locales names them, so its own code is
// checked against them; the package asks only for strings.
export type Mail<Kind extends string = string, Locale extends string = string> = {
    to: string;
    subject: string;
    text: string;
    // The same message designed: a React Email template, rendered at send time
    // and sent beside the text, which stays the version a mail app that
    // prefers text shows.
    email?: ReactElement;
    replyTo?: string;
    kind: Kind;
    late?: boolean;
    operatorId?: string;
    locale: Locale;
    // Extra transport headers, such as one-click unsubscribe.
    headers?: Record<string, string>;
};

export type MailSender<Kind extends string = string, Locale extends string = string> = ((
    mail: Mail<Kind, Locale>,
) => Promise<Delivery>) & {
    // Whether a real transport is behind this sender, so a command can refuse
    // to send when there is nothing real to send with. Absent means unknown,
    // which is read as true.
    ready?: () => Promise<boolean>;
};

// An image that travels inside the message, referenced from the HTML as
// cid:<cid>, so opening the mail loads nothing from anywhere.
export type InlineImage = {
    cid: string;
    filename: string;
    content: Buffer;
    contentType: string;
};
