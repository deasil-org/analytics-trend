import cors from "@fastify/cors";
import fastifySecureSession from "@fastify/secure-session";
import Fastify, { type FastifyError } from "fastify";
import { getSessionKey } from "./accounts/auth.ts";
import { requestLocale, t } from "./i18n/locale.ts";
import { getTwoFactorKey } from "./two-factor/crypto.ts";
import { twoFactorRoutes } from "./two-factor/routes.ts";
import { domainRoutes } from "./accounts/domain-routes.ts";
import { systemResolveTxt, type ResolveTxt } from "./accounts/domains.ts";
import { confirmationRoutes } from "./accounts/confirmation-routes.ts";
import { invitationRoutes } from "./accounts/invitation-routes.ts";
import { membershipRoutes } from "./accounts/membership-routes.ts";
import { planRoutes } from "./plans/routes.ts";
import { usageRoutes } from "./usage/routes.ts";
import { notificationRoutes } from "./accounts/notification-routes.ts";
import { accountRoutes } from "./accounts/routes.ts";
import { createPausedProjects, NEVER_PAUSED, type PausedProjects } from "./collect/paused.ts";
import { isHosted } from "./edition.ts";
import {
    COLLECT_RATE,
    SENDER_RATE,
    createRateLimiter,
    type RateLimiter,
} from "./collect/rate-limit.ts";
import { collectRoutes } from "./collect/routes.ts";
import { createDemoGate, type DemoGate } from "./demo/gate.ts";
import { demoRoutes } from "./demo/routes.ts";
import { loggerOptions } from "./logging.ts";
import { recordingSender } from "./mail/record.ts";
import { createMailSender, type MailSender } from "./mail/send.ts";
import { adminRoutes } from "./admin/routes.ts";
import { analyticsRoutes } from "./analytics/routes.ts";
import { projectRoutes } from "./projects/routes.ts";
import { exportRoutes } from "./export/routes.ts";
import { funnelRoutes } from "./funnels/routes.ts";
import { fillGoal, type GoalFill } from "./goals/rollup.ts";
import { runImport } from "./imports/job.ts";
import { importRoutes } from "./imports/routes.ts";
import { webflowRoutes } from "./webflow/routes.ts";
import { goalRoutes } from "./goals/routes.ts";
import { mcpRoutes } from "./mcp/routes.ts";
import { oauthRoutes } from "./oauth/routes.ts";
import { tokenRoutes } from "./tokens/routes.ts";
import { DEFAULT_APP_URL } from "./accounts/password-reset.ts";
import { billingOpenedAt } from "./billing/lifecycle.ts";
import { providerFrom, type BillingProvider } from "./billing/provider.ts";
import { billingRoutes } from "./billing/routes.ts";
import { loadStopped } from "./billing/stopped.ts";
import { siteRoutes } from "./site/routes.ts";
import { plugins } from "./plugins.ts";
import { createPluginContexts } from "./plugins/context.ts";
import { createPluginHost } from "./plugins/host.ts";
import type { ApiPluginEntry } from "./plugins/types.ts";

// One day. A session outliving that is a "why am I still signed in on a shared
// machine?" problem; a much shorter one is a "why do I keep signing in?"
// problem. @fastify/secure-session defaults to the same value.
const SESSION_TTL_SECONDS = 60 * 60 * 24;

// Browsers cap how long a preflight result may be reused. Chrome's ceiling is
// 7200s and it silently clamps anything larger, so asking for more buys
// nothing; Firefox's is 86400s. 7200 is therefore the largest value that is
// honoured everywhere rather than quietly trimmed. This matters because every
// uncached preflight is a full extra round trip on a write path that is meant
// to be cheap — an SDK flushing batches would otherwise pay OPTIONS + POST
// every time instead of once per browser session.
const PREFLIGHT_MAX_AGE_SECONDS = 7200;

