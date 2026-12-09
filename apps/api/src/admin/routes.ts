import { requestLocale, t, translateError } from "../i18n/locale.ts";
import type { FastifyReply, FastifyRequest } from "fastify";
import { isHosted } from "../edition.ts";
import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import { DEFAULT_APP_URL } from "../accounts/password-reset.ts";
import { requireSession } from "../accounts/routes.ts";
import { createInviteCodes, listInviteCodes } from "../accounts/invites.ts";
import { prisma } from "../db.ts";
import { domainDecisionMail } from "../mail/messages.ts";
import { sendQuietly, type MailSender } from "../mail/send.ts";
import { monthStart, usageByAccount } from "../plans/usage.ts";
import {
    approveDomain,
    listProtected,
    pendingRequests,
    protectDomain,
    rejectDomain,
    requesterOf,
    unprotectDomain,
} from "./domain-review.ts";
import { allOpenInvitations, resendInvitation } from "./invitations.ts";
import { listLogins, loginDetail } from "./logins.ts";
import { setPlan } from "./plans.ts";
import { deleteLogin } from "../accounts/delete-login.ts";
import { openBilling } from "../billing/open.ts";
import type { BillingProvider } from "../billing/provider.ts";
import { sendConfirmationByHand, sendResetByHand } from "./send-by-hand.ts";
import { operatorReset } from "../two-factor/reset.ts";

// Enough to invite a cohort, small enough that a typo cannot fill the table.
const MAX_INVITE_BATCH = 100;

// Answers 404 rather than 403 for a signed-in customer. A 403 confirms there
// is an operator surface here worth attacking; a 404 makes a customer see
// exactly what a stranger sees. Registered as a nested plugin so it applies
// only to the routes declared inside it.
function requireOperator(app: FastifyInstance) {
    requireSession(app);

    app.addHook("preHandler", async (request, reply) => {
        const user = await prisma.user.findUnique({
            where: { id: request.session.get("userId") as string },
            select: { isOperator: true },
        });

        if (!user?.isOperator) return reply.code(404).send({ error: "Not found" });
    });
}

// A route the self-hosted edition does not have answers as an unknown one does.
function notHere(request: FastifyRequest, reply: FastifyReply) {
    return reply.code(404).send({ error: t(requestLocale(request), "notFound") });
}

