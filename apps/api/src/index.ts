import { DEFAULT_APP_URL } from "./accounts/password-reset.ts";
import { runRollup } from "./analytics/rollup.ts";
import { buildApp } from "./app.ts";
import { prisma } from "./db.ts";
import { fillDemoIfOn } from "./demo/fill.ts";
import { fillUnfilledGoals } from "./goals/rollup.ts";
import { resumeImports } from "./imports/job.ts";
import { commandMail } from "./mail/transport.ts";
import { runReturnEmails } from "./notifications/run.ts";
import { checkWebflowAccess } from "./webflow/sweep.ts";
import { editionOf } from "./edition.ts";
import { anyLogin, ensureSetupCode, setupCodeMessage } from "./accounts/invites.ts";
import { startupProblems } from "./startup-checks.ts";

// A configuration that would bill nobody on analyticstrend.com, or make a
// self-hosted copy speak as us, stops here, before anything listens.
const problems = startupProblems(process.env);
if (problems.length > 0) {
    for (const problem of problems) console.error(problem);
    process.exit(1);
}

const app = buildApp();
const PORT = Number(process.env.PORT) || 8000;
const ROLLUP_INTERVAL_MS = 60 * 60 * 1000;

// A failed rollup must never take the collector down with it: ingestion is
// the part customers cannot retry, and the next run recomputes the same days
// from raw events anyway.
// Its own recorded sender, as the app's routes have, so these emails appear
// in the operator's email record too.
// A transport a plug-in provides gets a small pool of its own here, closed with the app.
const mail = commandMail({});
const sendMail = mail.sendMail;
app.addHook("onClose", async () => mail.close());
const appUrl = process.env.APP_URL ?? DEFAULT_APP_URL;

// Imports queued, or cut short by a restart, start or resume.
// Not part of the chain below: an import can run for hours and must never
// hold up the rollup.
function triggerImports(): void {
    resumeImports({ sendMail, appUrl, log: app.log }).catch((error: unknown) =>
        app.log.error({ err: error }, "import resume failed"),
    );
}

// The Webflow access we hold: deleted once Webflow refuses it (privacy promise 1.17).
function triggerWebflowCheck(): void {
    checkWebflowAccess()
        .then((counts) => {
            if (counts.dropped || counts.refused || counts.unanswered)
                app.log.info({ webflow: counts }, "webflow access checked");
        })
        .catch((error: unknown) => app.log.error({ err: error }, "webflow check failed"));
}

function triggerRollup(): void {
    triggerImports();
    triggerWebflowCheck();
    // The reports read the totals the rollup writes, so they run after it, and
    // after a failed rollup too: the alert must still go out.
    // The demo's made-up hour first, so the rollup counts it; a demo failure never holds up the real rollup.
    fillDemoIfOn()
        .catch((error: unknown) => app.log.error({ err: error }, "demo fill failed"))
        .then(() => runRollup())
        .catch((error: unknown) => app.log.error({ err: error }, "rollup failed"))
        // Goals whose fill a restart cut short.
        .then(() => fillUnfilledGoals())
        .catch((error: unknown) => app.log.error({ err: error }, "goal fill failed"))
        .then(() =>
            runReturnEmails({
                now: new Date(),
                sendMail,
                appUrl,
                log: app.log,
                plugins: app.plugins,
            }),
        )
        .catch((error: unknown) => app.log.error({ err: error }, "return emails failed"));
}

app.listen({ port: PORT, host: "0.0.0.0" }, (err) => {
    if (err) {
        app.log.error(err);
        process.exit(1);
    }

    app.log.info({ edition: editionOf() }, `edition: ${editionOf()}`);
    // A fresh self-hosted copy: the only way in is the code printed here.
    ensureSetupCode(anyLogin)
        .then((code) => {
            if (code) app.log.info(setupCodeMessage(appUrl, code));
        })
        .catch((error: unknown) => app.log.error({ err: error }, "setup code not made"));

    // Run once at startup as well as on the interval. Without this, a freshly
    // started collector has no DailyEventCount rows until the first hour
    // elapses, so getTopEvents — which reads only that table — returns nothing
    // while events are visibly arriving. runRollup recomputes rather than
    // accumulates, so the extra run is harmless by design.
    triggerRollup();
});

// In-process hourly scheduling is enough at this scale and keeps deployment to
// a single container. Because runRollup recomputes rather than accumulates, a
// missed or doubled run is harmless.
const rollupTimer = setInterval(triggerRollup, ROLLUP_INTERVAL_MS);

// A container stop sends SIGTERM. Without this handler, Node exits with
// in-flight collector requests still open — which for an analytics collector
// means silently dropping a customer's events at exactly the moment a deploy
// happens. app.close() stops accepting new connections and lets the requests
// already in the handler finish before Prisma's pool goes away.
let shuttingDown = false;

async function shutdown(signal: NodeJS.Signals): Promise<void> {
    if (shuttingDown) return;
    shuttingDown = true;

    app.log.info({ signal }, "shutting down");
    clearInterval(rollupTimer);

    try {
        await app.close();
        await prisma.$disconnect();
    } catch (error: unknown) {
        app.log.error({ err: error }, "error during shutdown");
        process.exit(1);
    }

    process.exit(0);
}

for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.on(signal, () => {
        void shutdown(signal);
    });
}
