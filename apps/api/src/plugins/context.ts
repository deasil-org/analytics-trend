import type { FastifyBaseLogger } from "fastify";
import pg from "pg";
import { authorizeAccount } from "../accounts/access.ts";
import { accountAdmins } from "../accounts/members.ts";
import { signedIn } from "../accounts/routes.ts";
import { removeCollectedData } from "../accounts/purge.ts";
import { prisma } from "../db.ts";
import { PluginLayout, PluginParts } from "../mail/emails/plugin-layout.tsx";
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
    /** The pool the plug-ins share, so the mail transport can use the same one. */
    pool(): pg.Pool;
    close(): Promise<void>;
} {
    // Made on first use: a build with no plug-ins opens no extra connections.
    let pool: pg.Pool | null = null;
    const poolOf = () =>
        (pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 }));

    return {
        pool: poolOf,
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
                mailParts: PluginParts,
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
                async demoAccountIds() {
                    const projects = await prisma.project.findMany({
                        where: { isDemo: true },
                        select: { accountId: true },
                        distinct: ["accountId"],
                        orderBy: { accountId: "asc" },
                    });
                    return projects.map((project) => project.accountId);
                },
                async authorize(request, accountId, role) {
                    const user = await signedIn(request);
                    if (!user) return { ok: false, status: 401 };
                    const access = await authorizeAccount(user.id, accountId, role);
                    if (!access.ok) return { ok: false, status: access.status === 403 ? 403 : 404 };
                    return {
                        ok: true,
                        account: { id: access.account.id, name: access.account.name },
                        user,
                    };
                },
                async authorizeOperator(request) {
                    const user = await signedIn(request);
                    if (!user) return { ok: false, status: 401 };
                    const operator = await prisma.user.findUnique({
                        where: { id: user.id },
                        select: { isOperator: true },
                    });
                    return operator?.isOperator
                        ? { ok: true, user: { id: user.id, email: user.email } }
                        : { ok: false, status: 404 };
                },
            };
        },
        async close() {
            await pool?.end();
            pool = null;
        },
    };
}