export type AppOptions = {
    // Injected so tests can read what would have been emailed. Defaults to SMTP
    // when SMTP_URL is set and to the server log when it is not.
    sendMail?: MailSender;
    // Injected so tests prove a domain's DNS record without a network.
    // Defaults to the system resolver.
    resolveTxt?: ResolveTxt;
    // Injected so tests can read what the request log would say. Turns the
    // logger on even under Vitest, which otherwise runs without one.
    logStream?: NodeJS.WritableStream;
    // Injected so tests that create goals need not count 90 days of events in
    // the background. Defaults to the real fill (goals/rollup.ts).
    fillGoal?: GoalFill;
    // Injected so tests can fill the demo's queue without a crowd. Defaults to
    // the production limits (demo/gate.ts).
    demoGate?: DemoGate;
    // Injected so tests reach the collector's rate limit in a few events.
    // Defaults to 50 a second with bursts of 500.
    collectLimiter?: RateLimiter;
    // Each sending address's share of a project's rate. Defaults to SENDER_RATE.
    senderLimiter?: RateLimiter;
    // Injected so tests can decide which projects are paused. Defaults to this
    // month's paused accounts, loaded once a minute.
    pausedProjects?: PausedProjects;
    // Injected so tests decide which projects have stopped collecting. Defaults
    // to the accounts 30 days past their trial or subscription, loaded once a
    // minute.
    stoppedProjects?: PausedProjects;
    // Injected so tests choose the payment provider. Defaults to the one
    // BILLING_PROVIDER names, or none.
    billingProvider?: BillingProvider | null;
    // Injected so tests can have billing open without writing the one switch
    // every other test file reads. Defaults to BillingSettings.
    billingOpenedAt?: () => Promise<Date | null>;
    // Injected so tests answer for Google and Fathom and keep imports from
    // running. Defaults to the network and the real job (imports/job.ts).
    imports?: { fetch?: typeof fetch; run?: (importId: string) => Promise<void> };
    // Injected so tests answer for Webflow. Defaults to the network.
    webflow?: { fetch?: typeof fetch };
    // Injected so tests decide whether a self-hosted copy has a login yet: the
    // shared test database always has some. Defaults to asking the database.
    loginExists?: () => Promise<boolean>;
    // Injected so tests run with a plug-in of their own. Defaults to the list
    // this build ships (plugins.ts), which is empty in the public repository.
    plugins?: ApiPluginEntry[];
};

