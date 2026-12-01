import { requestLocale, t, translateError } from "../i18n/locale.ts";
import type { FastifyInstance } from "fastify";
import { operatorEmails, pendingRequests } from "../admin/domain-review.ts";
import { domainRequestedMail } from "../mail/messages.ts";
import { sendQuietly, type MailSender } from "../mail/send.ts";
import { authorizeAccount } from "./access.ts";
import {
    addDomain,
    checkDns,
    listDomains,
    removeDomain,
    requestApproval,
    type ResolveTxt,
} from "./domains.ts";
import { DEFAULT_APP_URL } from "./password-reset.ts";
import { requireSession } from "./routes.ts";

type Params = { id: string; domain: string };

// An account's domain claims. Admin-only throughout: a domain
// changes how every member is labelled.
export async function domainRoutes(
    app: FastifyInstance,
    options: { resolveTxt: ResolveTxt; sendMail: MailSender; appUrl?: string },
) {
    const appUrl = (options.appUrl ?? process.env.APP_URL ?? DEFAULT_APP_URL).replace(/\/+$/, "");

    app.register(async (guarded) => {
        requireSession(guarded);

        guarded.get<{ Params: { id: string } }>(
            "/api/accounts/:id/domains",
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
                return { domains: await listDomains(access.account.id) };
            },
        );

        guarded.post<{ Params: { id: string } }>(
            "/api/accounts/:id/domains",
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

                const input = (request.body as Record<string, unknown> | undefined)?.domain;
                const result = await addDomain(
                    access.account.id,
                    typeof input === "string" ? input : "",
                );
                if (!result.ok)
                    return reply
                        .code(result.status)
                        .send({ error: translateError(requestLocale(request), result) });
                return reply.code(201).send({ domain: result.domain });
            },
        );

        guarded.post<{ Params: Params }>(
            "/api/accounts/:id/domains/:domain/check",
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

                const result = await checkDns(
                    access.account.id,
                    request.params.domain,
                    options.resolveTxt,
                );
                if (result.outcome === "missing")
                    return reply
                        .code(404)
                        .send({ error: t(requestLocale(request), "noSuchDomain") });
                if (result.outcome === "protected")
                    return reply
                        .code(409)
                        .send({ error: translateError(requestLocale(request), result) });
                if (result.outcome === "too-soon") {
                    return reply
                        .code(429)
                        .header("retry-after", String(result.retryAfterSeconds))
                        .send({
                            error: t(requestLocale(request), "checkedMomentsAgo", {
                                count: result.retryAfterSeconds,
                            }),
                        });
                }
                return result;
            },
        );

        guarded.post<{ Params: Params }>(
            "/api/accounts/:id/domains/:domain/request",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeAccount(userId, request.params.id, "admin");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const result = await requestApproval(
                    access.account.id,
                    request.params.domain,
                    userId,
                );
                if (!result.ok)
                    return reply
                        .code(result.status)
                        .send({ error: translateError(requestLocale(request), result) });

                // Every operator hears about it, with what the queue itself would
                // show. The screen already counts what is waiting; this is so a
                // request is not left there until someone happens to look.
                const [summary] = await pendingRequests({
                    accountId: access.account.id,
                    domain: result.domain.domain,
                });
                if (summary) {
                    for (const to of await operatorEmails()) {
                        await sendQuietly(
                            options.sendMail,
                            domainRequestedMail({
                                to,
                                request: summary,
                                adminUrl: `${appUrl}/admin/domains`,
                            }),
                            request.log,
                        );
                    }
                }
                return { domain: result.domain };
            },
        );

        guarded.delete<{ Params: Params }>(
            "/api/accounts/:id/domains/:domain",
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

                if (!(await removeDomain(access.account.id, request.params.domain))) {
                    return reply
                        .code(404)
                        .send({ error: t(requestLocale(request), "noSuchDomain") });
                }
                return reply.code(204).send();
            },
        );
    });
}
