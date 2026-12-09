import type { FastifyInstance } from "fastify";
import { prisma } from "../db.ts";
import { countPending } from "../admin/domain-review.ts";
import { membershipsOf, pickCurrent } from "./access.ts";
import { MIN_PASSWORD_LENGTH, hashPassword, verifyLoginPassword } from "./auth.ts";
import { clientIp } from "../collect/client-ip.ts";
import { createSignInLimit, SIGN_IN_WINDOW_MS } from "./sign-in-limit.ts";
import { redeemInviteCode, anyLogin, isSetupCode } from "./invites.ts";
import type { MailSender } from "../mail/send.ts";
import { requestPasswordReset, resetPassword } from "./password-reset.ts";
import { signupGate } from "./signup-mode.ts";
import { isHosted } from "../edition.ts";
import { timeZoneOr } from "./time-zone.ts";
import { sendConfirmation } from "./email-confirmation.ts";
import { finishSignIn, startPending } from "../two-factor/pending.ts";
import { readTrust, TRUST_COOKIE } from "../two-factor/trust.ts";
import { settleDueReset } from "../two-factor/reset.ts";
import { accountLimit } from "../plans/usage.ts";
import { trialEndFor } from "../billing/open.ts";
import { meBilling } from "../billing/view.ts";
import { deleteLogin } from "./delete-login.ts";
import {
    isLocale,
    localeOr,
    requestLocale,
    t,
    translateError,
    type Locale,
} from "../i18n/locale.ts";

// The signed-in login's language, read by requireSession with the rest of the
// login. requestLocale prefers it to Accept-Language, so a signed-in answer is
// in the login's language whatever page asked.
declare module "fastify" {
    interface FastifyRequest {
        loginLocale: Locale | null;
    }
}

// @fastify/secure-session types session data as `{}` by default; declaring the
// shape here is what makes request.session.get("userId") typecheck.
declare module "@fastify/secure-session" {
    interface SessionData {
        userId: string;
        // When this session signed in, in milliseconds. Compared against the
        // user's passwordChangedAt so a password reset ends every session that
        // began before it. Absent on cookies issued before it existed, and those
        // are treated as older than any change.
        authAt: number;
        // The account the dashboard is showing. Checked against the caller's
        // memberships on every request, never trusted: a stale or foreign id falls
        // back to their oldest account.
        accountId: string;
        // A sign-in waiting for its code: whose, since when,
        // how many wrong codes so far, the account sign-up or an invitation made,
        // and the secret being set up. None of them signs anyone in.
        pendingUserId: string;
        pendingAt: number;
        pendingMisses: number;
        pendingAccountId: string;
        setupSecret: string;
    }
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// How long a session lasts after its sign-in, whatever renews its cookie.
export const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function asTrimmedString(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}

// Registered as a nested plugin so the hook applies only to routes declared
// inside that plugin's scope. Fastify's encapsulation is what keeps this from
// leaking onto the public collector routes living in the same app.
export function requireSession(app: FastifyInstance) {
    app.addHook("preHandler", async (request, reply) => {
        const userId = request.session.get("userId");
        if (!userId)
            return reply.code(401).send({ error: t(requestLocale(request), "notSignedIn") });

        // A cookie can outlive its user: an account gets deleted while a session
        // is still open. Checking existence here rather than trusting the cookie
        // is what makes that path fail closed instead of authenticating a ghost.
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                passwordChangedAt: true,
                totpEnabledAt: true,
                secondFactorChangedAt: true,
                locale: true,
            },
        });
        if (!user) {
            request.session.delete();
            return reply.code(401).send({ error: t(requestLocale(request), "notSignedIn") });
        }
        request.loginLocale = localeOr(user.locale);

        // A session that began before the password last changed is refused. The
        // cookie is encrypted and stateless, so there is no server-side session to
        // delete when a password is reset; this comparison is what signs out
        // whoever was using the old password.
        const authAt = request.session.get("authAt") ?? 0;
        // Every request renews the cookie, so a copy kept in use would last
        // for ever, and signing out cannot reach it. A session ends 24 hours
        // after its sign-in, whatever renewed it since.
        if (Date.now() - authAt > SESSION_MAX_AGE_MS) {
            request.session.delete();
            return reply.code(401).send({ error: t(requestLocale(request), "notSignedIn") });
        }
        if (user.passwordChangedAt && authAt < user.passwordChangedAt.getTime()) {
            request.session.delete();
            return reply.code(401).send({ error: t(requestLocale(request), "notSignedIn") });
        }

