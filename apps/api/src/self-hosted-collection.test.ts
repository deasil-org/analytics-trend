import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.ts";
import { prisma } from "./db.ts";
import { runReturnEmails } from "./notifications/run.ts";
import { monthStart } from "./plans/usage.ts";
import { provisionProject } from "./provision.ts";

// A self-hosted copy never pauses, stops or removes anyone's data, even when
// its database came from the hosted edition with plans, lapsed trials and a
// pause in it. The same account on analyticstrend.com is refused, which is what
// proves the self-hosted answer is the edition's doing.

const ACCOUNT = "vitest-self-hosted-collection";
const DAY = 86_400_000;
let accountId = "";
let projectId = "";
let writeKey = "";

function withEdition<T>(edition: string, build: () => T): T {
    const saved = process.env.EDITION;
    process.env.EDITION = edition;
    try {
        return build();
    } finally {
        process.env.EDITION = saved;
    }
}

// Billing open since 1970: every lapsed account would be stopped on the hosted edition.
const opened = async () => new Date(0);
const hostedApp = withEdition("hosted", () =>
    buildApp({ sendMail: async () => "sent", billingOpenedAt: opened }),
);
const selfHostedApp = withEdition("", () =>
    buildApp({ sendMail: async () => "sent", billingOpenedAt: opened }),
);

const batch = (app: ReturnType<typeof buildApp>) =>
    app.inject({
        method: "POST",
        url: "/v1/collect",
        headers: { "content-type": "application/json" },
        payload: {
            writeKey,
            client: "web",
            clientVersion: "0.6.1",
            anonymousId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            events: [{ name: "signup", ts: new Date().toISOString() }],
        },
    });

beforeAll(async () => {
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    ({ accountId, projectId, writeKey } = await provisionProject(ACCOUNT, "dump", "web"));
    const longAgo = new Date(Date.now() - 70 * DAY);
    await prisma.account.update({
        where: { id: accountId },
        data: {
            plan: "starter",
            pausedFor: monthStart(new Date()),
            trialEndsAt: longAgo,
            lapsedAt: longAgo,
            billingStatus: "ended",
        },
    });
});

afterEach(() => {
    process.env.EDITION = "hosted";
});

afterAll(async () => {
    await prisma.userDay.deleteMany({ where: { projectId } });
    await prisma.event.deleteMany({ where: { projectId } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
    await hostedApp.close();
    await selfHostedApp.close();
});

describe("a hosted dump on a self-hosted copy", () => {
    it("is refused on the hosted edition", async () => {
        expect((await batch(hostedApp)).statusCode).not.toBe(202);
    });

    it("a hosted dump collects and keeps everything", async () => {
        const response = await batch(selfHostedApp);
        expect(response.statusCode).toBe(202);
        expect(await prisma.event.count({ where: { projectId } })).toBe(1);

        process.env.EDITION = "";
        const mail: string[] = [];
        await runReturnEmails({
            now: new Date(),
            sendMail: async (message) => {
                mail.push(message.to);
                return "sent";
            },
            appUrl: "https://analytics.example.org",
            log: { error: () => {} },
        });
        expect(mail).toEqual([]);
        expect(await prisma.event.count({ where: { projectId } })).toBe(1);
        const account = await prisma.account.findUniqueOrThrow({ where: { id: accountId } });
        expect(account.dataRemovedAt).toBeNull();
    });
});

describe("the hourly jobs", () => {
    const spies = () => ({
        usage: vi.fn(async () => {}),
        lifecycle: vi.fn(async () => {}),
        reports: vi.fn(async () => {}),
        alerts: vi.fn(async () => {}),
        spikes: vi.fn(async () => {}),
    });
    const input = {
        now: new Date(),
        sendMail: async () => "sent" as const,
        appUrl: "https://analytics.example.org",
        log: { error: () => {} },
    };

    it("skip the usage check and the lifecycle on a self-hosted copy", async () => {
        process.env.EDITION = "";
        const jobs = spies();
        await runReturnEmails({ ...input, jobs });
        expect(jobs.usage).not.toHaveBeenCalled();
        expect(jobs.lifecycle).not.toHaveBeenCalled();
        expect(jobs.reports).toHaveBeenCalledOnce();
        expect(jobs.alerts).toHaveBeenCalledOnce();
        expect(jobs.spikes).toHaveBeenCalledOnce();
    });

    it("run all five on analyticstrend.com", async () => {
        const jobs = spies();
        await runReturnEmails({ ...input, jobs });
        for (const job of Object.values(jobs)) expect(job).toHaveBeenCalledOnce();
    });
});
