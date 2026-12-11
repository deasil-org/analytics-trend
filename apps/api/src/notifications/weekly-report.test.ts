import { render } from "@react-email/render";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { runRollup } from "../analytics/rollup.ts";
import { hashPassword } from "../accounts/auth.ts";
import { buildApp } from "../app.ts";
import { prisma } from "../db.ts";
import type { Mail } from "../mail/send.ts";
import { translator } from "../i18n/locale.ts";
import {
    buildAccountReport,
    reportDue,
    reportWeek,
    sendWeeklyReports,
    weeklyReportMail,
} from "./weekly-report.ts";
import { injectSignIn } from "../two-factor/test-sign-in.ts";

// A Monday summary of each project, for members who turn it on.

const DOMAIN = "@weekly.test";
const ACCOUNT = "vitest-weekly";
const PASSWORD = "a-long-enough-password";
const APP_URL = "https://app.test";
// Monday October 5, 2026, 12:00 UTC: the report week is September 28 to 4 October.
const NOW = new Date("2026-10-05T12:00:00Z");
const log = { error: vi.fn() };
const apps: ReturnType<typeof buildApp>[] = [];

async function clean() {
    await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN } } });
    await prisma.account.deleteMany({ where: { name: { startsWith: ACCOUNT } } });
}
beforeEach(clean);
afterAll(async () => {
    await clean();
    await Promise.all(apps.map((app) => app.close()));
    await prisma.$disconnect();
});

let sequence = 0;
async function seed(options: { timeZone?: string } = {}) {
    const account = await prisma.account.create({
        data: { name: `${ACCOUNT}-${++sequence}`, timeZone: options.timeZone ?? "UTC" },
    });
    const site = await prisma.project.create({
        data: {
            name: "My Site",
            kind: "web",
            writeKey: `wk_weekly_site_${account.id}`,
            accountId: account.id,
            createdAt: new Date("2026-09-01T00:00:00Z"),
        },
    });
    const extension = await prisma.project.create({
        data: {
            name: "My Extension",
            kind: "extension",
            writeKey: `wk_weekly_ext_${account.id}`,
            accountId: account.id,
            createdAt: new Date("2026-09-02T00:00:00Z"),
        },
    });
    const member = (
        name: string,
        data: { weeklyReport?: boolean; confirmed?: boolean; role?: string; locale?: string },
    ) =>
        prisma.user.create({
            data: {
                email: `${name}-${sequence}${DOMAIN}`,
                passwordHash: PASSWORD,
                locale: data.locale ?? "en",
                emailConfirmedAt:
                    data.confirmed === false ? null : new Date("2026-09-01T00:00:00Z"),
                memberships: {
                    create: {
                        accountId: account.id,
                        role: data.role ?? "admin",
                        weeklyReport: data.weeklyReport ?? false,
                    },
                },
            },
        });
    return { account, site, extension, member };
}

// Three visitors this week (one new), two the week before, and events on the site.
async function traffic(siteId: string) {
    const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
    await prisma.userDay.createMany({
        data: [
            { projectId: siteId, anonymousId: "a", day: day("2026-09-29"), source: "google" },
            { projectId: siteId, anonymousId: "b", day: day("2026-09-30"), source: "google" },
            {
                projectId: siteId,
                anonymousId: "c",
                day: day("2026-10-01"),
                firstSeen: true,
                source: "thatblog.com",
            },
            { projectId: siteId, anonymousId: "a", day: day("2026-09-22") },
            { projectId: siteId, anonymousId: "b", day: day("2026-09-23") },
        ],
    });
    const events = [
        ...Array.from({ length: 5 }, (_, index) => ({
            name: "page_view",
            ts: `2026-09-29T1${index}:00:00Z`,
        })),
        ...Array.from({ length: 2 }, (_, index) => ({
            name: "signup",
            ts: `2026-09-30T1${index}:00:00Z`,
        })),
        { name: "export", ts: "2026-10-01T10:00:00Z" },
        { name: "page_view", ts: "2026-09-22T10:00:00Z" },
    ];
    await prisma.event.createMany({
        data: events.map((event, index) => ({
            projectId: siteId,
            name: event.name,
            ts: new Date(event.ts),
            anonymousId: "a",
            client: "web",
            clientVersion: "0.3.0",
            eventId: `weekly-${siteId}-${index}`,
        })),
    });
    await runRollup({ now: NOW, projectIds: [siteId], recomputeDays: 20 });
}

