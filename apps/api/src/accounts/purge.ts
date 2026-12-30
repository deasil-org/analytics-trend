import type { Prisma } from "@prisma/client";
import { isEntrypoint } from "../cli.ts";
import { prisma } from "../db.ts";

// Every rollup table keyed by a bare projectId, in one list, so the two ways
// a project's data is deleted (a project, an account) cannot drift apart: the
// account path once missed DailyVisit (visits final review).
async function deleteRollups(tx: Prisma.TransactionClient, projectIds: string[]): Promise<void> {
    const where = { projectId: { in: projectIds } };
    await tx.dailyEventCount.deleteMany({ where });
    await tx.dailyDimension.deleteMany({ where });
    await tx.dailyGoal.deleteMany({ where });
    await tx.dailyVisit.deleteMany({ where });
    await tx.userDay.deleteMany({ where });
}

/**
 * Deletes the rollup rows for a set of projects.
 *
 * DailyEventCount, DailyDimension and UserDay carry a bare `projectId` column rather than a
 * relation — deliberately, because they are written by the hourly rollup in
 * bulk and a foreign key there would cost a check per row on the hottest write
 * path in the system. The consequence is that `onDelete: Cascade` never reaches
 * them: deleting a project takes its events and leaves its totals behind
 * forever, in a table nothing will ever look at again. This is the code that
 * makes deletion mean what the settings screen says it means.
 */
export async function purgeProjectRollups(projectIds: string[]): Promise<void> {
    // `in: []` is a valid Prisma filter that matches nothing, but the guard is
    // explicit because an account with no projects is an ordinary case and
    // "delete where projectId in nothing" is one refactor away from "delete".
    if (projectIds.length === 0) return;

    await prisma.$transaction((tx) => deleteRollups(tx, projectIds));
}

/**
 * Every account, with its id and its members.
 *
 * Discovery for the deletion command below, which needs an account's id and
 * its exact name to confirm against. Nothing else shows them: the admin screen
 * is behind the very flag a new operator does not have yet, so without this
 * the first deletion would mean opening a psql prompt.
 */
/**
 * Removes what an account's projects collected: their events and every total
 * made from them. The projects stay, with their write keys, goals and
 * funnels, so collecting can start again with nothing to reinstall. The
 * demo's made-up data is not the account's and stays.
 */
export async function removeCollectedData(accountId: string): Promise<void> {
    const projects = await prisma.project.findMany({
        where: { accountId, isDemo: false },
        select: { id: true },
    });
    const ids = projects.map((project) => project.id);
    if (ids.length === 0) return;
    await prisma.event.deleteMany({ where: { projectId: { in: ids } } });
    await purgeProjectRollups(ids);
}

export async function listAccounts(): Promise<
    {
        id: string;
        name: string;
        members: { email: string; role: string }[];
        projects: number;
        createdAt: Date;
    }[]
> {
    const accounts = await prisma.account.findMany({
        select: {
            id: true,
            name: true,
            createdAt: true,
            memberships: {
                select: { role: true, user: { select: { email: true } } },
                orderBy: { createdAt: "asc" },
            },
            _count: { select: { projects: true } },
        },
        orderBy: { createdAt: "asc" },
    });

    return accounts.map((account) => ({
        id: account.id,
        name: account.name,
        // A login deleted mid-read comes back null despite its type: Prisma loads
        // each relation in its own query.
        members: account.memberships.flatMap((membership) =>
            membership.user ? [{ email: membership.user.email, role: membership.role }] : [],
        ),
        projects: account._count.projects,
        createdAt: account.createdAt,
    }));
}

export type DeleteAccountResult =
    | { deleted: false; reason: "no-such-account" | "name-mismatch"; accountName?: string }
    // A plug-in could not let the account go yet (plugins/host.ts): nothing was removed.
    | { deleted: false; reason: "not-now"; error: unknown }
    | {
          deleted: true;
          accountName: string;
          members: number;
          projects: number;
          loginsRemoved: number;
      };

