import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { checkSpikes, isSpike, SPIKE_FLOOR } from "./spike.ts";

// An email the day a project's visitors reach twice its usual day, and at
// least 100.

const DOMAIN = "@spike.test";
const ACCOUNT = "vitest-spike";
const APP_URL = "https://app.test";
const NOW = new Date("2026-10-28T15:00:00Z");
const TODAY = new Date("2026-10-28T00:00:00Z");
const DAY = 86_400_000;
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
// A project with `perDay` visitors on each of the `days` days before today,
// and `today` so far, the first ten of today's from a newsletter.
async function seed(options: { perDay: number; days: number; today: number; kind?: string }) {
    const account = await prisma.account.create({ data: { name: `${ACCOUNT}-${++sequence}` } });
    const project = await prisma.project.create({
        data: {
            name: "Recipe Box",
            kind: options.kind ?? "web",
            writeKey: `wk_spike_${account.id}`,
            accountId: account.id,
        },
    });
    const rows = [];
    for (let back = 1; back <= options.days; back += 1) {
        for (let index = 0; index < options.perDay; index += 1) {
            rows.push({
                projectId: project.id,
                anonymousId: `old-${back}-${index}`,
                day: new Date(TODAY.getTime() - back * DAY),
            });
        }
    }
    for (let index = 0; index < options.today; index += 1) {
        rows.push({
            projectId: project.id,
            anonymousId: `new-${index}`,
            day: TODAY,
            ...(index < 10
                ? { source: "Newsletter", channel: "Email", entryPath: "/autumn" }
                : { source: "Google", channel: "Organic Search", entryPath: "/" }),
        });
    }
    await prisma.userDay.createMany({ data: rows });
    // listed: the project is on a Read or Write member's list, as it is by default.
    const member = (
        name: string,
        role: string,
        data: { spikeAlert?: boolean; listed?: boolean } = {},
    ) =>
        prisma.user.create({
            data: {
                email: `${name}-${sequence}${DOMAIN}`,
                passwordHash: "x",
                emailConfirmedAt: new Date("2026-09-01T00:00:00Z"),
                memberships: {
                    create: {
                        accountId: account.id,
                        role,
                        spikeAlert: data.spikeAlert ?? null,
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
const run = (sendMail: ReturnType<typeof mailbox>["sendMail"], now = NOW) =>
    checkSpikes({ now, sendMail, appUrl: APP_URL, log });

describe("isSpike", () => {
    it("needs twice the usual day, at least the floor, and a week of history", () => {
        expect(SPIKE_FLOOR).toBe(100);
        expect(isSpike({ today: 200, average: 100, historyDays: 28 })).toBe(true);
        expect(isSpike({ today: 199, average: 100, historyDays: 28 })).toBe(false);
        expect(isSpike({ today: 90, average: 10, historyDays: 28 })).toBe(false);
        expect(isSpike({ today: 500, average: 100, historyDays: 6 })).toBe(false);
    });
});

describe("checkSpikes", () => {
    it("alerts once a day, to Admin and Write members whose alert is on", async () => {
        const { member } = await seed({ perDay: 50, days: 28, today: 120 });
        const admin = await member("admin", "admin");
        const writer = await member("writer", "write");
        await member("reader", "read");
        await member("optedout", "admin", { spikeAlert: false });
        const reading = await member("keen", "read", { spikeAlert: true });

        const { sent, sendMail } = mailbox();
        await run(sendMail);
        expect(
            mine(sent)
                .map((mail) => mail.to)
                .sort(),
        ).toEqual([admin.email, reading.email, writer.email].sort());
        const [mail] = mine(sent);
        expect(mail).toMatchObject({
            kind: "traffic-spike",
            subject: "Recipe Box has 120 visitors today, 2.4 times its usual day",
        });
        expect(mail!.text).toContain("Newsletter: 10");
        expect(mail!.text).toContain("/autumn: 10");
        expect(mail!.headers?.["List-Unsubscribe"]).toBeTruthy();

        await run(sendMail, new Date(NOW.getTime() + 3_600_000));
        expect(mine(sent)).toHaveLength(3);
    });

    it("says nothing on an ordinary day, under the floor, or for a project too young to have a usual day", async () => {
        const ordinary = await seed({ perDay: 100, days: 28, today: 150 });
        await ordinary.member("a", "admin");
        const small = await seed({ perDay: 10, days: 28, today: 60 });
        await small.member("b", "admin");
        const young = await seed({ perDay: 10, days: 5, today: 300 });
        await young.member("c", "admin");

        const { sent, sendMail } = mailbox();
        await run(sendMail);
        expect(mine(sent)).toEqual([]);
    });

    it("counts users for an extension, without a website's sources", async () => {
        const { member } = await seed({ perDay: 50, days: 28, today: 120, kind: "extension" });
        await member("admin", "admin");
        const { sent, sendMail } = mailbox();
        await run(sendMail);
        expect(mine(sent)[0]?.subject).toBe(
            "Recipe Box has 120 users today, 2.4 times its usual day",
        );
        expect(mine(sent)[0]?.text).not.toContain("Newsletter");
    });
});

describe("a member's projects", () => {
    it("the spike alert reaches only members who can see the project", async () => {
        const { member } = await seed({ perDay: 50, days: 28, today: 120 });
        const admin = await member("admin", "admin");
        const writer = await member("writer", "write");
        await member("elsewhere", "write", { listed: false });
        const { sent, sendMail } = mailbox();

        await run(sendMail);

        expect(
            mine(sent)
                .map((mail) => mail.to)
                .sort(),
        ).toEqual([admin.email, writer.email].sort());
    });
});
