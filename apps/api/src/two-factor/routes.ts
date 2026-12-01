import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../db.ts";
import { createLimiter } from "../mcp/limit.ts";
import { requireSession } from "../accounts/routes.ts";
import type { MailSender } from "../mail/send.ts";
import { cancelSelfReset, confirmSelfReset, readResetLink, requestSelfReset } from "./reset.ts";
import { clearPending, finishSignIn, readPending } from "./pending.ts";
import {
    factorOf,
    recordStep,
    recoveryCodesLeft,
    replaceRecoveryCodes,
    saveFactor,
    useRecoveryCode,
    waitingReset,
} from "./store.ts";
import { checkCode, formatKey, newSecret, otpauthUri, qrSvg } from "./totp.ts";
import { TRUST_COOKIE, TRUST_MS, trustCookie } from "./trust.ts";
import { requestLocale, t } from "../i18n/locale.ts";

// Finishing a sign-in: the code step, and setup for a
// login that has no second factor yet. Both act only on a pending sign-in,
// which a correct password starts; neither ever answers with a code or key
// in a log line.

const MISSES_PER_SIGN_IN = 5;

export async function twoFactorRoutes(
    app: FastifyInstance,
    options: { sendMail: MailSender; appUrl: string },
) {
    const mailing = { sendMail: options.sendMail, log: app.log, appUrl: options.appUrl };
    // Wrong codes for one login across sign-ins: 10 an hour, so someone holding
    // the password cannot simply start again after every fifth.
    const misses = createLimiter({ limit: 10, windowMs: 60 * 60_000 });
    const lostLinks = createLimiter({ limit: 3, windowMs: 60 * 60_000 });

    function miss(request: FastifyRequest, reply: FastifyReply, userId: string) {
        misses.take(userId, Date.now());
        const count = (request.session.get("pendingMisses") ?? 0) + 1;
        if (count >= MISSES_PER_SIGN_IN) clearPending(request);
        else request.session.set("pendingMisses", count);
        return reply.code(400).send({ error: t(requestLocale(request), "wrongCode") });
    }

    // The pending sign-in, or the answer that ends the request.
    function pendingOr(request: FastifyRequest, reply: FastifyReply) {
        const pending = readPending(request);
        if (!pending) {
            reply.code(401).send({ error: t(requestLocale(request), "signInAgain") });
            return null;
        }
        if (misses.blocked(pending.userId, Date.now())) {
            reply.code(429).send({ error: t(requestLocale(request), "tooManyCodes") });
            return null;
        }
        return pending;
    }

    // The email of the login waiting for its code, for the hidden username
    // field a password manager matches the code to. Never in a URL.
    app.get("/api/login/pending", async (request, reply) => {
        const pending = readPending(request);
        if (!pending)
            return reply.code(401).send({ error: t(requestLocale(request), "signInAgain") });
        const { email } = await prisma.user.findUniqueOrThrow({
            where: { id: pending.userId },
            select: { email: true },
        });
        return { email };
    });

    app.post("/api/login/code", async (request, reply) => {
        const pending = pendingOr(request, reply);
        if (!pending) return reply;
        const factor = await factorOf(pending.userId);
        if (!factor)
            return reply.code(409).send({ error: t(requestLocale(request), "setUpFirst") });

        const body = (request.body ?? {}) as Record<string, unknown>;
        let ok = false;
        if (typeof body.recoveryCode === "string" && body.recoveryCode.trim()) {
            ok = await useRecoveryCode(pending.userId, body.recoveryCode);
        } else if (typeof body.code === "string") {
            const checked = checkCode(factor.secret, body.code, factor.lastStep, new Date());
            ok = checked.ok && (await recordStep(pending.userId, checked.step));
        }
        if (!ok) return miss(request, reply, pending.userId);

        // Whoever can still give a code has not lost the authenticator: a reset
        // waiting for this login is cancelled, and they are told.
        await cancelSelfReset(pending.userId, mailing);
        finishSignIn(request, pending.userId, pending.accountId);
        // Only when ticked: the box starts unticked.
        if (body.trust === true) {
            reply.setCookie(TRUST_COOKIE, trustCookie(pending.userId, new Date()), {
                path: "/",
                httpOnly: true,
                sameSite: "lax",
                secure: process.env.NODE_ENV === "production",
                maxAge: TRUST_MS / 1000,
            });
        }
        return reply.send({ done: true });
    });

    // The secret is made once per pending sign-in and kept in the encrypted
    // session, so a reload shows the QR code the person already scanned.
    // Nothing is saved until a code from it works.
    app.get("/api/login/setup", async (request, reply) => {
        const pending = pendingOr(request, reply);
        if (!pending) return reply;
        if (await factorOf(pending.userId))
            return reply.code(409).send({ error: t(requestLocale(request), "alreadySetUp") });

        let secret = request.session.get("setupSecret");
        if (!secret) {
            secret = newSecret();
            request.session.set("setupSecret", secret);
        }
        const { email } = await prisma.user.findUniqueOrThrow({
            where: { id: pending.userId },
            select: { email: true },
        });
        const uri = otpauthUri(secret, email);
        return reply.send({ key: formatKey(secret), uri, qrSvg: await qrSvg(uri) });
    });

    app.post("/api/login/setup", async (request, reply) => {
        const pending = pendingOr(request, reply);
        if (!pending) return reply;
        if (await factorOf(pending.userId))
            return reply.code(409).send({ error: t(requestLocale(request), "alreadySetUp") });
        const secret = request.session.get("setupSecret");
        if (!secret) return reply.code(409).send({ error: t(requestLocale(request), "scanFirst") });

        const body = (request.body ?? {}) as Record<string, unknown>;
        const checked = checkCode(
            secret,
            typeof body.code === "string" ? body.code : "",
            null,
            new Date(),
        );
        if (!checked.ok) return miss(request, reply, pending.userId);

        const recoveryCodes = await saveFactor(pending.userId, secret);
        await recordStep(pending.userId, checked.step);
        finishSignIn(request, pending.userId, pending.accountId);
        return reply.send({ recoveryCodes });
    });

    // "Lost your authenticator?": only from a pending sign-in, so it
    // needs the password. A reset already waiting is not asked for again.
    app.post("/api/login/lost", async (request, reply) => {
        const pending = readPending(request);
        if (!pending)
            return reply.code(401).send({ error: t(requestLocale(request), "signInAgain") });
        // Three links an hour for one login, as with password resets: someone who
        // has only the password cannot flood the owner's inbox.
        if (!lostLinks.take(pending.userId, Date.now()).ok) {
            return reply.code(429).send({ error: t(requestLocale(request), "tooManyEmails") });
        }
        const { dueAt } = await requestSelfReset(pending.userId, mailing);
        return reply.send(dueAt ? { dueAt: dueAt.toISOString() } : { emailed: true });
    });

    // The emailed link: any browser, signed in or not. A dead link, used,
    // cancelled or over an hour old, answers one way.
    app.get<{ Params: { token: string } }>(
        "/api/two-factor-reset/:token",
        async (request, reply) => {
            const link = await readResetLink(request.params.token);
            if (!link)
                return reply.code(410).send({ error: t(requestLocale(request), "linkExpired") });
            return link;
        },
    );

    app.post<{ Params: { token: string } }>(
        "/api/two-factor-reset/:token",
        async (request, reply) => {
            const confirmed = await confirmSelfReset(request.params.token, mailing);
            if (!confirmed)
                return reply.code(410).send({ error: t(requestLocale(request), "linkExpired") });
            return { dueAt: confirmed.dueAt.toISOString() };
        },
    );

    // A person's own factor, from Account → General. There
    // is no way to turn it off.
    app.register(async (guarded) => {
        requireSession(guarded);
        const userOf = (request: FastifyRequest) => request.session.get("userId") as string;

        // A current code from the app, for the changes that need one.
        async function currentCode(request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
            const userId = userOf(request);
            if (misses.blocked(userId, Date.now())) {
                reply.code(429).send({ error: t(requestLocale(request), "tooManyCodes") });
                return false;
            }
            const factor = await factorOf(userId);
            const body = (request.body ?? {}) as Record<string, unknown>;
            const checked = factor
                ? checkCode(
                      factor.secret,
                      typeof body.code === "string" ? body.code : "",
                      factor.lastStep,
                      new Date(),
                  )
                : null;
            if (checked?.ok && (await recordStep(userId, checked.step))) return true;
            misses.take(userId, Date.now());
            reply.code(400).send({ error: t(requestLocale(request), "wrongCode") });
            return false;
        }

        guarded.get("/api/two-factor", async (request) => {
            const userId = userOf(request);
            const [factor, left, waiting] = await Promise.all([
                factorOf(userId),
                recoveryCodesLeft(userId),
                waitingReset(userId),
            ]);
            return {
                enabledAt: factor!.enabledAt.toISOString(),
                recoveryCodesLeft: left,
                waitingReset: waiting ? { dueAt: waiting.dueAt.toISOString() } : null,
            };
        });

        guarded.post("/api/two-factor/recovery-codes", async (request, reply) => {
            if (!(await currentCode(request, reply))) return reply;
            return reply.send({ recoveryCodes: await replaceRecoveryCodes(userOf(request)) });
        });

        // Moving to a new authenticator: the old one keeps working until a code
        // from the new one confirms it.
        guarded.post("/api/two-factor/move", async (request, reply) => {
            if (!(await currentCode(request, reply))) return reply;
            const secret = newSecret();
            request.session.set("setupSecret", secret);
            const { email } = await prisma.user.findUniqueOrThrow({
                where: { id: userOf(request) },
                select: { email: true },
            });
            const uri = otpauthUri(secret, email);
            return reply.send({ key: formatKey(secret), uri, qrSvg: await qrSvg(uri) });
        });

        guarded.post("/api/two-factor/move/confirm", async (request, reply) => {
            const userId = userOf(request);
            const secret = request.session.get("setupSecret");
            if (!secret)
                return reply.code(409).send({ error: t(requestLocale(request), "startAgain") });
            const body = (request.body ?? {}) as Record<string, unknown>;
            const checked = checkCode(
                secret,
                typeof body.code === "string" ? body.code : "",
                null,
                new Date(),
            );
            if (!checked.ok) {
                misses.take(userId, Date.now());
                return reply.code(400).send({ error: t(requestLocale(request), "wrongCode") });
            }
            // Other sessions end, and trusted browsers are forgotten; this session
            // carries on, with a sign-in time after the change.
            const recoveryCodes = await saveFactor(userId, secret);
            await recordStep(userId, checked.step);
            request.session.set("setupSecret", undefined);
            request.session.set("authAt", Date.now());
            return reply.send({ recoveryCodes });
        });

        guarded.post("/api/two-factor/forget-browsers", async (request, reply) => {
            await prisma.user.update({
                where: { id: userOf(request) },
                data: { trustResetAt: new Date() },
            });
            return reply.code(204).send();
        });
    });
}
