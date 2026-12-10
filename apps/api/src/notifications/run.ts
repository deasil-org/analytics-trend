import type { MailSender } from "../mail/send.ts";
import { EMPTY_HOST, type PluginHost } from "../plugins/host.ts";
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

// The jobs that read the rollup's totals, run each hour after it: the weekly
// reports and the no-events alerts, then the traffic-spike alerts, then the
// plug-ins' own hour. Each job is caught on its own: one failing must not keep
// another from running.
export async function runReturnEmails(
    input: JobInput & {
        jobs?: { reports: Job; alerts: Job; spikes: Job };
        // The plug-ins' own hour, after the core's jobs. Each plug-in's
        // failure stays its own (plugins/host.ts).
        plugins?: PluginHost;
    },
): Promise<void> {
    const {
        jobs = {
            reports: sendWeeklyReports,
            alerts: checkSilences,
            spikes: checkSpikes,
        },
        plugins = EMPTY_HOST,
        ...job
    } = input;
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