        // Every login has a second factor. A session of
        // one without, opened before launch or after a reset, ends here; so does
        // one that began before the factor was last set up, moved or reset.
        if (
            !user.totpEnabledAt ||
            (user.secondFactorChangedAt && authAt < user.secondFactorChangedAt.getTime())
        ) {
            request.session.delete();
            return reply.code(401).send({ error: t(requestLocale(request), "notSignedIn") });
        }
    });
}

// A setup code that was not this signup's to spend: rolls its transaction back.
class SetupCodeRefused extends Error {}

export async function accountRoutes(
    app: FastifyInstance,
    options: {
        sendMail: MailSender;
        appUrl?: string;
        billingOpenedAt: () => Promise<Date | null>;
        loginExists?: () => Promise<boolean>;
    },
) {
    const loginExists = options.loginExists ?? anyLogin;

    // Who may sign up, and whether the form needs its code field. Public: the form is.
    app.get("/api/signup", async () => {
        const gate = await signupGate(loginExists);
        return { gate, inviteRequired: gate === "invite" || gate === "setup" };
    });

    app.post("/api/signup", async (request, reply) => {
        const body = (request.body ?? {}) as Record<string, unknown>;
        const gate = await signupGate(loginExists);
        if (gate === "closed")
            return reply.code(403).send({ error: t(requestLocale(request), "signupClosed") });
        const needsCode = gate === "invite" || gate === "setup";
        const inviteCode = asTrimmedString(body.inviteCode).toUpperCase();
        const email = asTrimmedString(body.email).toLowerCase();
        const accountName = asTrimmedString(body.accountName);
        const password = typeof body.password === "string" ? body.password : "";

        if ((needsCode && !inviteCode) || !email || !accountName) {
            return reply.code(400).send({
                error: t(
                    requestLocale(request),
                    needsCode ? "signupFieldsWithCode" : "signupFields",
                ),
            });
        }
        // A self-hosted copy opens only to its setup code, never to an operator's invite code.
        if (gate === "setup" && !isSetupCode(inviteCode)) {
            return reply.code(403).send({ error: t(requestLocale(request), "setupCodeInvalid") });
        }
        if (!EMAIL_PATTERN.test(email)) {
            return reply.code(400).send({ error: t(requestLocale(request), "notAnEmail") });
        }
        if (password.length < MIN_PASSWORD_LENGTH) {
            return reply.code(400).send({
                error: t(requestLocale(request), "passwordTooShort", {
                    min: MIN_PASSWORD_LENGTH,
                }),
            });
        }

        // Check the email before spending the code. Burning someone's only invite
        // because they mistyped an address they had already registered would be an
        // unrecoverable dead end, and there is no self-serve way out of it.
        if (await prisma.user.findUnique({ where: { email } })) {
            return reply.code(409).send({ error: t(requestLocale(request), "accountExists") });
        }

        // Three months of trial once billing is open, none before.
        const accountData = {
            name: accountName,
            timeZone: timeZoneOr(body.timeZone),
            trialEndsAt: await trialEndFor(new Date()),
        };
        const userData = {
            email,
            passwordHash: await hashPassword(password),
            // The language of the page it signed up on.
            locale: localeOr(body.locale),
            // Only an explicit tick: the box starts unticked.
            marketingConsentAt: body.productNews === true ? new Date() : null,
        };

        let account: { id: string; name: string; createdAt: Date };
        let user: { id: string };
        if (gate === "setup") {
            // A self-hosted copy's first login, its operator: the account, the login
            // and the spent code in one transaction. Nothing is visible to another
            // request until the code is won, so a wrong code never holds signup shut
            // for the real holder, and the operator is never a login without the flag.
            // Two holders racing: the second's update waits on the code's row and
            // then finds it spent.
            const made = await prisma
                .$transaction(async (tx) => {
                    const account = await tx.account.create({ data: accountData });
                    const user = await tx.user.create({
                        data: {
                            ...userData,
                            isOperator: true,
                            // The setup code is read on the server, so its holder
                            // needs no email to prove the address: a copy with no
                            // mail provider yet can still invite.
                            emailConfirmedAt: new Date(),
                            memberships: { create: { accountId: account.id, role: "admin" } },
                        },
                    });
                    const spent = await tx.inviteCode.updateMany({
                        where: { code: inviteCode, usedBy: null },
                        data: { usedBy: user.id, usedAt: new Date() },
                    });
                    if (spent.count !== 1) throw new SetupCodeRefused();
                    return { account, user };
                })
                .catch((error: unknown) => {
                    if (error instanceof SetupCodeRefused) return null;
                    throw error;
                });
            if (!made)
                return reply
                    .code(403)
                    .send({ error: t(requestLocale(request), "setupCodeInvalid") });
            ({ account, user } = made);
        } else {
            account = await prisma.account.create({ data: accountData });
            user = await prisma.user.create({
                data: {
                    ...userData,
                    memberships: { create: { accountId: account.id, role: "admin" } },
                },
            });

            // Redeem last, so a failure anywhere above leaves the code spendable. The
            // conditional update inside redeemInviteCode is what settles a race between
            // two people holding the same forwarded code. With signup open there is no
            // code to redeem.
            if (needsCode && !(await redeemInviteCode(inviteCode, user.id))) {
                // Both, explicitly: a login no longer goes with its account.
                await prisma.$transaction([
                    prisma.user.delete({ where: { id: user.id } }),
                    prisma.account.delete({ where: { id: account.id } }),
                ]);
                return reply.code(403).send({ error: t(requestLocale(request), "inviteInvalid") });
            }
        }

        // The plug-ins hear of it once it exists for good; their failures are their own.
        await request.server.plugins.accountCreated({
            id: account.id,
            name: account.name,
            createdAt: account.createdAt,
        });

        // Not signed in yet: setup comes first, and the new
        // account is waiting when it ends.
        startPending(request, user.id, account.id);

        // Not awaited: the person is signed in either way, and a slow mail
        // provider must not hold up their first screen. The dashboard offers to
        // send another. Caught here, because nothing else awaits it: a
        // database error while saving the link, such as the login being deleted
        // in the meantime, would otherwise be an unhandled rejection, and Node
        // ends the process on one. The operator's address is confirmed already.
        if (gate !== "setup")
            sendConfirmation({
                userId: user.id,
                email,
                sendMail: options.sendMail,
                log: request.log,
                appUrl: options.appUrl,
            }).catch((error: unknown) =>
                request.log.error({ err: error }, "confirmation link not sent"),
            );

        return reply.code(201).send({ accountId: account.id, userId: user.id });
    });

    const failedSignIns = createSignInLimit();

    app.post("/api/login", async (request, reply) => {
        const body = (request.body ?? {}) as Record<string, unknown>;
        const email = asTrimmedString(body.email).toLowerCase();
        const password = typeof body.password === "string" ? body.password : "";

        // Failed attempts are limited per email and per address, before any
        // bcrypt work (sign-in-limit.ts). The dashboard passes the visitor's
        // address on; the API is reachable only through the proxy, so the
        // entry it trusts is one the proxy or the dashboard wrote.
        const now = Date.now();
        const address = clientIp(request) ?? "unknown";
        if (failedSignIns.blocked(email, address, now)) {
            return reply
                .code(429)
                .header("retry-after", String(SIGN_IN_WINDOW_MS / 1000))
                .send({ error: t(requestLocale(request), "tooManySignIns") });
        }

        const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
        const ok = await verifyLoginPassword(password, user);

        // One status and one message for both "no such email" and "wrong
        // password", after the same work. Distinguishing them turns this form
        // into a way to ask which addresses hold accounts here.
        if (!user || !ok) {
            failedSignIns.fail(email, address, now);
            return reply
                .code(401)
                .send({ error: t(requestLocale(request), "wrongEmailOrPassword") });
        }

        // A self-service reset past its 7 days takes effect now.
        const hasFactor = Boolean(user.totpEnabledAt) && !(await settleDueReset(user.id));

        // A browser trusted for 30 days skips the code.
        if (hasFactor && readTrust(request.cookies[TRUST_COOKIE], user, new Date())) {
            finishSignIn(request, user.id);
            return reply.send({ step: "done" });
        }

        // A correct password does not sign in: it waits for the code, or for
        // setup if this login has no second factor yet.
        startPending(request, user.id);
        return reply.send({ step: hasFactor ? "code" : "setup" });
    });

    app.post("/api/logout", async (request, reply) => {
        request.session.delete();
        return reply.code(204).send();
    });

    app.post("/api/password-reset", async (request, reply) => {
        const body = (request.body ?? {}) as Record<string, unknown>;
        const email = asTrimmedString(body.email).toLowerCase();
        if (!email)
            return reply.code(400).send({ error: t(requestLocale(request), "enterSignupEmail") });

        // Not awaited, and the same 202 whatever happens. Awaiting would make an
        // address with an account answer slower than one without — the token
        // write and the mail send take time a missing user never spends — and
        // that difference is enough to ask this form which addresses are
        // customers. A failure is logged for the operator and never reaches the
        // requester.
        requestPasswordReset(email, {
            sendMail: options.sendMail,
            appUrl: options.appUrl ?? process.env.APP_URL,
        }).catch((error: unknown) => {
            request.log.error({ err: error }, "password reset request failed");
        });

        return reply.code(202).send({});
    });

    app.post("/api/password-reset/confirm", async (request, reply) => {
        const body = (request.body ?? {}) as Record<string, unknown>;
        const token = asTrimmedString(body.token);
        const password = typeof body.password === "string" ? body.password : "";

        const result = await resetPassword(token, password);
        if (result.ok) return reply.code(204).send();

        if (result.reason === "weak") {
            return reply.code(400).send({
                error: t(requestLocale(request), "passwordTooShort", {
                    min: MIN_PASSWORD_LENGTH,
                }),
            });
        }
        return reply.code(400).send({ error: t(requestLocale(request), "resetLinkExpired") });
    });

    app.register(async (guarded) => {
        requireSession(guarded);

        // Deleting one's own login, confirmed by
        // typing the email. The session goes with it.
        guarded.delete("/api/me", async (request, reply) => {
            const confirmEmail = (request.body as Record<string, unknown> | undefined)
                ?.confirmEmail;
            const result = await deleteLogin({
                userId: request.session.get("userId") as string,
                confirmEmail: typeof confirmEmail === "string" ? confirmEmail : "",
            });
            if (!result.ok)
                return reply.code(result.status).send({
                    error: translateError(requestLocale(request), result),
                    ...(result.accounts ? { accounts: result.accounts } : {}),
                });
            request.session.delete();
            return reply.code(204).send();
        });

        // The product-news switch in Notifications:
        // on records a new moment of consent, off clears it.
        guarded.put("/api/me/product-news", async (request, reply) => {
            const on = (request.body as Record<string, unknown> | undefined)?.on;
            if (typeof on !== "boolean")
                return reply.code(400).send({ error: t(requestLocale(request), "sendOnBoolean") });
            const user = await prisma.user.update({
                where: { id: request.session.get("userId") as string },
                data: { marketingConsentAt: on ? new Date() : null },
                select: { marketingConsentAt: true },
            });
            return { productNews: user.marketingConsentAt !== null };
        });

        // The login's language: read by the web for the
        // dashboard's pages, and changed by every switcher while signed in.
        guarded.get("/api/me/locale", async (request) => ({ locale: request.loginLocale ?? "en" }));

        guarded.put("/api/me/locale", async (request, reply) => {
            const locale = (request.body as Record<string, unknown> | undefined)?.locale;
            if (!isLocale(locale))
                return reply.code(400).send({ error: t(requestLocale(request), "notALanguage") });
            await prisma.user.update({
                where: { id: request.session.get("userId") as string },
                data: { locale },
            });
            return { locale };
        });

        guarded.get("/api/me", async (request) => {
            const userId = request.session.get("userId") as string;
            const [user, accounts] = await Promise.all([
                prisma.user.findUnique({
                    where: { id: userId },
                    select: {
                        id: true,
                        email: true,
                        isOperator: true,
                        emailConfirmedAt: true,
                        marketingConsentAt: true,
                    },
                }),
                membershipsOf(userId),
            ]);

            const account = pickCurrent(accounts, request.session.get("accountId"));
            // The guard has already proved this user exists, so the non-null
            // assertions below cannot fire — it re-reads by the same id.
            return {
                userId: user!.id,
                email: user!.email,
                isOperator: user!.isOperator,
                // Inviting waits for it, and the dashboard says so.
                emailConfirmed: user!.emailConfirmedAt !== null,
                // Consent to occasional product news.
                productNews: user!.marketingConsentAt !== null,
                // The login's language, which the dashboard is written in.
                locale: request.loginLocale ?? "en",
                // null when the login belongs to no account at all; the dashboard then
                // offers to create one.
                account,
                accounts,
                // The current account's plan and whether it is over or paused this
                // month, for the dashboard's banner.
                // A self-hosted copy has no plan and no billing to show (edition.ts).
                usage: account && isHosted() ? await accountLimit(account.id, new Date()) : null,
                // Where the account stands with billing, for the dashboard's banner.
                billing:
                    account && isHosted()
                        ? await meBilling(account.id, await options.billingOpenedAt(), new Date())
                        : null,
                // What each plug-in adds for the account, under its name.
                plugins: account ? await request.server.plugins.accountViews(account.id) : {},
                // Only an operator has a queue. The shell shows the count beside the
                // operator link, since nothing is emailed yet.
                pendingDomains: user!.isOperator ? await countPending() : null,
            };
        });
    });
}
