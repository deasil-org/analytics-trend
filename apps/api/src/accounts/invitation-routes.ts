import { listOf, localeOr, requestLocale, t, translateError } from "../i18n/locale.ts";
import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import { prisma } from "../db.ts";
import type { MailSender } from "../mail/send.ts";
import { authorizeAccount, isRole, type Role } from "./access.ts";
import { MIN_PASSWORD_LENGTH } from "./auth.ts";
import { externalFor, verifiedDomains } from "./domains.ts";
import {
    acceptInvitation,
    createInvitation,
    invitationLink,
    readInvitation,
    renewInvitation,
    revokeInvitation,
    signUpWithInvitation,
} from "./invitations.ts";
import { parseProjects } from "./members.ts";
import { sendConfirmation } from "./email-confirmation.ts";
import { emailInvitation } from "./invitation-mail.ts";
import { DEFAULT_APP_URL } from "./password-reset.ts";
import { EMAIL_PATTERN, requireSession } from "./routes.ts";
import { startPending } from "../two-factor/pending.ts";

// A closed invitation is answered with 410 Gone: the link existed and cannot
// be used any more, which is not the same as a link that never existed (404).

// An invitation is an email sent on this login's behalf, so the login proves
// it reads mail at its own address first. With signup open, that is what keeps
// a throwaway login from using us to mail strangers.

async function unconfirmed(userId: string): Promise<boolean> {
    const user = await prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { emailConfirmedAt: true },
    });
    return user.emailConfirmedAt === null;
}

