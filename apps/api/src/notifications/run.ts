import { runLifecycle } from "../billing/job.ts";
import { isHosted } from "../edition.ts";
import type { MailSender } from "../mail/send.ts";
import { EMPTY_HOST, type PluginHost } from "../plugins/host.ts";
import { checkUsage } from "../plans/usage-check.ts";
import { checkSilences } from "./no-events.ts";
import { checkSpikes } from "./spike.ts";
import { sendWeeklyReports } from "./weekly-report.ts";

type JobInput = {
    now: Date;
    sendMail: MailSender;
    appUrl: string;
    log: { error: (details: object, message: string) => void };
};

type Job = (input: JobInput) => Promise<void>;

// The jobs that read the rollup's totals, run each hour after it: the usage
// check first, since a pause is the one that stops collection, then the billing lifecycle, then the weekly
// reports and the no-events alerts, then the
// traffic-spike alerts. Each job is
// caught on its own: one failing must not keep another from running.
export async function runReturnEmails(
    input: JobInput & {
        jobs?: { usage: Job; lifecycle: Job; reports: Job; alerts: Job; spikes: Job };
        // The plug-ins' own hour, after the core's jobs. Each plug-in's
        // failure stays its own (plugins/host.ts).
        plugins?: PluginHost;
    },
): Promise<void> {
    const {
        jobs = {
            usage: checkUsage,
            lifecycle: runLifecycle,
            reports: sendWeeklyReports,
            alerts: checkSilences,
            spikes: checkSpikes,
        },
        plugins = EMPTY_HOST,
        ...job
    } = input;
    // Plans and the lifecycle are analyticstrend.com's: a self-hosted copy never
    // warns about a limit, pauses, or removes anyone's data.
    if (isHosted()) {
        await jobs
            .usage(job)
            .catch((error: unknown) => job.log.error({ err: error }, "usage check failed"));
        await jobs
            .lifecycle(job)
            .catch((error: unknown) => job.log.error({ err: error }, "billing lifecycle failed"));
    }
    await jobs
        .reports(job)
        .catch((error: unknown) => job.log.error({ err: error }, "weekly reports failed"));
    await jobs
        .alerts(job)
        .catch((error: unknown) => job.log.error({ err: error }, "no-events alerts failed"));
    await jobs
        .spikes(job)
        .catch((error: unknown) => job.log.error({ err: error }, "traffic-spike alerts failed"));
    await plugins.hourly(job.now);
}
