import { requestLocale, t, translateError } from "../i18n/locale.ts";
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { authorizeAccount } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { prisma } from "../db.ts";
import {
    CURRENCIES,
    INTERVALS,
    PAID_PLANS,
    type Currency,
    type Interval,
    type PaidPlanId,
} from "../plans/plans.ts";
import { applyEvent } from "./apply.ts";
import { verifyQuery } from "./fake.ts";
import { addMonths } from "./lifecycle.ts";
import type { BillingProvider } from "./provider.ts";
import { accountBilling } from "./view.ts";

type Options = {
    provider: BillingProvider | null;
    openedAt: () => Promise<Date | null>;
    appUrl: string;
};

const isPaidPlan = (value: unknown): value is PaidPlanId =>
    PAID_PLANS.some((plan) => plan.id === value);
const isInterval = (value: unknown): value is Interval => INTERVALS.includes(value as Interval);
const isCurrency = (value: unknown): value is Currency => CURRENCIES.includes(value as Currency);

const escape = (text: string) =>
    text.replace(
        /[&<>"']/g,
        (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
    );

// The fake provider's two pages: a heading, a sentence and one button that
// posts back to the same signed address.
function fakePage(title: string, text: string, action: string, button: string): string {
    return `<!doctype html><meta charset="utf-8"><title>${escape(title)}</title><h1>${escape(title)}</h1><p>${escape(
        text,
    )}</p><form method="post" action="${escape(action)}"><button type="submit">${escape(button)}</button></form>`;
}

export async function billingRoutes(app: FastifyInstance, options: Options) {
    const { provider } = options;
    const billingUrl = `${options.appUrl.replace(/\/+$/, "")}/account/billing`;

    app.register(async (guarded) => {
        requireSession(guarded);

        // Billing is the admin's, so every route here is.
        guarded.get<{ Params: { id: string } }>(
            "/api/accounts/:id/billing",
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
                return accountBilling(
                    access.account.id,
                    await options.openedAt(),
                    provider?.name ?? null,
                    new Date(),
                );
            },
        );

        guarded.post<{ Params: { id: string } }>(
            "/api/accounts/:id/billing/checkout",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeAccount(userId, request.params.id, "admin");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                const body = (request.body ?? {}) as Record<string, unknown>;
                if (!isPaidPlan(body.plan))
                    return reply.code(400).send({ error: t(requestLocale(request), "choosePlan") });
                if (!isInterval(body.interval))
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "chooseInterval") });
                if (!isCurrency(body.currency))
                    return reply
                        .code(400)
                        .send({ error: t(requestLocale(request), "chooseBillingCurrency") });
                if (!provider || !(await options.openedAt()))
                    return reply
                        .code(409)
                        .send({ error: t(requestLocale(request), "billingNotOpen") });

                const user = await prisma.user.findUniqueOrThrow({
                    where: { id: userId },
                    select: { email: true },
                });
                const url = await provider.checkout({
                    accountId: access.account.id,
                    accountName: access.account.name,
                    email: user.email,
                    plan: body.plan,
                    interval: body.interval,
                    currency: body.currency,
                    returnUrl: billingUrl,
                    locale: requestLocale(request),
                });
                return { url };
            },
        );

        guarded.post<{ Params: { id: string } }>(
            "/api/accounts/:id/billing/portal",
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
                const account = await prisma.account.findUniqueOrThrow({
                    where: { id: access.account.id },
                    select: { billingCustomerId: true },
                });
                if (!provider || !account.billingCustomerId)
                    return reply
                        .code(409)
                        .send({ error: t(requestLocale(request), "noSubscription") });
                const url = await provider.portal({
                    accountId: access.account.id,
                    customerId: account.billingCustomerId,
                    returnUrl: billingUrl,
                    locale: requestLocale(request),
                });
                return { url };
            },
        );
    });

    // The provider's deliveries. The raw body is what its signature covers, so
    // this scope reads JSON as a string and leaves parsing to the adapter.
    app.register(async (scope) => {
        scope.removeContentTypeParser("application/json");
        scope.addContentTypeParser(
            "application/json",
            { parseAs: "string" },
            (_request, body, done) => done(null, body),
        );
        scope.post("/api/billing/webhook", async (request, reply) => {
            if (!provider)
                return reply.code(404).send({ error: t(requestLocale(request), "notFound") });
            const event = await provider.webhook(
                typeof request.body === "string" ? request.body : "",
                request.headers,
            );
            if (!event)
                return reply
                    .code(400)
                    .send({ error: t(requestLocale(request), "signatureMismatch") });
            const result = await applyEvent(event);
            request.log.info(
                { accountId: event.accountId, type: event.type, result },
                "billing event",
            );
            return { received: true };
        });
    });

    // The fake provider's checkout and portal, for development
    // and tests: a 404 unless it is the provider. They act only on the signed
    // links the API handed out, and apply the event a real provider would send.
    app.register(async (scope) => {
        scope.addContentTypeParser(
            "application/x-www-form-urlencoded",
            { parseAs: "string" },
            (_request, body, done) => done(null, body),
        );
        const fake =
            provider?.name === "fake" ? (provider as BillingProvider & { secret: string }) : null;
        const signed = (query: unknown) =>
            fake ? verifyQuery((query ?? {}) as Record<string, unknown>, fake.secret) : null;
        const queryOf = (url: string) => url.slice(url.indexOf("?"));

        scope.get("/api/billing/fake/checkout", async (request, reply) => {
            const fields = signed(request.query);
            if (!fields)
                return reply.code(404).send({ error: t(requestLocale(request), "notFound") });
            const action = `/api/billing/fake/pay${queryOf(request.url)}`;
            return reply
                .type("text/html")
                .send(
                    fakePage(
                        "Fake checkout",
                        `${fields.plan}, ${fields.interval}, in ${fields.currency}. Nothing is charged.`,
                        action,
                        "Pay",
                    ),
                );
        });

        scope.post("/api/billing/fake/pay", async (request, reply) => {
            const fields = signed(request.query);
            if (
                !fields ||
                !isPaidPlan(fields.plan) ||
                !isInterval(fields.interval) ||
                !isCurrency(fields.currency)
            ) {
                return reply.code(404).send({ error: t(requestLocale(request), "notFound") });
            }
            const now = new Date();
            await applyEvent({
                id: randomUUID(),
                accountId: fields.accountId!,
                type: "subscription.active",
                plan: fields.plan,
                interval: fields.interval,
                currency: fields.currency,
                renewsAt: addMonths(now, fields.interval === "year" ? 12 : 1),
                customerId: `cus_fake_${fields.accountId}`,
                subscriptionId: `sub_fake_${fields.accountId}`,
            });
            return reply.redirect(fields.returnUrl!, 303);
        });

        scope.get("/api/billing/fake/portal", async (request, reply) => {
            if (!signed(request.query))
                return reply.code(404).send({ error: t(requestLocale(request), "notFound") });
            const action = `/api/billing/fake/cancel${queryOf(request.url)}`;
            return reply
                .type("text/html")
                .send(
                    fakePage(
                        "Fake portal",
                        "Cancel the subscription now.",
                        action,
                        "Cancel subscription",
                    ),
                );
        });

        scope.post("/api/billing/fake/cancel", async (request, reply) => {
            const fields = signed(request.query);
            if (!fields)
                return reply.code(404).send({ error: t(requestLocale(request), "notFound") });
            await applyEvent({
                id: randomUUID(),
                accountId: fields.accountId!,
                type: "subscription.ended",
                endedAt: new Date(),
            });
            return reply.redirect(fields.returnUrl!, 303);
        });
    });
}
