import { requestLocale, t } from "../i18n/locale.ts";
import { CURRENCIES, PAID_PLANS, PAUSE_PERCENT, YEAR_IN_MONTHS } from "./plans.ts";
import type { FastifyInstance } from "fastify";
import { isHosted } from "../edition.ts";

export async function planRoutes(app: FastifyInstance) {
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
}