/**
 * Deletes an account, its projects and every row of their data.
 *
 * `confirmName` must equal the account's name: the same guard the settings
 * screen puts on deleting one project, for the whole customer.
 *
 * Members keep their logins and their other accounts. With
 * `removeOrphanLogins`, a login left with no account at all goes too. The
 * dashboard never sets it, because whether someone keeps their login is not
 * another member's decision. The operator CLI does, because removing a
 * customer outright is what it is for.
 */
export async function deleteAccount(
    accountId: string,
    confirmName: string,
    options: {
        removeOrphanLogins?: boolean;
        beforeDelete?: (accountId: string) => Promise<void>;
        /** Told of each login removed for having no account left, after the deletion commits. */
        afterLoginDeleted?: (login: { email: string }) => Promise<void>;
    } = {},
): Promise<DeleteAccountResult> {
    const account = await prisma.account.findUnique({
        where: { id: accountId },
        select: {
            name: true,
            projects: { select: { id: true } },
            memberships: { select: { userId: true } },
        },
    });

    if (!account) return { deleted: false, reason: "no-such-account" };
    if (confirmName.trim() !== account.name) {
        return { deleted: false, reason: "name-mismatch", accountName: account.name };
    }
    // Before anything is removed, so a plug-in that must settle something with
    // the account first (and fails to) leaves it whole.
    try {
        await options.beforeDelete?.(accountId);
    } catch (error) {
        return { deleted: false, reason: "not-now", error };
    }

    const projectIds = account.projects.map((project) => project.id);
    const memberIds = account.memberships.map((membership) => membership.userId);

    // One transaction, so the account never survives a failed rollup purge and
    // the rollups never survive a successful account delete. Split across two
    // statements, a failure between them leaves rows keyed by a project id that
    // no longer resolves to anything, and no command can find them again.
    //
    // It is not a total guarantee, and the gap is worth naming: runRollup reads
    // events and writes counts, so a run already in flight when this commits can
    // insert one last day of counts for a project that has just gone. Nothing
    // reads those rows and the next run writes none, because the events they are
    // derived from went with the account.
    const orphans = await prisma.$transaction(
        async (tx) => {
            await deleteRollups(tx, projectIds);
            await tx.account.delete({ where: { id: accountId } });

            if (!options.removeOrphanLogins || memberIds.length === 0) return [];
            // Their addresses are read before the delete, since afterwards there is
            // nothing left to read them from.
            const orphaned = await tx.user.findMany({
                where: { id: { in: memberIds }, memberships: { none: {} } },
                select: { id: true, email: true },
            });
            const ids = orphaned.map((user) => user.id);
            // Checked again as they are deleted: a login let into another account
            // since the read above is no orphan, and must stay.
            await tx.user.deleteMany({ where: { id: { in: ids }, memberships: { none: {} } } });
            // So plug-ins hear only of the logins this actually removed.
            const kept = new Set(
                (await tx.user.findMany({ where: { id: { in: ids } }, select: { id: true } })).map(
                    (user) => user.id,
                ),
            );
            return orphaned.filter((user) => !kept.has(user.id)).map((user) => user.email);
        },
        { timeout: 60_000 },
    );
    const loginsRemoved = orphans.length;
    // Only once the transaction has committed, so a plug-in is never told of a
    // login that a rollback kept. All at once: a plug-in that hangs costs one
    // wait, not one for each login.
    await Promise.all(orphans.map((email) => options.afterLoginDeleted?.({ email })));

    return {
        deleted: true,
        accountName: account.name,
        members: memberIds.length,
        projects: projectIds.length,
        loginsRemoved,
    };
}