export function buildApp(options: AppOptions = {}) {
    // A self-hosted copy has no billing: nothing opens, nothing pauses or stops
    // collection, whatever its database says (edition.ts).
    const hosted = isHosted();
    const billingProvider = !hosted
        ? null
        : options.billingProvider === undefined
          ? providerFrom(process.env)
          : options.billingProvider;
    const openedAt = hosted ? (options.billingOpenedAt ?? billingOpenedAt) : async () => null;
    // Trimmed once, here, so every address built on it has a single slash.
    const appUrl = (process.env.APP_URL ?? DEFAULT_APP_URL).replace(/\/+$/, "");
    // Vitest sets NODE_ENV=test; skip the logger there so the run's real
    // signal isn't buried under request logs.
    const app = Fastify({
        logger:
            options.logStream || process.env.NODE_ENV !== "test"
                ? loggerOptions(options.logStream)
                : false,
    });
    // Filled by requireSession for a signed-in request (accounts/routes.ts).
    app.decorateRequest("loginLocale", null);

    // A collector accepts events from every customer's own site, and we do not
    // know their domains in advance — a customer can add one at any time without
    // telling us. So the origin allowlist is "any", deliberately.
    //
    // That is not a security hole, because the origin was never the credential.
    // The write key is, and it is public by design: it ships inside customers'
    // extensions and in page source, which is exactly why provision.ts documents
    // it as authorising writes only and never reads. An attacker can read a write
    // key out of any customer's page and post from curl, where CORS does not
    // apply at all — so an origin allowlist would stop no attack while breaking
    // every legitimate customer whose domain we had not been told about.
    //
    // Credentials are deliberately NOT enabled: the header is invalid alongside a
    // wildcard origin, and the collector uses no cookies or sessions — it
    // discards the IP once a country is resolved, so there is nothing for a
    // browser to attach.
    app.register(cors, {
        origin: true,
        // POST is the collect path; OPTIONS is the preflight itself. GET
        // /v1/uninstall is reached by a top-level browser navigation as the
        // extension is removed, not by a cross-origin fetch, so it needs no CORS
        // grant of its own.
        methods: ["POST", "OPTIONS"],
        // content-type is the entire reason a preflight happens here:
        // application/json is not a CORS-safelisted value, so the browser will not
        // send the batch until this header is explicitly allowed.
        allowedHeaders: ["content-type"],
        maxAge: PREFLIGHT_MAX_AGE_SECONDS,
    });

    // Registered before the routes that read it. httpOnly so page scripts can
    // never see it, sameSite lax so a cross-site form post cannot ride an
    // existing session, and secure only in production because local development
    // is plain HTTP and a secure cookie would simply never be sent.
    app.register(fastifySecureSession, {
        key: getSessionKey(),
        cookieName: "analyticstrend_session",
        cookie: {
            path: "/",
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            maxAge: SESSION_TTL_SECONDS,
        },
    });

    // Read once at start, as the session key is, so a deployment missing it
    // fails here rather than at someone's first sign-in.
    getTwoFactorKey();

    // One sender for every route, so a test that injects one sees all mail.
    // Wrapped once, here, so every route's email is recorded (mail/record.ts).
    const sendMail = recordingSender(options.sendMail ?? createMailSender(), app.log);

    // The plug-ins, reachable from every route as app.plugins. They are built
    // with the app, in the scope that serves their routes below, so a plug-in's
    // setup has finished before the server listens.
    const pluginContexts = createPluginContexts({ sendMail, appUrl, log: app.log });
    app.decorate(
        "plugins",
        createPluginHost(options.plugins ?? plugins, pluginContexts.contextFor, app.log),
    );
    app.addHook("onClose", async () => pluginContexts.close());

    app.get("/health", async () => ({ status: "ok" }));
    app.register(siteRoutes);

    app.register(collectRoutes, {
        limiter: options.collectLimiter ?? createRateLimiter(COLLECT_RATE),
        sender: options.senderLimiter ?? createRateLimiter(SENDER_RATE),
        paused:
            options.pausedProjects ??
            (hosted
                ? createPausedProjects({
                      onError: (error) =>
                          app.log.error({ err: error }, "paused projects not loaded"),
                  })
                : NEVER_PAUSED),
        stopped:
            options.stoppedProjects ??
            (hosted
                ? createPausedProjects({
                      load: async () => loadStopped(new Date(), await openedAt()),
                      onError: (error) =>
                          app.log.error({ err: error }, "stopped projects not loaded"),
                  })
                : NEVER_PAUSED),
        billingUrl: `${appUrl}/account/billing`,
    });
    app.register(accountRoutes, {
        sendMail,
        billingOpenedAt: openedAt,
        loginExists: options.loginExists,
    });
    app.register(twoFactorRoutes, { sendMail, appUrl });
    app.register(confirmationRoutes, { sendMail });
    app.register(membershipRoutes, { sendMail });
    app.register(usageRoutes);
    app.register(planRoutes);
    app.register(notificationRoutes);
    app.register(tokenRoutes);
    app.register(invitationRoutes, { sendMail });
    app.register(domainRoutes, { resolveTxt: options.resolveTxt ?? systemResolveTxt, sendMail });
    app.register(projectRoutes);
    app.register(goalRoutes, { fillGoal: options.fillGoal ?? fillGoal });
    app.register(importRoutes, {
        appUrl,
        fetch: options.imports?.fetch,
        run:
            options.imports?.run ??
            ((importId) =>
                runImport(importId, {
                    sendMail,
                    appUrl,
                    log: app.log,
                    fetch: options.imports?.fetch,
                })),
    });
    app.register(webflowRoutes, { appUrl, fetch: options.webflow?.fetch });
    app.register(oauthRoutes, { appUrl });
    app.register(mcpRoutes, { fillGoal: options.fillGoal ?? fillGoal, appUrl });
    app.register(funnelRoutes);
    app.register(exportRoutes);
    app.register(analyticsRoutes);
    app.register(demoRoutes, { gate: options.demoGate ?? createDemoGate() });
    app.register(adminRoutes, { sendMail, billingProvider, billingOpenedAt: openedAt });
    // analyticstrend.com is the only edition that charges.
    if (hosted) app.register(billingRoutes, { provider: billingProvider, openedAt, appUrl });
    // After the core's routes, in a scope of their own.
    app.register(async (scope) => {
        await app.plugins.ready();
        await app.plugins.routes(scope);
    });

    // A genuine 4xx keeps its own status and message; anything else is
    // reported generically and logged in full. Returning a blanket 500 for
    // client errors hides the cause from the only person who can fix it.
    app.setErrorHandler((error: FastifyError, request, reply) => {
        request.log.error({ err: error, statusCode: error.statusCode }, "request error");
        const statusCode = error.statusCode && error.statusCode < 500 ? error.statusCode : 500;
        reply.code(statusCode).send({
            error: statusCode < 500 ? error.message : "Internal Server Error",
        });
    });

    // Fastify's own 404 logs "Route GET:<the whole URL> not found", query string
    // and all. The request line the logger writes anyway already says a request
    // came in, masked; the 404 has nothing to add but what must not be logged.
    app.setNotFoundHandler((request, reply) => {
        reply.code(404).send({ error: t(requestLocale(request), "notFound") });
    });

    return app;
}
