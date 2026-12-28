import type { FastifyInstance, FastifyRequest } from "fastify";
import type pg from "pg";
import type { Locale } from "../i18n/locale.ts";
import type { MailLayout, MailParts } from "../mail/emails/plugin-layout.tsx";
import type { MailSender } from "@analytics-trend/mailer";
import type { Delivery, Mail } from "../mail/send.ts";

// What a plug-in may add to the core. Every point is optional. The public
// repository runs none (plugins.ts); a build that adds its own replaces that
// list. The host (host.ts) keeps each plug-in's failures its own.

/** A plug-in's answer that the core should not take a batch of events: the status and body it answers with. */
export type Refusal = { status: number; body: Record<string, unknown> };

export type ApiPlugin = {
    /** Routes of its own, registered after the core's, in a scope of their own. */
    routes?(app: FastifyInstance): Promise<void>;
    /** An account was made. A failure is logged; the account stands. */
    onAccountCreated?(account: { id: string; name: string; createdAt: Date }): Promise<void>;
    /** An account is about to be deleted. Awaited before anything is removed; a failure stops the deletion. */
    onAccountDeleted?(accountId: string): Promise<void>;
    /**
     * A login was deleted, by the person, by the operator, or because deleting an account left it
     * with no account. Called after the row is gone, with the address it held as stored (lower-case),
     * so a plug-in that keeps data about an address can forget it. A failure or a hang is logged; the
     * login stays deleted, and the person never waits on it beyond the default timeout.
     */
    onLoginDeleted?(login: { email: string }): Promise<void>;
    /** Whether a batch of events for the account may be stored, or the refusal to answer with. Called for every batch: keep it cheap. */
    collection?(accountId: string, now: Date): Promise<Refusal | null>;
    /** How many members the account may have, or null for no limit of this plug-in's. */
    memberAllowance?(accountId: string): Promise<number | null>;
    /** Run every hour, after the core's own jobs. */
    hourly?(now: Date): Promise<void>;
    /** What the dashboard needs from this plug-in for the signed-in account, under the plug-in's name on /api/me. */
    accountView?(accountId: string): Promise<unknown>;
    /** The same for the operator's list of accounts, asked once for the whole list, keyed by account. */
    adminAccountViews?(accountIds: readonly string[]): Promise<Record<string, unknown>>;
    /** What /api/site tells the dashboard about this plug-in. */
    siteFeatures?(): unknown;
};

export type PluginLog = {
    info(details: object, message: string): void;
    error(details: object, message: string): void;
};

/** A plug-in's email: its kind is its own, recorded as plugin:<plug-in>:<kind>. */
export type PluginMail = Omit<Mail, "kind"> & { kind: string };

/** What the core gives a plug-in, so it never imports the core's files (context.ts). */
export type PluginContext = {
    name: string;
    /** The core's database, one small pool shared by every plug-in. */
    pool: pg.Pool;
    appUrl: string;
    production: boolean;
    /** The app's log, every line marked with the plug-in's name. */
    log: PluginLog;
    sendMail(mail: PluginMail): Promise<Delivery>;
    mailLayout: MailLayout;
    /** The body’s paragraph and button, styled as the core’s own emails are. */
    mailParts: MailParts;
    /** The account's admins with a confirmed address. Each carries their language: the core has no account-wide one. */
    accountAdmins(accountId: string): Promise<{ userId: string; email: string; locale: Locale }[]>;
    accountName(accountId: string): Promise<string | null>;
    /** Who is signed in, and whether they may act on the account in the address, as the core's own routes decide it. */
    authorize(
        request: FastifyRequest,
        accountId: string,
        role: "read" | "write" | "admin",
    ): Promise<
        | {
              ok: true;
              account: { id: string; name: string };
              user: { id: string; email: string; locale: Locale };
          }
        | { ok: false; status: 401 | 403 | 404 }
    >;
    /** The signed-in operator, or why not: 404 to anyone else, as the operator's pages are. */
    authorizeOperator(
        request: FastifyRequest,
    ): Promise<
        { ok: true; user: { id: string; email: string } } | { ok: false; status: 401 | 404 }
    >;
    /** The accounts holding a demo project (the public demo's made-up data), sorted. */
    demoAccountIds(): Promise<string[]>;
    /** Removes the events and totals of the account's projects, keeping the projects, keys, goals and funnels. */
    removeCollectedData(accountId: string): Promise<void>;
};

/** What the core gives an entry that replaces the mail transport. */
export type MailTransportInput = {
    /**
     * The core's database, made on first use. In the API it is the small pool the plug-ins share; a
     * command that runs no plug-ins makes a small one of its own.
     */
    pool: pg.Pool;
    log: PluginLog;
    production: boolean;
    appUrl: string;
    /** The core's own SMTP sender, for a transport that wants to fall back on it or wrap it. */
    base: MailSender<string>;
};

export type ApiPluginEntry = {
    name: string;
    create(context: PluginContext): ApiPlugin | Promise<ApiPlugin>;
    /**
     * Replaces the core's SMTP transport for all of the core's mail, from the API and from every
     * command. The email record still wraps it, so every message is logged as it is today. Asked
     * once per process, on its first email, and the transport kept: the API's routes and background
     * jobs share it. If asking fails, the core logs that, sends by SMTP for a minute, and then asks
     * again. At most one entry may provide it: two stop the server from starting.
     */
    mailTransport?(input: MailTransportInput): Promise<MailSender<string>>;
};