// CLI entrypoint: pnpm --filter api delete-account --list
//                 pnpm --filter api delete-account <accountId>
//                 pnpm --filter api delete-account <accountId> "<account name>"
//
// By account id rather than by email, because an email may belong to several
// accounts. A CLI rather than a screen for the operator's version, for the same
// reason promotion is one: it removes a customer outright, and logins with it.
if (isEntrypoint(import.meta.filename)) {
    const [, , accountId, ...nameParts] = process.argv;
    const confirmName = nameParts.join(" ");

    if (!accountId) {
        console.error(
            'Usage: pnpm --filter api delete-account [--list | <accountId> ["<account name>"]]',
        );
        process.exitCode = 1;
    } else if (accountId === "--list") {
        const accounts = await listAccounts();
        if (accounts.length === 0) console.log("No accounts yet.");
        for (const account of accounts) {
            const created = account.createdAt.toISOString().slice(0, 10);
            const members = account.members
                .map((member) => `${member.email} (${member.role})`)
                .join(", ");
            console.log(
                `${account.name}  ${account.id}\n  ${members || "no members"}\n  ${account.projects} project(s), created ${created}\n`,
            );
        }
    } else if (!confirmName) {
        // Naming the account without deleting it. The confirmation argument is
        // only a guard if the operator can find out what to type, and this is the
        // step where they find out — so it reports and stops rather than deleting.
        const account = (await listAccounts()).find((row) => row.id === accountId);
        if (!account) {
            console.error(`No account ${accountId}.`);
        } else {
            console.log(
                `${accountId} is "${account.name}" (${account.projects} project(s), ${account.members.length} member(s)).`,
            );
            console.log(
                `To delete it and everything in it:\n  delete-account ${accountId} "${account.name}"`,
            );
        }
        process.exitCode = 1;
    } else {
        // The plug-ins this build runs hear of it first, as they do from the dashboard.
        const { createPluginContexts } = await import("../plugins/context.ts");
        const { createPluginHost } = await import("../plugins/host.ts");
        const { plugins } = await import("../plugins.ts");
        const { chooseMailTransport } = await import("../mail/transport.ts");
        const { recordingSender } = await import("../mail/record.ts");
        const log = {
            info: console.log,
            error: console.error,
            warn: console.warn,
            // A plug-in's lines, from its context or its mail transport, carry its
            // name, as they do in the API's log.
            child: (bindings: { plugin: string }) => ({
                info: (details: object, message: string) =>
                    console.log({ ...bindings, ...details }, message),
                error: (details: object, message: string) =>
                    console.error({ ...bindings, ...details }, message),
            }),
        };
        const { DEFAULT_APP_URL } = await import("./password-reset.ts");
        const appUrl = (process.env.APP_URL ?? DEFAULT_APP_URL).replace(/\/+$/, "");
        // The transport, if a plug-in replaces it, shares the plug-ins' pool, which the
        // contexts below make; so it is looked up late.
        const sendMail = recordingSender(
            chooseMailTransport({
                entries: plugins,
                log,
                production: process.env.NODE_ENV === "production",
                appUrl,
                pool: () => contexts.pool(),
            }),
            log,
        );
        const contexts: ReturnType<typeof createPluginContexts> = createPluginContexts({
            sendMail,
            appUrl,
            log: log as never,
        });
        const host = createPluginHost(plugins, contexts.contextFor, log);
        await host.ready();
        const result = await deleteAccount(accountId, confirmName, {
            removeOrphanLogins: true,
            beforeDelete: host.accountDeleted,
            afterLoginDeleted: host.loginDeleted,
        });
        await contexts.close();

        if (result.deleted) {
            console.log(
                `Deleted "${result.accountName}": ${result.projects} project(s) and all of their data. ` +
                    `${result.members} member(s); ${result.loginsRemoved} login(s) left with no account were removed.`,
            );
        } else if (result.reason === "not-now") {
            console.error(
                "A plug-in could not let the account go yet; nothing was removed.",
                result.error,
            );
            process.exitCode = 1;
        } else if (result.reason === "no-such-account") {
            console.error(`No account ${accountId}.`);
            process.exitCode = 1;
        } else {
            console.error(
                `That account is named "${result.accountName}". Pass it exactly to confirm the deletion.`,
            );
            process.exitCode = 1;
        }
    }

    await prisma.$disconnect();
}
