import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { checkSilences, isSilent } from "./no-events.ts";

// An email when a project that was receiving events stops for 24 hours, and
// another when events arrive again.

const DOMAIN = "@silence.test";
const ACCOUNT = "vitest-silence";
const APP_URL = "https://app.test";
const NOW = new Date("2026-10-07T12:00:00Z");
const HOUR = 3_600_000;
const log = { error: vi.fn() };

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await prisma.$disconnect();
});

let sequence = 0;
async function seed(options: { lastReceivedAt: Date; activeDays: number; timeZone?: string }) {
    const account = await prisma.account.create({
        data: { name: `${ACCOUNT}-${++sequence}`, timeZone: options.timeZone ?? "UTC" },
    });
    const project = await prisma.project.create({
        data: {
            name: "My Extension",
            kind: "extension",
            writeKey: `wk_silence_${account.id}`,
            accountId: account.id,
            lastReceivedAt: options.lastReceivedAt,
        },
    });
    const lastDay = Date.UTC(
        options.lastReceivedAt.getUTCFullYear(),
        options.lastReceivedAt.getUTCMonth(),
        options.lastReceivedAt.getUTCDate(),
    );
    await prisma.dailyEventCount.createMany({
        data: Array.from({ length: options.activeDays }, (_, index) => ({
            projectId: project.id,
            day: new Date(lastDay - (index + 1) * 86_400_000),
            name: "extension_started",
            count: 10,
        })),
    });
    const member = (
        name: string,
        role: string,
        // listed: the project is on a Read or Write member's list, as it is by default.
        data: { noEventsAlert?: boolean; confirmed?: boolean; listed?: boolean } = {},
    ) =>
        prisma.user.create({
            data: {
                email: `${name}-${sequence}${DOMAIN}`,
                passwordHash: "x",
                emailConfirmedAt:
                    data.confirmed === false ? null : new Date("2026-09-01T00:00:00Z"),
                memberships: {
                    create: {
                        accountId: account.id,
                        role,
                        noEventsAlert: data.noEventsAlert ?? null,
                        ...(role !== "admin" && data.listed !== false
                            ? { projects: { create: { projectId: project.id } } }
                            : {}),
                    },
                },
            },
        });
    return { account, project, member };
}

function mailbox() {
    const sent: Mail[] = [];
    return { sent, sendMail: vi.fn(async (mail: Mail) => (sent.push(mail), "sent" as const)) };
}
const mine = (sent: Mail[]) => sent.filter((mail) => mail.to.endsWith(DOMAIN));

describe("isSilent", () => {
    it("needs more than 24 hours without events, after events on 2 of the 7 days before", () => {
        const old = new Date(NOW.getTime() - 25 * HOUR);
        expect(isSilent(old, 2, NOW)).toBe(true);
        expect(isSilent(old, 1, NOW)).toBe(false);
        expect(isSilent(new Date(NOW.getTime() - 23 * HOUR), 7, NOW)).toBe(false);
        expect(isSilent(null, 7, NOW)).toBe(false);
    });
});