describe("weeklyReportMail for an App project", () => {
    it("names the kind and counts users, installs and uninstalls", async () => {
        const mail = weeklyReportMail({
            locale: "en",
            to: "owner@example.test",
            accountName: "Acme",
            week: reportWeek(new Date("2026-10-05T09:00:00Z")),
            projects: [
                {
                    id: "p-app",
                    name: "Field Notes",
                    kind: "app",
                    visitors: 40,
                    previousVisitors: 30,
                    events: 120,
                    topEvents: [{ name: "note_created", count: 60 }],
                    installs: 7,
                    uninstalls: 2,
                    sources: [],
                    quiet: false,
                },
            ],
            appUrl: "https://app.example.test",
            unsubscribe: "https://app.example.test/unsubscribe/x",
        });
        expect(mail.text).toContain("Field Notes (app)");
        expect(mail.text).toContain("Users: 40");
        // An install is a first open, as the overview says.
        expect(mail.text).toContain("Installs (first opens): 7 · Uninstalls: 2");
        const html = await render(mail.email!);
        expect(html).toContain(">App</span>");
        expect(html).toContain("Users");
        expect(html).toContain("Installs (first opens) · Uninstalls");
    });
});

describe("reportWeek", () => {
    it("is the last full Monday to Sunday in UTC days", () => {
        const week = reportWeek(NOW);
        expect(week.monday.toISOString()).toBe("2026-09-28T00:00:00.000Z");
        expect(week.sunday.toISOString()).toBe("2026-10-04T00:00:00.000Z");
        expect(reportWeek(new Date("2026-10-11T23:00:00Z")).monday.toISOString()).toBe(
            "2026-09-28T00:00:00.000Z",
        );
    });
});

describe("reportDue", () => {
    it("waits for Monday 08:00 in the account's zone and for the UTC week to be counted", () => {
        // Toronto, UTC-4: Monday 08:00 local is 12:00 UTC.
        expect(reportDue(new Date("2026-10-05T11:59:00Z"), "America/Toronto")).toBe(false);
        expect(reportDue(new Date("2026-10-05T12:00:00Z"), "America/Toronto")).toBe(true);
        // UTC: Monday 08:00.
        expect(reportDue(new Date("2026-10-05T07:59:00Z"), "UTC")).toBe(false);
        expect(reportDue(new Date("2026-10-05T08:00:00Z"), "UTC")).toBe(true);
        // Tokyo, UTC+9: local 08:00 Monday is still Sunday in UTC, when the week
        // of September 28 is not over yet, so the report week is still the one
        // before. The new week's report waits for 01:00 UTC.
        expect(reportWeek(new Date("2026-10-04T23:30:00Z")).monday.toISOString()).toBe(
            "2026-09-21T00:00:00.000Z",
        );
        expect(reportDue(new Date("2026-10-05T00:59:00Z"), "Asia/Tokyo")).toBe(false);
        expect(reportDue(new Date("2026-10-05T01:00:00Z"), "Asia/Tokyo")).toBe(true);
    });

    it("stays due later in the week, so a missed Monday still sends", () => {
        expect(reportDue(new Date("2026-10-08T03:00:00Z"), "UTC")).toBe(true);
    });
});