export async function adminRoutes(
    app: FastifyInstance,
    options: {
        sendMail: MailSender;
        appUrl?: string;
        billingProvider: BillingProvider | null;
        billingOpenedAt: () => Promise<Date | null>;
    },
) {
    const appUrl = (options.appUrl ?? process.env.APP_URL ?? DEFAULT_APP_URL).replace(/\/+$/, "");

    // The admin who asked for approval hears the decision, rather than finding
    // it only if they go back and look.
    async function tellRequester(
        log: FastifyBaseLogger,
        accountId: string,
        domain: string,
        decision: { approved: true } | { approved: false; reason: string },
    ): Promise<void> {
        const requester = await requesterOf(accountId, domain);
        if (!requester) return;
        await sendQuietly(
            options.sendMail,
            domainDecisionMail({
                locale: requester.locale,
                to: requester.email,
                accountName: requester.accountName,
                domain,
                decision,
                domainsUrl: `${appUrl}/account/domains`,
            }),
            log,
        );
    }

    app.register(async (guarded) => {
        requireOperator(guarded);

        guarded.get("/api/admin/accounts", async () => {
            const accounts = await prisma.account.findMany({
                select: {
                    id: true,
                    name: true,
                    createdAt: true,
                    plan: true,
                    billingStatus: true,
                    trialEndsAt: true,
                    planChanges: {
                        select: { from: true, to: true, by: true, createdAt: true },
                        orderBy: { createdAt: "desc" },
                        take: 5,
                    },
                    memberships: {
                        select: { role: true, user: { select: { email: true } } },
                        orderBy: { createdAt: "asc" },
                    },
                    // Deliberately no writeKey. Operators need volumes to spot abuse,
                    // not credentials, and a write key here would be a credential
                    // sitting somewhere it is not needed.
                    projects: {
                        select: { id: true, name: true, kind: true, createdAt: true, isDemo: true },
                    },
                },
                orderBy: { createdAt: "asc" },
            });

            // Two grouped queries rather than a pair per project: this screen exists
            // to make runaway volume visible, and it should not itself get slower
            // the more projects there are to look at.
            const [totals, names, usage] = await Promise.all([
                prisma.dailyEventCount.groupBy({ by: ["projectId"], _sum: { count: true } }),
                prisma.dailyEventCount.groupBy({ by: ["projectId", "name"] }),
                // Each account's events this month.
                usageByAccount(monthStart(new Date())),
            ]);

            const totalByProject = new Map(
                totals.map((row) => [row.projectId, row._sum.count ?? 0]),
            );
            const namesByProject = new Map<string, number>();
            for (const row of names) {
                namesByProject.set(row.projectId, (namesByProject.get(row.projectId) ?? 0) + 1);
            }

            // Each plug-in's column, asked once for the whole list.
            const pluginViews = await app.plugins.adminAccountViews(
                accounts.map((account) => account.id),
            );

            return {
                accounts: accounts.map(({ memberships, ...account }) => ({
                    ...account,
                    plugins: pluginViews[account.id] ?? {},
                    // A login deleted mid-read comes back null despite its type:
                    // Prisma loads each relation in its own query.
                    members: memberships.flatMap((membership) =>
                        membership.user
                            ? [{ email: membership.user.email, role: membership.role }]
                            : [],
                    ),
                    usage: usage.get(account.id) ?? 0,
                    projects: account.projects.map((project) => ({
                        ...project,
                        eventCount: totalByProject.get(project.id) ?? 0,
                        distinctNames: namesByProject.get(project.id) ?? 0,
                    })),
                })),
            };
        });

        guarded.get<{ Querystring: { search?: string; waiting?: string; page?: string } }>(
            "/api/admin/logins",
            async (request) => {
                const page = Number.parseInt(request.query.page ?? "1", 10);
                return listLogins({
                    search:
                        typeof request.query.search === "string" ? request.query.search : undefined,
                    waiting: request.query.waiting === "1",
                    page: Number.isInteger(page) && page > 0 ? page : 1,
                });
            },
        );

        guarded.get<{ Params: { id: string } }>("/api/admin/logins/:id", async (request, reply) => {
            const detail = await loginDetail(request.params.id);
            if (!detail) return reply.code(404).send({ error: "No such login" });
            return detail;
        });

        for (const [kind, send] of [
            ["confirmation", sendConfirmationByHand],
            ["reset", sendResetByHand],
        ] as const) {
            guarded.post<{ Params: { id: string } }>(
                `/api/admin/logins/:id/${kind}`,
                async (request, reply) => {
                    const result = await send({
                        userId: request.params.id,
                        operatorId: request.session.get("userId") as string,
                        sendMail: options.sendMail,
                        appUrl,
                    });
                    if (!result.ok) return reply.code(result.status).send({ error: result.error });
                    return result;
                },
            );
        }

        // The last resort for a lost authenticator: once the
        // operator is satisfied some other way who the person is. Never mentioned
        // in public, and its emails do not say who reset it.
        guarded.post<{ Params: { id: string } }>(
            "/api/admin/logins/:id/two-factor-reset",
            async (request, reply) => {
                const user = await prisma.user.findUnique({
                    where: { id: request.params.id },
                    select: { id: true },
                });
                if (!user) return reply.code(404).send({ error: "No such login" });
                await operatorReset(user.id, request.session.get("userId") as string, {
                    sendMail: options.sendMail,
                    log: request.log,
                });
                return reply.code(204).send();
            },
        );

        // The operator deletes a login, under the same
        // rule as the person: never an account's only admin.
        guarded.delete<{ Params: { id: string } }>(
            "/api/admin/logins/:id",
            async (request, reply) => {
                const user = await prisma.user.findUnique({
                    where: { id: request.params.id },
                    select: { email: true },
                });
                if (!user) return reply.code(404).send({ error: "No such login" });
                const result = await deleteLogin({
                    userId: request.params.id,
                    confirmEmail: user.email,
                });
                if (!result.ok)
                    return reply.code(result.status).send({
                        error: translateError("en", result),
                        ...(result.accounts ? { accounts: result.accounts } : {}),
                    });
                request.log.info({ userId: request.params.id }, "login deleted by an operator");
                return reply.code(204).send();
            },
        );

        // The one switch that turns billing on, and whether it has been used.
        // Billing and plans are analyticstrend.com's: a self-hosted copy has neither.
        guarded.get("/api/admin/billing", async (request, reply) => {
            if (!isHosted()) return notHere(request, reply);
            return {
                openedAt: (await options.billingOpenedAt())?.toISOString() ?? null,
                provider: options.billingProvider?.name ?? null,
            };
        });

        guarded.post("/api/admin/billing/open", async (request, reply) => {
            if (!isHosted()) return notHere(request, reply);
            const result = await openBilling({
                now: new Date(),
                provider: options.billingProvider,
            });
            if (!result.ok) return reply.code(409).send({ error: result.error });
            request.log.info({ trials: result.trials }, "billing opened by an operator");
            return result;
        });

        guarded.post<{ Params: { id: string } }>(
            "/api/admin/accounts/:id/plan",
            async (request, reply) => {
                if (!isHosted()) return notHere(request, reply);
                const plan = (request.body as Record<string, unknown> | undefined)?.plan;
                const result = await setPlan({
                    accountId: request.params.id,
                    plan,
                    operatorId: request.session.get("userId") as string,
                });
                if (!result.ok) return reply.code(result.status).send({ error: result.error });
                request.log.info(
                    { accountId: request.params.id, plan: result.plan },
                    "plan set by an operator",
                );
                return result;
            },
        );

        guarded.get("/api/admin/invitations", async () => ({
            invitations: await allOpenInvitations(),
        }));

        guarded.post<{ Params: { id: string } }>(
            "/api/admin/invitations/:id/resend",
            async (request, reply) => {
                const result = await resendInvitation({
                    allowance: (accountId) => app.plugins.memberAllowance(accountId),
                    invitationId: request.params.id,
                    operatorId: request.session.get("userId") as string,
                    sendMail: options.sendMail,
                    log: request.log,
                    appUrl,
                });
                if (!result.ok) return reply.code(result.status).send({ error: result.error });
                return result;
            },
        );

        guarded.get("/api/admin/domains", async () => ({ requests: await pendingRequests() }));

        guarded.post<{ Params: { accountId: string; domain: string } }>(
            "/api/admin/domains/:accountId/:domain/approve",
            async (request, reply) => {
                const result = await approveDomain(request.params.accountId, request.params.domain);
                if (!result.ok) return reply.code(result.status).send({ error: result.error });
                await tellRequester(request.log, request.params.accountId, request.params.domain, {
                    approved: true,
                });
                return { ok: true };
            },
        );

        guarded.post<{ Params: { accountId: string; domain: string } }>(
            "/api/admin/domains/:accountId/:domain/reject",
            async (request, reply) => {
                const reason = (request.body as Record<string, unknown> | undefined)?.reason;
                const result = await rejectDomain(
                    request.params.accountId,
                    request.params.domain,
                    typeof reason === "string" ? reason : "",
                );
                if (!result.ok) return reply.code(result.status).send({ error: result.error });
                await tellRequester(request.log, request.params.accountId, request.params.domain, {
                    approved: false,
                    reason: String(reason).trim(),
                });
                return { ok: true };
            },
        );

        guarded.get("/api/admin/protected-domains", async () => ({
            domains: await listProtected(),
        }));

        guarded.post("/api/admin/protected-domains", async (request, reply) => {
            const body = (request.body ?? {}) as Record<string, unknown>;
            const result = await protectDomain(
                typeof body.domain === "string" ? body.domain : "",
                body.confirm === true,
            );
            if (!result.ok) {
                return reply
                    .code(result.status)
                    .send({ error: result.error, claims: result.claims });
            }
            return reply.code(201).send(result);
        });

        guarded.delete<{ Params: { domain: string } }>(
            "/api/admin/protected-domains/:domain",
            async (request, reply) => {
                if (!(await unprotectDomain(request.params.domain))) {
                    return reply.code(404).send({ error: "That domain is not protected" });
                }
                return reply.code(204).send();
            },
        );

        // Invite codes gate signup on analyticstrend.com; a self-hosted copy has a setup code instead.
        guarded.get("/api/admin/invites", async (request, reply) => {
            if (!isHosted()) return notHere(request, reply);
            return { invites: await listInviteCodes() };
        });

        guarded.post("/api/admin/invites", async (request, reply) => {
            if (!isHosted()) return notHere(request, reply);
            const body = (request.body ?? {}) as { count?: unknown };
            const count = typeof body.count === "number" ? body.count : 1;

            if (!Number.isInteger(count) || count < 1 || count > MAX_INVITE_BATCH) {
                return reply
                    .code(400)
                    .send({ error: `count must be a whole number from 1 to ${MAX_INVITE_BATCH}` });
            }

            return reply.code(201).send({ codes: await createInviteCodes(count) });
        });

        guarded.delete<{ Params: { code: string } }>(
            "/api/admin/invites/:code",
            async (request, reply) => {
                if (!isHosted()) return notHere(request, reply);
                const invite = await prisma.inviteCode.findUnique({
                    where: { code: request.params.code },
                    select: { usedBy: true },
                });

                if (!invite) return reply.code(404).send({ error: "No such invite code" });

                // Revoking a spent code erases the record of who was admitted, and it
                // does not un-admit them. That is destruction with no upside.
                if (invite.usedBy) {
                    return reply.code(409).send({ error: "That code has already been used" });
                }

                await prisma.inviteCode.delete({ where: { code: request.params.code } });
                return reply.code(204).send();
            },
        );
    });
}