describe("checkSilences", () => {
    it("alerts once, to the members whose alert is on and whose address is confirmed", async () => {
        const { project, member } = await seed({
            lastReceivedAt: new Date("2026-10-06T09:15:00Z"),
            activeDays: 3,
            timeZone: "America/Toronto",
        });
        const admin = await member("admin", "admin");
        const writer = await member("writer", "write");
        await member("reader", "read");
        await member("optedout", "admin", { noEventsAlert: false });
        await member("unconfirmed", "admin", { confirmed: false });
        const readerIn = await member("readerin", "read", { noEventsAlert: true });
        const { sent, sendMail } = mailbox();

        await checkSilences({ now: NOW, sendMail, appUrl: APP_URL, log });

        expect(
            mine(sent)
                .map((mail) => mail.to)
                .sort(),
        ).toEqual([admin.email, readerIn.email, writer.email].sort());
        const mail = mine(sent)[0]!;
        expect(mail).toMatchObject({
            kind: "no-events",
            subject: "No events from My Extension for 24 hours",
        });
        expect(mail.text).toContain("Oct 6, 2026, 5:15 AM EDT");
        expect(mail.text).toContain(`${APP_URL}/projects/${project.id}/events`);
        expect(mail.text).toMatch(new RegExp(`${APP_URL}/unsubscribe/[\\w-]{60,}\\n`));
        expect(mail.headers).toMatchObject({
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        });

        const again = mailbox();
        await checkSilences({
            now: new Date(NOW.getTime() + HOUR),
            sendMail: again.sendMail,
            appUrl: APP_URL,
            log,
        });
        expect(mine(again.sent)).toEqual([]);
    });

    it("stays quiet for a project with events on only 1 of the 7 days before", async () => {
        const { member } = await seed({
            lastReceivedAt: new Date("2026-10-06T09:00:00Z"),
            activeDays: 1,
        });
        await member("admin", "admin");
        const { sent, sendMail } = mailbox();
        await checkSilences({ now: NOW, sendMail, appUrl: APP_URL, log });
        expect(mine(sent)).toEqual([]);
    });

    it("says when events arrive again, and how long the silence lasted", async () => {
        const { project, member } = await seed({
            lastReceivedAt: new Date("2026-10-06T09:00:00Z"),
            activeDays: 3,
        });
        const admin = await member("admin", "admin");
        await checkSilences({ now: NOW, sendMail: mailbox().sendMail, appUrl: APP_URL, log });
        await prisma.project.update({
            where: { id: project.id },
            data: { lastReceivedAt: new Date("2026-10-08T12:00:00Z") },
        });

        const { sent, sendMail } = mailbox();
        await checkSilences({
            now: new Date("2026-10-08T12:30:00Z"),
            sendMail,
            appUrl: APP_URL,
            log,
        });

        expect(mine(sent).map((mail) => mail.to)).toEqual([admin.email]);
        expect(mine(sent)[0]).toMatchObject({
            kind: "events-resumed",
            subject: "Events are arriving again for My Extension",
        });
        expect(mine(sent)[0]!.text).toContain("2 days and 3 hours");
        expect(
            await prisma.projectSilence.findFirst({ where: { projectId: project.id } }),
        ).toMatchObject({ recoveredAt: new Date("2026-10-08T12:30:00Z") });
    });

    it("alerts again for a new silence after a recovery", async () => {
        const { project, member } = await seed({
            lastReceivedAt: new Date("2026-10-06T09:00:00Z"),
            activeDays: 3,
        });
        await member("admin", "admin");
        await checkSilences({ now: NOW, sendMail: mailbox().sendMail, appUrl: APP_URL, log });
        await prisma.project.update({
            where: { id: project.id },
            data: { lastReceivedAt: new Date("2026-10-08T12:00:00Z") },
        });
        await checkSilences({
            now: new Date("2026-10-08T12:30:00Z"),
            sendMail: mailbox().sendMail,
            appUrl: APP_URL,
            log,
        });
        await prisma.dailyEventCount.createMany({
            data: [
                {
                    projectId: project.id,
                    day: new Date("2026-10-07T00:00:00Z"),
                    name: "extension_started",
                    count: 3,
                },
                {
                    projectId: project.id,
                    day: new Date("2026-10-06T00:00:00Z"),
                    name: "extension_started",
                    count: 3,
                },
            ],
            skipDuplicates: true,
        });

        const { sent, sendMail } = mailbox();
        await checkSilences({
            now: new Date("2026-10-09T13:00:00Z"),
            sendMail,
            appUrl: APP_URL,
            log,
        });
        expect(mine(sent).map((mail) => mail.kind)).toEqual(["no-events"]);
    });

    it("never alerts a project that has not received anything since this shipped", async () => {
        const { project, member } = await seed({
            lastReceivedAt: new Date("2026-10-06T09:00:00Z"),
            activeDays: 3,
        });
        await prisma.project.update({ where: { id: project.id }, data: { lastReceivedAt: null } });
        await member("admin", "admin");
        const { sent, sendMail } = mailbox();
        await checkSilences({ now: NOW, sendMail, appUrl: APP_URL, log });
        expect(mine(sent)).toEqual([]);
    });
});

describe("a member's projects", () => {
    it("the no-events alert reaches only members who can see the project", async () => {
        const { member } = await seed({
            lastReceivedAt: new Date("2026-10-06T09:15:00Z"),
            activeDays: 3,
        });
        const admin = await member("admin", "admin");
        const writer = await member("writer", "write");
        await member("elsewhere", "write", { listed: false });
        const { sent, sendMail } = mailbox();

        await checkSilences({ now: NOW, sendMail, appUrl: APP_URL, log });

        expect(
            mine(sent)
                .map((mail) => mail.to)
                .sort(),
        ).toEqual([admin.email, writer.email].sort());
    });
});
