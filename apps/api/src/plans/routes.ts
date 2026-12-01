import { requestLocale, t, translateError } from "../i18n/locale.ts";
import { CURRENCIES, PAID_PLANS, PAUSE_PERCENT, YEAR_IN_MONTHS } from "./plans.ts";
import type { FastifyInstance } from "fastify";
import { authorizeAccount } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { isHosted } from "../edition.ts";
import { accountUsage, selfHostedUsage } from "./usage.ts";

export async function usageRoutes(app: FastifyInstance) {
    // The plans and prices, public, for the marketing site's pricing page, so a
    // price lives in plans.ts alone. analyticstrend.com's only: a self-hosted copy
    // sells nothing.
    app.get("/api/plans", async (request, reply) => {
        if (!isHosted())
            return reply.code(404).send({ error: t(requestLocale(request), "notFound") });
        reply.header("cache-control", "public, max-age=300");
        // Collection pauses past this share of a plan's events, which the pricing page and its answers quote.
        return {
            plans: PAID_PLANS,
            currencies: CURRENCIES,
            yearInMonths: YEAR_IN_MONTHS,
            pausePercent: PAUSE_PERCENT,
        };
    });

    app.register(async (guarded) => {
        requireSession(guarded);

        // Every member reads it: usage is about the account, not a setting.
        guarded.get<{ Params: { id: string } }>(
            "/api/accounts/:id/usage",
            async (request, reply) => {
                const access = await authorizeAccount(
                    request.session.get("userId") as string,
                    request.params.id,
                    "read",
                );
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                return isHosted()
                    ? accountUsage(access.account.id, new Date())
                    : selfHostedUsage(access.account.id, new Date());
            },
        );
    });
}
