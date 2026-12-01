import { requestLocale, t, translateError } from "../i18n/locale.ts";
import type { FastifyInstance } from "fastify";
import { atLeast, authorizeAccount } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { createToken, listTokens, revokeToken } from "./tokens.ts";

// The dashboard's access tokens. Each member sees and revokes
// their own; an Admin sees and revokes everyone's in the account. The secret
// is in the answer that made it and nowhere else, logs included (§2.6).
export async function tokenRoutes(app: FastifyInstance) {
    app.register(async (guarded) => {
        requireSession(guarded);

        guarded.get<{ Params: { id: string } }>(
            "/api/accounts/:id/tokens",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeAccount(userId, request.params.id, "read");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const isAdmin = access.account.role === "admin";
                const allowed = access.account.tokensAllowed;
                if (!allowed) return { allowed: false, canManage: false, own: [], members: [] };
                const { own, members } = await listTokens(access.account.id, userId, isAdmin);
                return { allowed, canManage: atLeast(access.account.role, "write"), own, members };
            },
        );

        guarded.post<{ Params: { id: string } }>(
            "/api/accounts/:id/tokens",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeAccount(userId, request.params.id, "read");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const body = (request.body ?? {}) as Record<string, unknown>;
                const made = await createToken({
                    userId,
                    accountId: access.account.id,
                    name: body.name,
                    kind: body.kind,
                    expiry: body.expiry,
                    now: new Date(),
                });
                if (!made.ok)
                    return reply
                        .code(made.status)
                        .send({ error: translateError(requestLocale(request), made) });
                request.log.info(
                    {
                        userId,
                        accountId: access.account.id,
                        tokenId: made.token.id,
                        kind: made.token.kind,
                        expiresAt: made.token.expiresAt,
                    },
                    "token created",
                );
                return reply.code(201).send({ token: made.token, secret: made.secret });
            },
        );

        guarded.delete<{ Params: { id: string; tokenId: string } }>(
            "/api/accounts/:id/tokens/:tokenId",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeAccount(userId, request.params.id, "read");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const revoked = await revokeToken(
                    access.account.id,
                    userId,
                    access.account.role === "admin",
                    request.params.tokenId,
                );
                if (!revoked)
                    return reply
                        .code(404)
                        .send({ error: t(requestLocale(request), "noSuchToken") });
                request.log.info(
                    {
                        userId,
                        accountId: access.account.id,
                        tokenId: request.params.tokenId,
                        kind: revoked.kind,
                        expiresAt: revoked.expiresAt,
                    },
                    "token revoked",
                );
                return reply.code(204).send();
            },
        );
    });
}
