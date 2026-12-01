import deErrors from "./messages/de/errors.ts";
import deMail from "./messages/de/mail.ts";
import enErrors from "./messages/en/errors.ts";
import enMail from "./messages/en/mail.ts";
import esErrors from "./messages/es/errors.ts";
import esMail from "./messages/es/mail.ts";
import frErrors from "./messages/fr/errors.ts";
import frMail from "./messages/fr/mail.ts";
import ptErrors from "./messages/pt/errors.ts";
import ptMail from "./messages/pt/mail.ts";

// The API's catalogs in every language: the
// errors a person reads on the site, and the emails. The API sends only
// text, never a catalog, so all five live in memory together.

export type ApiNamespaces = { errors: typeof enErrors; mail: typeof enMail };
export type ApiNamespace = keyof ApiNamespaces;

export const MESSAGES = {
    en: { errors: enErrors, mail: enMail },
    fr: { errors: frErrors, mail: frMail },
    es: { errors: esErrors, mail: esMail },
    pt: { errors: ptErrors, mail: ptMail },
    de: { errors: deErrors, mail: deMail },
} as const;

export type ErrorKey = keyof typeof enErrors;
