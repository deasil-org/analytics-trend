import { requestLocale, t, translateError } from "../i18n/locale.ts";
import type { FastifyInstance } from "fastify";
import { prisma } from "../db.ts";
import { readUnsubscribeToken } from "../mail/unsubscribe.ts";
import { authorizeAccount } from "./access.ts";
import { CHOICE_OF, readChoices, setChoices, turnOff } from "./notifications.ts";
import { requireSession } from "./routes.ts";

// A member's own email choices, and unsubscribing from an email without
// signing in.
export async function notificationRoutes(app: FastifyInstance) {
    // Public: the token is the credential. GET changes nothing, because mail
    // scanners open links and opening is not asking; POST turns the email off,
    // from the page's button or from a mail app's one-click Unsubscribe.
    async function unsubscribeState(token: string) {
        const target = readUnsubscribeToken(token);
        if (!target) return null;
        const [account, choices] = await Promise.all([
            prisma.account.findUnique({ where: { id: target.accountId }, select: { name: true } }),
            readChoices(target.userId, target.accountId),
        ]);
        // A membership or account gone since the email was sent: nothing is
        // being sent any more, which is what the person wanted.
        const on = choices ? choices[CHOICE_OF[target.kind]] : false;
        return { target, body: { accountName: account?.name ?? null, kind: target.kind, on } };
    }

    // The token travels in the query or the body rather than the path: it is
    // longer than the 100 characters Fastify allows a path parameter, and the
    // limit is a guard worth keeping for every other route.
    app.get<{ Querystring: { token?: string } }>("/api/unsubscribe", async (request, reply) => {
        const state = await unsubscribeState(String(request.query.token ?? ""));
        if (!state)
            return reply.code(404).send({ error: t(requestLocale(request), "unsubscribeInvalid") });
        return state.body;
    });

    app.post("/api/unsubscribe", async (request, reply) => {
        const state = await unsubscribeState(
            String((request.body as Record<string, unknown> | undefined)?.token ?? ""),
        );
        if (!state)
            return reply.code(404).send({ error: t(requestLocale(request), "unsubscribeInvalid") });
        await turnOff(state.target.userId, state.target.accountId, state.target.kind);
        return { ...state.body, on: false };
    });

    app.register(async (guarded) => {
        requireSession(guarded);

        // Any member, for their own choices only: the user comes from the
        // session, never the request.
        guarded.get<{ Params: { id: string } }>(
            "/api/accounts/:id/notifications",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeAccount(userId, request.params.id, "read");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });
                return readChoices(userId, access.account.id);
            },
        );

        guarded.put<{ Params: { id: string } }>(
            "/api/accounts/:id/notifications",
            async (request, reply) => {
                const userId = request.session.get("userId") as string;
                const access = await authorizeAccount(userId, request.params.id, "read");
                if (!access.ok)
                    return reply
                        .code(access.status)
                        .send({ error: translateError(requestLocale(request), access) });

                const body = (request.body ?? {}) as Record<string, unknown>;
                for (const key of ["weeklyReport", "noEventsAlert", "spikeAlert"] as const) {
                    if (body[key] !== undefined && typeof body[key] !== "boolean") {
                        return reply.code(400).send({
                            error: t(requestLocale(request), "mustBeBoolean", { field: key }),
                        });
                    }
                }
                return setChoices(userId, access.account.id, {
                    weeklyReport: body.weeklyReport as boolean | undefined,
                    noEventsAlert: body.noEventsAlert as boolean | undefined,
                    spikeAlert: body.spikeAlert as boolean | undefined,
                });
            },
        );
    });
}
