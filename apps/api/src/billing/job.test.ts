import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { applyEvent } from "./apply.ts";
import { runLifecycle } from "./job.ts";
import { addDays } from "./lifecycle.ts";

// The hourly lifecycle: each email on its day and once, the
// data removed at day 60 with the projects kept, and nothing while billing is
// off. Billing's opening is injected, never written: other files read it.

const DOMAIN = "@billing-job.test";
const PREFIX = "vitest-billing-job";
const OPENED = new Date("2026-11-01T00:00:00Z");
const TRIAL_END = new Date("2027-02-01T00:00:00Z");
let outbox: Mail[] = [];

const run = (now: Date, openedAt: Date | null = OPENED) =>
    runLifecycle({
        now,
        openedAt,
        appUrl: "https://app.test",
        log: { error: () => {} },
        sendMail: async (mail) => {
            if (mail.to.endsWith(DOMAIN)) outbox.push(mail);
            return "sent";
        },
    });
const sent = (to: string) => outbox.filter((mail) => mail.to === to).map((mail) => mail.subject);
const at = (days: number) => addDays(TRIAL_END, days);

async function account(tag: string, options: { collected?: boolean; demo?: boolean } = {}) {
    const created = await prisma.account.create({
        data: { name: `${PREFIX}-${tag}`, trialEndsAt: TRIAL_END },
    });
    await prisma.user.create({
        data: {
            email: `${tag}${DOMAIN}`,
            passwordHash: "x",
            emailConfirmedAt: new Date(),
            memberships: { create: { accountId: created.id, role: "admin" } },
        },
    });
    const project = await prisma.project.create({
        data: {
            name: "site",
            kind: "web",
            writeKey: `wk_${randomUUID()}`,
            accountId: created.id,
            isDemo: options.demo ?? false,
        },
    });
    if (options.collected !== false) {
        await prisma.dailyEventCount.create({
            data: {
                projectId: project.id,
                day: new Date("2027-01-10T00:00:00Z"),
                name: "signup",
                count: 40,
            },
        });
        await prisma.event.create({
            data: {
                projectId: project.id,
                name: "signup",
                anonymousId: "a",
                client: "web",
                clientVersion: "test",
                ts: new Date("2027-01-10T10:00:00Z"),
            },
        });
    }
    await prisma.goal.create({
        data: { projectId: project.id, name: "Signed up", kind: "event", eventName: "signup" },
    });
    return { id: created.id, email: `${tag}${DOMAIN}`, projectId: project.id };
}

async function clean() {
    const projects = await prisma.project.findMany({
        where: { account: { name: { startsWith: PREFIX } } },
        select: { id: true },
    });
    await prisma.dailyEventCount.deleteMany({
        where: { projectId: { in: projects.map((project) => project.id) } },
    });
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: PREFIX } } });
}

beforeEach(async () => {
    outbox = [];
    await clean();
});
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

describe("runLifecycle", () => {
    it("reminds 14 and 3 days before the trial ends, once each", async () => {
        const { email } = await account("reminders");
        await run(at(-14));
        await run(at(-13));
        await run(at(-3));
        expect(sent(email)).toEqual([
            `${PREFIX}-reminders's free trial ends on February 1, 2027`,
            `${PREFIX}-reminders's free trial ends on February 1, 2027`,
        ]);
    });

    it("marks the lapse at the trial's end, and says so once", async () => {
        const { id, email } = await account("ended");
        await run(at(0));
        await run(at(1));
        expect((await prisma.account.findUniqueOrThrow({ where: { id } })).lapsedAt).toEqual(
            TRIAL_END,
        );
        expect(sent(email)).toEqual([`${PREFIX}-ended's free trial has ended`]);
    });

    it("tells admins when collection stops, and warns before the data goes", async () => {
        const { email } = await account("stops");
        await run(at(0));
        outbox = [];
        await run(at(30));
        await run(at(31));
        await run(at(53));
        expect(sent(email)).toEqual([
            `${PREFIX}-stops has stopped collecting events`,
            `${PREFIX}-stops's data will be removed on April 2, 2027`,
        ]);
    });

    it("removes the data at day 60 and keeps the project, its key and its goal, once", async () => {
        const { id, email, projectId } = await account("removed");
        const before = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });
        await run(at(0));
        outbox = [];
        await run(at(60));
        await run(at(61));
        expect(await prisma.event.count({ where: { projectId } })).toBe(0);
        expect(await prisma.dailyEventCount.count({ where: { projectId } })).toBe(0);
        expect(
            (await prisma.project.findUniqueOrThrow({ where: { id: projectId } })).writeKey,
        ).toBe(before.writeKey);
        expect(await prisma.goal.count({ where: { projectId } })).toBe(1);
        expect(
            (await prisma.account.findUniqueOrThrow({ where: { id } })).dataRemovedAt,
        ).not.toBeNull();
        expect(sent(email)).toEqual([`${PREFIX}-removed's data has been removed`]);
    });

    it("sends no stop, warning or removal email to an account that never collected anything", async () => {
        const { email } = await account("empty", { collected: false });
        for (const day of [0, 30, 53, 60]) await run(at(day));
        expect(sent(email)).toEqual([`${PREFIX}-empty's free trial has ended`]);
    });

    it("welcomes back an account still sending, at most once in 30 days", async () => {
        const { id, email } = await account("welcome");
        await run(at(0));
        await run(at(30));
        outbox = [];
        await prisma.account.update({ where: { id }, data: { refusedAt: at(31) } });
        await run(at(31));
        await prisma.account.update({ where: { id }, data: { refusedAt: at(40) } });
        await run(at(40));
        await prisma.account.update({ where: { id }, data: { refusedAt: at(62) } });
        await run(at(62));
        expect(sent(email).filter((subject) => subject.includes("still sending"))).toHaveLength(2);
    });

    it("starts over after a payment and a second lapse, under new keys", async () => {
        const { id, email } = await account("again");
        await run(at(0));
        await run(at(30));
        await applyEvent({
            id: randomUUID(),
            accountId: id,
            type: "subscription.active",
            plan: "starter",
            interval: "month",
            currency: "usd",
            renewsAt: at(61),
            customerId: `cus_${id}`,
            subscriptionId: "sub",
        });
        const endedAt = at(90);
        await applyEvent({ id: randomUUID(), accountId: id, type: "subscription.ended", endedAt });
        outbox = [];
        await run(addDays(endedAt, 30));
        expect(sent(email)).toEqual([`${PREFIX}-again has stopped collecting events`]);
    });

    it("tells admins once when a payment fails", async () => {
        const { id, email } = await account("past-due");
        await prisma.account.update({
            where: { id },
            data: { plan: "growth", billingStatus: "past_due", renewsAt: at(10) },
        });
        await run(at(5));
        await run(at(6));
        expect(sent(email)).toEqual([`A payment for ${PREFIX}-past-due did not go through`]);
    });

    it("does nothing while billing is off, and never touches a demo account", async () => {
        const off = await account("off");
        const demo = await account("demo", { demo: true });
        await run(at(61), null);
        expect(sent(off.email)).toEqual([]);
        await run(at(61));
        expect(sent(demo.email)).toEqual([]);
        expect(await prisma.event.count({ where: { projectId: demo.projectId } })).toBe(1);
    });
});