describe("buildAccountReport", () => {
    it("gives the same figures as the overview for that week", async () => {
        const { account, site, member } = await seed();
        await traffic(site.id);
        const report = (await buildAccountReport(account.id, reportWeek(NOW), NOW))!;
        const siteWeek = report.find((project) => project.id === site.id)!;

        const user = await member("viewer", {});
        await prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: await hashPassword(PASSWORD) },
        });
        const app = buildApp();
        apps.push(app);
        const cookie = (
            await injectSignIn(app, { payload: { email: user.email, password: PASSWORD } })
        ).headers["set-cookie"] as string;
        const overview = (
            await app.inject({
                method: "GET",
                url: `/api/projects/${site.id}/overview?from=2026-09-28&to=2026-10-04`,
                headers: { cookie },
            })
        ).json();

        expect(siteWeek).toMatchObject({
            visitors: overview.totals.visitors,
            previousVisitors: overview.previousTotals.visitors,
            events: overview.totals.events,
            installs: overview.totals.newVisitors,
            quiet: false,
        });
        expect(siteWeek).toMatchObject({ visitors: 3, previousVisitors: 2, events: 8 });
        expect(siteWeek.topEvents).toEqual([
            { name: "page_view", count: 5 },
            { name: "signup", count: 2 },
            { name: "export", count: 1 },
        ]);
        expect(siteWeek.sources.map((row) => row.value)).toEqual(["google", "thatblog.com"]);
        expect(report.find((project) => project.kind === "extension")).toMatchObject({
            quiet: true,
        });
    });

    it("is null when no project had events in either week", async () => {
        const { account } = await seed();
        expect(await buildAccountReport(account.id, reportWeek(NOW), NOW)).toBeNull();
    });
});

describe("sendWeeklyReports", () => {
    function mailbox() {
        const sent: Mail[] = [];
        return { sent, sendMail: vi.fn(async (mail: Mail) => (sent.push(mail), "sent" as const)) };
    }
    const mine = (sent: Mail[]) => sent.filter((mail) => mail.to.endsWith(DOMAIN));

    it("sends once to each opted-in, confirmed member, with the figures and a way to stop", async () => {
        const { site, member } = await seed();
        await traffic(site.id);
        const on = await member("on", { weeklyReport: true });
        await member("off", { weeklyReport: false });
        await member("unconfirmed", { weeklyReport: true, confirmed: false });
        const { sent, sendMail } = mailbox();

        await sendWeeklyReports({ now: NOW, sendMail, appUrl: APP_URL, log });

        expect(mine(sent).map((mail) => mail.to)).toEqual([on.email]);
        const mail = mine(sent)[0]!;
        expect(mail).toMatchObject({
            kind: "weekly-report",
            subject: expect.stringMatching(/^vitest-weekly-\d+: your week on AnalyticsTrend$/),
        });
        expect(mail.text).toContain("September 28 to October 4, 2026");
        expect(mail.text).toContain("Visitors: 3, up 50% on the week before");
        expect(mail.text).toContain("page_view 5");
        expect(mail.text).toContain("My Extension");
        expect(mail.text).toContain("No events this week.");
        expect(mail.text).toContain(`${APP_URL}/projects/${site.id}?from=2026-09-28&to=2026-10-04`);
        expect(mail.text).toMatch(new RegExp(`${APP_URL}/unsubscribe/[\\w-]{60,}\\n`));
        expect(mail.headers).toMatchObject({
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        });

        const again = mailbox();
        await sendWeeklyReports({
            now: new Date(NOW.getTime() + 3_600_000),
            sendMail: again.sendMail,
            appUrl: APP_URL,
            log,
        });
        expect(mine(again.sent)).toEqual([]);
    });

    it("waits for the account's Monday morning", async () => {
        const { site, member } = await seed({ timeZone: "America/Toronto" });
        await traffic(site.id);
        await member("early", { weeklyReport: true });
        const { sent, sendMail } = mailbox();
        await sendWeeklyReports({
            now: new Date("2026-10-05T10:00:00Z"),
            sendMail,
            appUrl: APP_URL,
            log,
        });
        expect(mine(sent)).toEqual([]);
    });

    it("sends nothing to an account whose projects were quiet both weeks", async () => {
        const { member } = await seed();
        await member("quiet", { weeklyReport: true });
        const { sent, sendMail } = mailbox();
        await sendWeeklyReports({ now: NOW, sendMail, appUrl: APP_URL, log });
        expect(mine(sent)).toEqual([]);
    });

    it("tries again next hour when the provider refuses", async () => {
        const { site, member } = await seed();
        await traffic(site.id);
        const on = await member("retry", { weeklyReport: true });
        const refusing = vi.fn(async () => {
            throw new Error("550 no");
        });
        await sendWeeklyReports({ now: NOW, sendMail: refusing, appUrl: APP_URL, log });
        const { sent, sendMail } = mailbox();
        await sendWeeklyReports({
            now: new Date(NOW.getTime() + 3_600_000),
            sendMail,
            appUrl: APP_URL,
            log,
        });
        expect(mine(sent).map((mail) => mail.to)).toEqual([on.email]);
    });

    // One account, one
    // report each, every one in its own member's language, and English for a
    // language AnalyticsTrend does not write in.
    it("writes each member's report in their own language", async () => {
        const { account, site, member } = await seed();
        await traffic(site.id);
        const stored = ["en", "fr", "de", "xx"] as const;
        const people = await Promise.all(
            stored.map((locale) => member(locale, { weeklyReport: true, locale })),
        );
        const { sent, sendMail } = mailbox();

        await sendWeeklyReports({ now: NOW, sendMail, appUrl: APP_URL, log });

        const mailOf = (index: number) =>
            mine(sent).find((mail) => mail.to === people[index]!.email)!;
        expect(mine(sent)).toHaveLength(4);
        (["en", "fr", "de", "en"] as const).forEach((written, index) => {
            expect(mailOf(index).locale, stored[index]).toBe(written);
            expect(mailOf(index).subject, stored[index]).toBe(
                translator(written, "mail")("weekly.subject", { account: account.name }),
            );
        });
        expect(mailOf(1).text).toContain(`${APP_URL}/fr/unsubscribe/`);
        expect(mailOf(2).text).toContain("Besucher: 3");
        expect(mailOf(0).text).toContain(`${APP_URL}/unsubscribe/`);
        // The mail app's own button posts to the one address every language shares.
        expect(mailOf(1).headers!["List-Unsubscribe"]).toMatch(
            new RegExp(`^<${APP_URL}/unsubscribe/`),
        );
    });
});