export async function invitationRoutes(
    app: FastifyInstance,
    options: { appUrl?: string; sendMail: MailSender },
) {
    const appUrl = options.appUrl ?? process.env.APP_URL ?? DEFAULT_APP_URL;

    // Awaited, unlike a password reset, because the admin's screen says whether
    // the link was emailed and has to be right about it. The link is shown
    // either way, so a failure here costs a copy and paste, never the
    // invitation.
    async function deliver(
        log: FastifyBaseLogger,
        accountId: string,
        invitationId: string,
        message: {
            accountName: string;
            email: string;
            role: Role;
            link: string;
            invitedByEmail: string;
        },
    ): Promise<boolean> {
        const delivery = await emailInvitation({
            sendMail: options.sendMail,
            log,
            accountId,
            invitationId,
            message,
        });
        return delivery.outcome === "sent";
    }

    app.get<{ Params: { token: string } }>("/api/invitations/:token", async (request, reply) => {
        const invitation = await readInvitation(request.params.token);
        if (!invitation)
            return reply.code(404).send({ error: t(requestLocale(request), "noSuchInvitation") });
        return invitation;
    });

    app.post<{ Params: { token: string } }>(
        "/api/invitations/:token/signup",
        async (request, reply) => {
            const body = (request.body ?? {}) as Record<string, unknown>;
            const password = typeof body.password === "string" ? body.password : "";

            const result = await signUpWithInvitation(
                request.params.token,
                password,
                new Date(),
                localeOr(body.locale),
            );
            if (!result.ok) {
                if (result.reason === "weak") {
                    return reply.code(400).send({
                        error: t(requestLocale(request), "passwordTooShort", {
                            min: MIN_PASSWORD_LENGTH,
                        }),
                    });
                }
                if (result.reason === "has-login") {
                    return reply
                        .code(409)
                        .send({ error: t(requestLocale(request), "addressHasLogin") });
                }
                if (result.reason === "project-gone") {
                    return reply
                        .code(409)
                        .send({ error: t(requestLocale(request), "invitationProjectGone") });
                }
                return reply
                    .code(410)
                    .send({ error: t(requestLocale(request), "invitationClosed") });
            }

            // Setup first, as at sign-up, then the account joined.
            startPending(request, result.userId, result.accountId);

            // As at signup: not awaited, and caught, since nothing else awaits it.
            const login = await prisma.user.findUniqueOrThrow({
                where: { id: result.userId },
                select: { email: true },
            });
            sendConfirmation({
                userId: result.userId,
                email: login.email,
                sendMail: options.sendMail,
                log: request.log,
                appUrl,
            }).catch((error: unknown) =>
                request.log.error({ err: error }, "confirmation link not sent"),
            );

            return reply.code(201).send({ accountId: result.accountId });
        },
    );

    app.register(async (guarded) => {
        requireSession(guarded);

        guarded.post<{ Params: { token: string } }>(
            "/api/invitations/:token/accept",
            async (request, reply) => {
                const result = await acceptInvitation(
                    request.params.token,
                    request.session.get("userId") as string,
                );
                if (!result.ok && result.reason === "wrong-email") {
                    return reply.code(403).send({
                        error: t(requestLocale(request), "invitationIsFor", {
                            email: result.email,
                        }),
                        email: result.email,
                    });
                }
                if (!result.ok && result.reason === "project-gone") {
                    return reply
                        .code(409)
                        .send({ error: t(requestLocale(request), "invitationProjectGone") });
                }
                if (!result.ok)
                    return reply
                        .code(410)
                        .send({ error: t(requestLocale(request), "invitationClosed") });

                request.session.set("accountId", result.accountId);
                return { accountId: result.accountId };
            },
        );

        guarded.post<{ Params: { id: string } }>(
            "/api/accounts/:id/invitations",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeAccount(userId, request.params.id, "admin");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                if (await unconfirmed(userId))
                    return reply
                        .code(403)
                        .send({ error: t(requestLocale(request), "confirmBeforeInviting") });

                const body = (request.body ?? {}) as Record<string, unknown>;
                const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
                if (!EMAIL_PATTERN.test(email)) {
                    return reply.code(400).send({ error: t(requestLocale(request), "notAnEmail") });
                }
                if (!isRole(body.role)) {
                    return reply.code(400).send({ error: t(requestLocale(request), "roleChoice") });
                }
                // An Admin sees every project and is given none; anyone else is
                // given at least one.
                const projects = parseProjects(body.projects);
                if (body.role === "admin" && projects !== null) {
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "adminsSeeAll") });
                }
                if (body.role !== "admin" && projects === null) {
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "projectsChoice") });
                }

                // An address outside every verified domain is invited only on purpose:
                // the screen shows this as a warning with "Invite anyway".
                const domains = await verifiedDomains(access.account.id);
                if (externalFor(email, domains) === true && body.confirmExternal !== true) {
                    return reply.code(409).send({
                        error: t(requestLocale(request), "markedExternal", {
                            email,
                            domains: listOf(requestLocale(request), domains),
                        }),
                        external: true,
                        domains,
                    });
                }

                const inviter = await prisma.user.findUniqueOrThrow({
                    where: { id: userId },
                    select: { id: true, email: true },
                });
                const result = await createInvitation({
                    accountId: access.account.id,
                    email,
                    role: body.role,
                    projects: projects ?? [],
                    invitedBy: inviter,
                    allowance: await request.server.plugins.memberAllowance(access.account.id),
                });
                if (!result.ok && result.reason === "member") {
                    return reply
                        .code(409)
                        .send({ error: t(requestLocale(request), "alreadyMember", { email }) });
                }
                if (!result.ok && result.reason !== "seats") {
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "projectsChoice") });
                }
                if (!result.ok) {
                    return reply.code(409).send({
                        error: t(requestLocale(request), "teamFull", {
                            limit: result.limit,
                        }),
                    });
                }

                const link = invitationLink(appUrl, result.token);
                const emailed = await deliver(
                    request.log,
                    access.account.id,
                    result.invitation.id,
                    {
                        accountName: access.account.name,
                        email,
                        role: body.role,
                        link,
                        invitedByEmail: inviter.email,
                    },
                );
                return reply.code(201).send({ invitation: result.invitation, link, emailed });
            },
        );

        guarded.post<{ Params: { id: string; invitationId: string } }>(
            "/api/accounts/:id/invitations/:invitationId/renew",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeAccount(userId, request.params.id, "admin");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                if (await unconfirmed(userId))
                    return reply
                        .code(403)
                        .send({ error: t(requestLocale(request), "confirmBeforeInviting") });

                const renewed = await renewInvitation(
                    access.account.id,
                    request.params.invitationId,
                    new Date(),
                    await request.server.plugins.memberAllowance(access.account.id),
                );
                if (!renewed.ok && renewed.reason === "missing")
                    return reply
                        .code(404)
                        .send({ error: t(requestLocale(request), "noSuchInvitation") });
                if (!renewed.ok)
                    return reply.code(409).send({
                        error: t(requestLocale(request), "teamFull", {
                            limit: renewed.limit,
                        }),
                    });

                const link = invitationLink(appUrl, renewed.token);
                const emailed = await deliver(
                    request.log,
                    access.account.id,
                    renewed.invitation.id,
                    {
                        accountName: access.account.name,
                        email: renewed.invitation.email,
                        role: renewed.invitation.role,
                        link,
                        invitedByEmail: renewed.invitation.invitedByEmail,
                    },
                );
                return { invitation: renewed.invitation, link, emailed };
            },
        );

        guarded.delete<{ Params: { id: string; invitationId: string } }>(
            "/api/accounts/:id/invitations/:invitationId",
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

                if (!(await revokeInvitation(access.account.id, request.params.invitationId))) {
                    return reply
                        .code(404)
                        .send({ error: t(requestLocale(request), "noSuchInvitation") });
                }
                return reply.code(204).send();
            },
        );
    });
}
