import type { FastifyInstance } from "fastify";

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

/** What the core gives a plug-in. Filled out in context.ts. */
export type PluginContext = {
    name: string;
};

export type ApiPluginEntry = {
    name: string;
    create(context: PluginContext): ApiPlugin | Promise<ApiPlugin>;
};