describe("a Read or Write member's weekly report", () => {
    const mailbox = () => {
        const sent: Mail[] = [];
        return { sent, sendMail: vi.fn(async (mail: Mail) => (sent.push(mail), "sent" as const)) };
    };
    const to = (sent: Mail[], email: string) => sent.filter((mail) => mail.to === email);
    async function listed(user: { id: string }, accountId: string, projectId: string) {
        await prisma.membershipProject.create({
            data: { userId: user.id, accountId, projectId },
        });
    }

    it("names only the projects on their list", async () => {
        const { account, site, member } = await seed();
        await traffic(site.id);
        const reader = await member("reader", { weeklyReport: true, role: "read" });
        await listed(reader, account.id, site.id);
        const { sent, sendMail } = mailbox();

        await sendWeeklyReports({ now: NOW, sendMail, appUrl: APP_URL, log });

        const [mail] = to(sent, reader.email);
        expect(mail?.text).toContain("My Site");
        expect(mail?.text).not.toContain("My Extension");
    });

    it("is not sent when none of their projects had events, though others did", async () => {
        const { account, site, extension, member } = await seed();
        await traffic(site.id);
        const reader = await member("reader", { weeklyReport: true, role: "read" });
        await listed(reader, account.id, extension.id);
        const admin = await member("admin", { weeklyReport: true });
        const { sent, sendMail } = mailbox();

        await sendWeeklyReports({ now: NOW, sendMail, appUrl: APP_URL, log });

        expect(to(sent, reader.email)).toEqual([]);
        expect(to(sent, admin.email)).toHaveLength(1);
    });
});
