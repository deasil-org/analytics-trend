import type { FastifyBaseLogger } from "fastify";
import pg from "pg";
import { accountAdmins } from "../accounts/members.ts";
import { removeCollectedData } from "../accounts/purge.ts";
import { prisma } from "../db.ts";
import { PluginLayout } from "../mail/emails/plugin-layout.tsx";
import type { MailSender } from "../mail/send.ts";
import type { PluginContext } from "./types.ts";

// The one object a plug-in gets from the core. A plug-in reaches the
// database, mail and accounts through it, never by importing the core's
// files, so the core can change behind it.

export function createPluginContexts(input: {
    sendMail: MailSender;
    appUrl: string;
    log: FastifyBaseLogger;
}): {
    contextFor(name: string): PluginContext;
    close(): Promise<void>;
} {
    // Made on first use: a build with no plug-ins opens no extra connections.
    let pool: pg.Pool | null = null;
    const poolOf = () =>
        (pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 }));

    return {
        contextFor(name) {
            const log = input.log.child({ plugin: name });
            return {
                name,
                get pool() {
                    return poolOf();
                },
                appUrl: input.appUrl,
                production: process.env.NODE_ENV === "production",
                log: {
                    info: (details, message) => log.info(details, message),
                    error: (details, message) => log.error(details, message),
                },
                sendMail: (mail) =>
                    input.sendMail({ ...mail, kind: `plugin:${name}:${mail.kind}` }),
                mailLayout: PluginLayout,
                accountAdmins,
                async accountName(accountId) {
                    return (
                        (
                            await prisma.account.findUnique({
                                where: { id: accountId },
                                select: { name: true },
                            })
                        )?.name ?? null
                    );
                },
                removeCollectedData,
            };
        },
        async close() {
            await pool?.end();
            pool = null;
        },
    };
}
