import type { FastifyInstance } from "fastify";
import { prisma } from "../db.ts";
import { requestLocale, t } from "../i18n/locale.ts";
import type { MailSender } from "../mail/send.ts";
import { confirmEmail, readConfirmation, sendConfirmation } from "./email-confirmation.ts";
import { requireSession } from "./routes.ts";

// Confirming the email address a login signed up with. Inviting people waits
// for it.
export async function confirmationRoutes(
    app: FastifyInstance,
    options: { sendMail: MailSender; appUrl?: string },
) {
    // Reading a link changes nothing. Mail scanners follow links, so only the
    // page's button, a POST, confirms.
    // One message for unknown, used and expired links alike: the only thing the
    // holder can do about any of them is ask for a new one.
    app.get<{ Params: { token: string } }>(
        "/api/email-confirmation/:token",
        async (request, reply) => {
            const found = await readConfirmation(request.params.token);
            return (
                found ??
                reply.code(404).send({ error: t(requestLocale(request), "confirmLinkDead") })
            );
        },
    );

    app.post<{ Params: { token: string } }>(
        "/api/email-confirmation/:token",
        async (request, reply) => {
            if (await confirmEmail(request.params.token)) return reply.code(204).send();
            return reply.code(404).send({ error: t(requestLocale(request), "confirmLinkDead") });
        },
    );

    app.register(async (guarded) => {
        requireSession(guarded);

        guarded.post("/api/email-confirmation", async (request, reply) => {
            const user = await prisma.user.findUniqueOrThrow({
                where: { id: request.session.get("userId") as string },
                select: { id: true, email: true, emailConfirmedAt: true },
            });
            // Nothing to confirm. Said plainly, so a stale button on an old page
            // reads as good news rather than as a send that never happened.
            if (user.emailConfirmedAt) return { confirmed: true };

            const result = await sendConfirmation({
                userId: user.id,
                email: user.email,
                sendMail: options.sendMail,
                log: request.log,
                appUrl: options.appUrl,
            });
            if (result === "limit") {
                return reply
                    .code(429)
                    .send({ error: t(requestLocale(request), "threeLinksToday") });
            }
            // The screen says "we sent" only when a provider took it (mail/send.ts).
            if (result === "failed") {
                return reply.code(503).send({ error: t(requestLocale(request), "emailNotSent") });
            }
            return { sent: true };
        });
    });
}
