import type { MailSender as AnyKindSender } from "@analytics-trend/mailer";
import pg from "pg";
import { DEFAULT_APP_URL } from "../accounts/password-reset.ts";
import type { ApiPluginEntry, PluginLog } from "../plugins/types.ts";
import { recordingSender } from "./record.ts";
import { createMailSender, type MailSender } from "./send.ts";

// Which transport carries the core's mail: the SMTP sender, unless one plug-in
// replaces it. The record (mail/record.ts) wraps whatever this returns.

export const NO_TRANSPORT_MESSAGE =
    "No mail transport is set up, so nothing would reach an inbox. Configure mail first.";

// How long the SMTP sender stands in for a transport that failed to start,
// before the plug-in is asked again. Long enough that a plug-in which keeps
// failing is not asked for every email, short enough that a passing failure
// costs a minute of mail rather than the rest of the process's life.
const RETRY_FAILED_TRANSPORT_MS = 60_000;

// The core's log, and a way to make one that marks every line with a plug-in's
// name, as the plug-ins' own contexts do (plugins/context.ts).
export type MailLog = PluginLog & { child(bindings: { plugin: string }): PluginLog };

export function chooseMailTransport(input: {
    entries: readonly ApiPluginEntry[];
    log: MailLog;
    production: boolean;
    appUrl: string;
    // A function, so a build with no plug-in that replaces the transport opens
    // no connection for it.
    pool: () => pg.Pool;
    env?: NodeJS.ProcessEnv;
}): MailSender {
    const providers = input.entries.filter((entry) => entry.mailTransport);
    if (providers.length > 1) {
        throw new Error(
            `Two plug-ins replace the mail transport: ${providers.map((entry) => entry.name).join(", ")}.`,
        );
    }
    const base = createMailSender(input.env);
    // The SMTP sender sends whatever kind it is given; the app's own kinds only
    // narrow what the core's routes ask of it.
    const anyKind = base as AnyKindSender<string>;
    const provider = providers[0];
    if (!provider) return base;
    const tagged = input.log.child({ plugin: provider.name });
    const pluginLog: PluginLog = {
        info: (details, message) => tagged.info(details, message),
        error: (details, message) => tagged.error(details, message),
    };

    // Asked on first use, and a working answer kept: a transport may open
    // connections, and asking at startup would make a plug-in's slow setup hold
    // up the server. Concurrent sends share the one question in flight.
    //
    // A failure is kept only for a while. It is often passing (the database not
    // yet ready during a deploy), and kept for good it would send every email by
    // SMTP, or only to the log, until the next restart.
    let chosen: Promise<AnyKindSender<string>> | undefined;
    let failedAt: number | undefined;
    const transport = () => {
        if (failedAt !== undefined && Date.now() - failedAt >= RETRY_FAILED_TRANSPORT_MS) {
            chosen = undefined;
            failedAt = undefined;
        }
        return (chosen ??= Promise.resolve()
            // Inside a promise, so an entry that throws before it returns one is
            // caught as well.
            .then(() =>
                provider.mailTransport!({
                    get pool() {
                        return input.pool();
                    },
                    log: pluginLog,
                    production: input.production,
                    appUrl: input.appUrl,
                    base: anyKind,
                }),
            )
            .catch((error: unknown) => {
                // A transport that cannot start must not stop the core's mail: the
                // SMTP sender is what a build with no plug-in would have used.
                failedAt = Date.now();
                input.log.error(
                    { plugin: provider.name, err: error },
                    "mail transport failed to start, using SMTP for a minute",
                );
                return anyKind;
            }));
    };

    const sender: MailSender = async (mail) => (await transport())(mail);
    sender.ready = async () => (await (await transport()).ready?.()) ?? true;
    return sender;
}

// A command's log is the terminal. A plug-in's lines carry its name there too,
// in the details, as they would in the API's log.
function consoleLogWith(bindings: object): MailLog {
    return {
        info: (details, message) => console.log(message, { ...bindings, ...details }),
        error: (details, message) => console.error(message, { ...bindings, ...details }),
        child: (more) => consoleLogWith({ ...bindings, ...more }),
    };
}
const consoleLog = consoleLogWith({});

// For a command that sends: whether to stop because nothing real is behind the
// sender, which would only write the message to a log. Says why and fails the
// command, so the caller has only to return.
export async function refuseWithoutTransport(sendMail: MailSender): Promise<boolean> {
    if ((await sendMail.ready?.()) ?? true) return false;
    console.error(NO_TRANSPORT_MESSAGE);
    process.exitCode = 1;
    return true;
}

// What a command that sends mail needs: the recorded sender and a way to let go
// of what it opened. The pool for a plug-in's transport is made only if one asks.
export function commandMail(input: {
    // The build's plug-ins, passed in by the command's entry point: a file that
    // imports a command for its helpers must not load them.
    entries: readonly ApiPluginEntry[];
    env?: NodeJS.ProcessEnv;
    // A pool the command already has, shared instead of opening a second.
    pool?: () => pg.Pool;
}): { sendMail: MailSender; close(): Promise<void> } {
    const env = input.env ?? process.env;
    let own: pg.Pool | null = null;
    const pool =
        input.pool ?? (() => (own ??= new pg.Pool({ connectionString: env.DATABASE_URL, max: 2 })));
    const transport = chooseMailTransport({
        entries: input.entries,
        log: consoleLog,
        production: env.NODE_ENV === "production",
        appUrl: (env.APP_URL ?? DEFAULT_APP_URL).replace(/\/+$/, ""),
        pool,
        env,
    });
    return {
        sendMail: recordingSender(transport, consoleLog),
        async close() {
            await own?.end();
            own = null;
        },
    };
}
