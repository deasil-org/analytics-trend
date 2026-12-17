import { localeOr, requestLocale, t, translateError } from "../i18n/locale.ts";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../db.ts";
import { accountDeletedMail, twoFactorAdminResetMail } from "../mail/messages.ts";
import { sendQuietly, type MailSender } from "../mail/send.ts";
import { cancelSelfReset } from "../two-factor/reset.ts";
import { removeFactor } from "../two-factor/store.ts";
import { authorizeAccount, authorizeProject, isRole } from "./access.ts";
import { externalFor, verifiedDomains } from "./domains.ts";
import { openInvitations } from "./invitations.ts";
import {
    accountAdmins,
    changeRole,
    listMembers,
    parseProjects,
    removeMember,
    setProjects,
    setTokensAllowed,
} from "./members.ts";
import { deleteAccount } from "./purge.ts";
import { redeemInviteCode } from "./invites.ts";
import { requireSession } from "./routes.ts";
import { signupMode } from "./signup-mode.ts";
import { canonicalTimeZone, timeZoneOr } from "./time-zone.ts";

export const MAX_ACCOUNT_NAME_LENGTH = 80;

function asTrimmedString(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}

// Accounts and the people in them: which account the dashboard shows, making
// another, renaming and deleting one, and its members.
export async function membershipRoutes(app: FastifyInstance, options: { sendMail: MailSender }) {
    app.register(async (guarded) => {
        requireSession(guarded);

        // An Admin resets a member's second factor, or cancels a reset that waits.
        // Never their own: that is on Account → General.
        async function memberForReset(
            request: FastifyRequest<{ Params: { id: string; userId: string } }>,
            reply: FastifyReply,
        ) {
            const callerId = request.session.get("userId") as string;
            const access = await authorizeAccount(callerId, request.params.id, "admin");
            if (!access.ok) {
                reply
                    .code(access.status)
                    .send({ error: translateError(requestLocale(request), access) });
                return null;
            }
            if (request.params.userId === callerId) {
                reply.code(400).send({ error: t(requestLocale(request), "resetOwnOnGeneral") });
                return null;
            }
            const membership = await prisma.membership.findUnique({
                where: {
                    userId_accountId: {
                        userId: request.params.userId,
                        accountId: access.account.id,
                    },
                },
                select: { user: { select: { email: true, locale: true } } },
            });
            if (!membership?.user) {
                reply.code(404).send({ error: t(requestLocale(request), "noSuchMember") });
                return null;
            }
            // The second factor is the login's, not this account's: removing it,
            // or cancelling a reset the member asked for, reaches every account
            // they belong to. So the caller must be an Admin of each of those too.
            const beyond = await prisma.membership.count({
                where: {
                    userId: request.params.userId,
                    accountId: { not: access.account.id },
                    account: { memberships: { none: { userId: callerId, role: "admin" } } },
                },
            });
            if (beyond > 0) {
                reply.code(409).send({ error: t(requestLocale(request), "memberOfOtherAccounts") });
                return null;
            }
            return {
                callerId,
                account: access.account,
                email: membership.user.email,
                locale: localeOr(membership.user.locale),
            };
        }

        guarded.post<{ Params: { id: string; userId: string } }>(
            "/api/accounts/:id/members/:userId/two-factor-reset",
            async (request, reply) => {
                const member = await memberForReset(request, reply);
                if (!member) return reply;
                await removeFactor(request.params.userId, {
                    kind: "admin",
                    byUserId: member.callerId,
                });
                await sendQuietly(
                    options.sendMail,
                    twoFactorAdminResetMail({
                        locale: member.locale,
                        to: member.email,
                        accountName: member.account.name,
                    }),
                    request.log,
                );
                return reply.code(204).send();
            },
        );

        guarded.delete<{ Params: { id: string; userId: string } }>(
            "/api/accounts/:id/members/:userId/two-factor-reset",
            async (request, reply) => {
                const member = await memberForReset(request, reply);
                if (!member) return reply;
                // Nothing waiting is nothing to cancel: the same answer either way.
                await cancelSelfReset(request.params.userId, {
                    sendMail: options.sendMail,
                    log: request.log,
                });
                return reply.code(204).send();
            },
        );

        // Switches the current account, named directly or by one of its projects.
        // The project form is what makes a shared link work. Either
        // way a non-member gets a 404, the answer an id that does not exist gets.
        guarded.post("/api/session/account", async (request, reply) => {
            const userId = request.session.get("userId") as string;
            const body = (request.body ?? {}) as { accountId?: unknown; projectId?: unknown };

            let accountId: string | null = null;
            if (typeof body.accountId === "string") {
                accountId = body.accountId;
            } else if (typeof body.projectId === "string") {
                // Only a project the caller may open: one off their list is
                // answered as one that does not exist.
                const project = await authorizeProject(userId, body.projectId, "read");
                accountId = project.ok ? project.project.accountId : null;
            }

            const membership = accountId
                ? await prisma.membership.findUnique({
                      where: { userId_accountId: { userId, accountId } },
                      select: { accountId: true },
                  })
                : null;
            if (!membership)
                return reply.code(404).send({ error: t(requestLocale(request), "noSuchAccount") });

            request.session.set("accountId", membership.accountId);
            return reply.code(204).send();
        });

        // Another account for someone who already has a login. While signup is by
        // invite code, a code is the price of a new account; with signup
        // open it is free, as signing up is. Joining one by invitation is always
        // free.
        guarded.post("/api/accounts", async (request, reply) => {
            const userId = request.session.get("userId") as string;
            const body = (request.body ?? {}) as Record<string, unknown>;
            const name = asTrimmedString(body.name);
            const needsCode = signupMode() === "invite";
            const inviteCode = asTrimmedString(body.inviteCode).toUpperCase();

            if (!name || name.length > MAX_ACCOUNT_NAME_LENGTH) {
                return reply.code(400).send({
                    error: t(requestLocale(request), "nameRequired", {
                        max: MAX_ACCOUNT_NAME_LENGTH,
                    }),
                });
            }
            if (needsCode && !inviteCode) {
                return reply
                    .code(400)
                    .send({ error: t(requestLocale(request), "inviteCodeRequired") });
            }

            const account = await prisma.account.create({
                data: {
                    name,
                    timeZone: timeZoneOr(body.timeZone),
                    memberships: { create: { userId, role: "admin" } },
                },
            });

            // Redeemed after the account exists, as signup does, so a failure above
            // leaves the code spendable.
            if (needsCode && !(await redeemInviteCode(inviteCode, userId))) {
                await prisma.account.delete({ where: { id: account.id } });
                return reply.code(403).send({ error: t(requestLocale(request), "inviteInvalid") });
            }
            await request.server.plugins.accountCreated({
                id: account.id,
                name: account.name,
                createdAt: account.createdAt,
            });

            request.session.set("accountId", account.id);
            return reply.code(201).send({
                id: account.id,
                name: account.name,
                role: "admin",
                timeZone: account.timeZone,
            });
        });

        function lastAdmin(request: FastifyRequest, accountName: string): string {
            return t(requestLocale(request), "lastAdmin", { account: accountName });
        }

        guarded.patch<{ Params: { id: string } }>("/api/accounts/:id", async (request, reply) => {
            const access = await authorizeAccount(
                request.session.get("userId") as string,
                request.params.id,
                "admin",
            );
            if (!access.ok)
                return reply
                    .code(access.status)
                    .send({ error: translateError(requestLocale(request), access) });

            const body = (request.body ?? {}) as Record<string, unknown>;
            const data: { name?: string; timeZone?: string } = {};
            const nameRule = t(requestLocale(request), "nameRequired", {
                max: MAX_ACCOUNT_NAME_LENGTH,
            });

            // Either may come alone: the General tab saves them from separate forms,
            // and saving one must not reset the other.
            if (body.name !== undefined) {
                const name = asTrimmedString(body.name);
                if (!name || name.length > MAX_ACCOUNT_NAME_LENGTH)
                    return reply.code(400).send({ error: nameRule });
                data.name = name;
            }
            if (body.timeZone !== undefined) {
                const timeZone = canonicalTimeZone(body.timeZone);
                if (!timeZone)
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "chooseTimeZone") });
                data.timeZone = timeZone;
            }
            if (!data.name && !data.timeZone) return reply.code(400).send({ error: nameRule });

            return prisma.account.update({
                where: { id: access.account.id },
                data,
                select: { id: true, name: true, timeZone: true },
            });
        });

        guarded.delete<{ Params: { id: string } }>("/api/accounts/:id", async (request, reply) => {
            const access = await authorizeAccount(
                request.session.get("userId") as string,
                request.params.id,
                "admin",
            );
            if (!access.ok)
                return reply
                    .code(access.status)
                    .send({ error: translateError(requestLocale(request), access) });

            const confirmName = asTrimmedString(
                (request.body as Record<string, unknown> | undefined)?.confirmName,
            );
            // Who hears of it, read while the account is still there to read
            // them from; told only once it is gone.
            const userId = request.session.get("userId") as string;
            const [admins, deleter] = await Promise.all([
                accountAdmins(access.account.id),
                prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
            ]);
            // Members keep their logins: whether someone keeps theirs is not another
            // member's decision.
            const result = await deleteAccount(access.account.id, confirmName, {
                beforeDelete: (accountId) => request.server.plugins.accountDeleted(accountId),
            });
            if (!result.deleted && result.reason === "not-now") {
                request.log.error(
                    { err: result.error, accountId: access.account.id },
                    "a plug-in held back deleting an account",
                );
                return reply
                    .code(503)
                    .send({ error: t(requestLocale(request), "accountNotDeletedNow") });
            }
            if (!result.deleted) {
                return reply.code(400).send({
                    error: t(requestLocale(request), "typeAccountToDelete", {
                        account: access.account.name,
                    }),
                });
            }
            const deletedAt = new Date();
            await Promise.all(
                admins.map((admin) =>
                    sendQuietly(
                        options.sendMail,
                        accountDeletedMail({
                            locale: admin.locale,
                            to: admin.email,
                            accountName: result.accountName,
                            deletedBy: admin.userId === userId ? null : (deleter?.email ?? null),
                            deletedAt,
                        }),
                        request.log,
                    ),
                ),
            );
            return reply.code(204).send();
        });

        guarded.get<{ Params: { id: string } }>(
            "/api/accounts/:id/members",
            async (request, reply) => {
                // Admins only: a Read or Write member may be a client, who must
                // not see who else the account works with.
                const access = await authorizeAccount(
                    request.session.get("userId") as string,
                    request.params.id,
                    "admin",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                // Computed on every read and never stored, so adding or removing a
                // domain relabels everyone at once.
                const [domains, members, invitations] = await Promise.all([
                    verifiedDomains(access.account.id),
                    listMembers(access.account.id),
                    openInvitations(access.account.id),
                ]);
                return {
                    domains,
                    members: members.map((member) => ({
                        ...member,
                        external: externalFor(member.email, domains),
                    })),
                    invitations: invitations.map((invitation) => ({
                        ...invitation,
                        external: externalFor(invitation.email, domains),
                    })),
                };
            },
        );

        guarded.patch<{ Params: { id: string; userId: string } }>(
            "/api/accounts/:id/members/:userId",
            async (request, reply) => {
                const access = await authorizeAccount(
                    request.session.get("userId") as string,
                    request.params.id,
                    "admin",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                // A role, the access-token switch, the projects, or any of them.
                const body = (request.body ?? {}) as Record<string, unknown>;
                const { role, tokensAllowed } = body;
                const projects =
                    body.projects === undefined ? undefined : parseProjects(body.projects);
                if (role === undefined && tokensAllowed === undefined && projects === undefined) {
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "sendRoleOrTokens") });
                }
                if (role !== undefined && !isRole(role))
                    return reply.code(400).send({ error: t(requestLocale(request), "roleChoice") });
                if (projects === null) {
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "projectsChoice") });
                }
                if (role === "admin" && projects !== undefined) {
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "adminsSeeAll") });
                }
                if (tokensAllowed !== undefined && typeof tokensAllowed !== "boolean") {
                    return reply.code(400).send({
                        error: t(requestLocale(request), "mustBeBoolean", {
                            field: "tokensAllowed",
                        }),
                    });
                }

                // The switch first, so a demotion in the same request sees it: an Admin
                // made Write with the switch turned on keeps their tokens.
                const changes = [
                    ...(tokensAllowed !== undefined
                        ? [
                              () =>
                                  setTokensAllowed(
                                      access.account.id,
                                      request.params.userId,
                                      tokensAllowed,
                                  ),
                          ]
                        : []),
                    ...(role !== undefined
                        ? [() => changeRole(access.account.id, request.params.userId, role)]
                        : []),
                    // After the role, so a demotion can narrow the list it gives.
                    ...(projects !== undefined
                        ? [() => setProjects(access.account.id, request.params.userId, projects)]
                        : []),
                ];
                for (const change of changes) {
                    const result = await change();
                    if (!result.ok && result.reason === "not-member") {
                        return reply
                            .code(404)
                            .send({ error: t(requestLocale(request), "noSuchMember") });
                    }
                    if (!result.ok && result.reason === "admin") {
                        return reply
                            .code(400)
                            .send({ error: t(requestLocale(request), "adminsSeeAll") });
                    }
                    if (!result.ok && result.reason === "unknown-project") {
                        return reply
                            .code(400)
                            .send({ error: t(requestLocale(request), "projectsChoice") });
                    }
                    if (!result.ok)
                        return reply
                            .code(409)
                            .send({ error: lastAdmin(request, access.account.name) });
                }
                return {
                    userId: request.params.userId,
                    ...(role !== undefined ? { role } : {}),
                    ...(tokensAllowed !== undefined ? { tokensAllowed } : {}),
                    ...(projects !== undefined ? { projects } : {}),
                };
            },
        );

        // An admin removing someone, or a member leaving: the one route whose
        // rule is "admin-or-self".
        guarded.delete<{ Params: { id: string; userId: string } }>(
            "/api/accounts/:id/members/:userId",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const self = request.params.userId === userId;
                const access = await authorizeAccount(
                    userId,
                    request.params.id,
                    self ? "read" : "admin",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const result = await removeMember(access.account.id, request.params.userId);
                if (!result.ok && result.reason === "not-member") {
                    return reply
                        .code(404)
                        .send({ error: t(requestLocale(request), "noSuchMember") });
                }
                if (!result.ok)
                    return reply.code(409).send({ error: lastAdmin(request, access.account.name) });
                return reply.code(204).send();
            },
        );
    });
}
