import type { FastifyInstance } from "fastify";
import { authorizeAccount } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { requestLocale, translateError } from "../i18n/locale.ts";
import { accountUsage } from "./usage.ts";

export async function usageRoutes(app: FastifyInstance) {
    app.register(async (guarded) => {
        requireSession(guarded);

        // Admins only: usage is about the whole account, and a Read or Write
        // member sees only their own projects.
        guarded.get<{ Params: { id: string } }>(
            "/api/accounts/:id/usage",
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
                return accountUsage(access.account.id, new Date());
            },
        );
    });
}
