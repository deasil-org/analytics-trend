import { describe, expect, it } from "vitest";
import { translator, type Locale } from "../../i18n/locale.ts";
import { MESSAGES } from "../../i18n/messages.ts";
import { eventsResumedMail, noEventsMail } from "../../notifications/no-events.ts";
import { spikeMail } from "../../notifications/spike.ts";
import { weeklyReportMail, type ProjectWeek } from "../../notifications/weekly-report.ts";
import type { Mail } from "../send.ts";
import { renderEmail } from "./render-test.ts";

// The notification emails and the weekly report in their recipient's language:
// subject, document language, words, counts, and the
// way to stop them, which opens the unsubscribe page in that language. The
// mail app's own unsubscribe button keeps the one address every language
// shares. Each sender's choice of language is tested beside it
// (notifications/weekly-report.test.ts).

const APP = "https://app.test";
const UNSUBSCRIBE = `${APP}/unsubscribe/token`;
const NOTICE = {
    to: "a@b.test",
    projectName: "Acme Store",
    projectId: "p1",
    accountName: "Acme",
    appUrl: APP,
    unsubscribe: UNSUBSCRIBE,
};
const WEEK = { monday: new Date("2026-09-28T00:00:00Z"), sunday: new Date("2026-10-04T00:00:00Z") };
const SITE: ProjectWeek = {
    id: "p1",
    name: "Acme Store",
    kind: "web",
    visitors: 2481,
    previousVisitors: 2103,
    events: 9320,
    topEvents: [{ name: "page_view", count: 7040 }],
    installs: 0,
    uninstalls: 0,
    sources: [{ value: null, visitors: 804 }],
    quiet: false,
};
const APP_PROJECT: ProjectWeek = {
    ...SITE,
    id: "p2",
    name: "Acme App",
    kind: "app",
    installs: 48,
    uninstalls: 11,
    sources: [],
};
const QUIET: ProjectWeek = { ...SITE, id: "p3", name: "Acme Blog", quiet: true };

type Key = keyof typeof MESSAGES.en.mail;
const EMAILS: { name: string; groups: string[]; build: (locale: Locale) => Mail; button: Key }[] = [
    {
        name: "no-events",
        groups: ["noEvents"],
        build: (locale) =>
            noEventsMail({
                ...NOTICE,
                locale,
                lastAt: new Date("2026-10-05T14:00:00Z"),
                timeZone: "Europe/Paris",
            }),
        button: "noEvents.button",
    },
    {
        name: "events-resumed",
        groups: ["resumed", "duration"],
        build: (locale) => eventsResumedMail({ ...NOTICE, locale, silentForMs: 51 * 3_600_000 }),
        button: "resumed.title",
    },
    {
        name: "traffic-spike, website",
        groups: ["spike"],
        build: (locale) =>
            spikeMail({
                ...NOTICE,
                locale,
                people: "visitors",
                today: 1240,
                usual: 400,
                sources: [{ value: "Google", visitors: 220 }],
                entries: [{ value: "/", visitors: 300 }],
            }),
        button: "spike.button",
    },
    {
        name: "traffic-spike, app",
        groups: ["spike"],
        build: (locale) =>
            spikeMail({
                ...NOTICE,
                locale,
                people: "users",
                today: 1240,
                usual: 400,
                sources: [],
                entries: [],
            }),
        button: "spike.button",
    },
    {
        name: "weekly report",
        groups: ["weekly", "kind"],
        build: (locale) =>
            weeklyReportMail({
                locale,
                to: "a@b.test",
                accountName: "Acme",
                week: WEEK,
                projects: [SITE, APP_PROJECT, QUIET],
                appUrl: APP,
                unsubscribe: UNSUBSCRIBE,
            }),
        button: "weekly.topEvents",
    },
];

const englishOf = (groups: string[]) =>
    Object.entries(MESSAGES.en.mail)
        .filter(
            ([key, text]) =>
                [...groups, "frame"].some((group) => key.startsWith(`${group}.`)) &&
                typeof text === "string" &&
                !text.includes("{"),
        )
        .map(([, text]) => text as string);

describe.each(["fr", "de"] as const)("the notification emails in %s", (locale) => {
    const t = translator(locale, "mail");

    it.each(EMAILS)(
        "write the $name email in it, with a way to stop it in it",
        async ({ groups, build, button }) => {
            const mail = build(locale);
            expect(mail.locale).toBe(locale);
            expect(mail.subject).not.toBe(build("en").subject);

            const { document } = await renderEmail(mail.email!);
            expect(document.documentElement.getAttribute("lang")).toBe(locale);
            const html = document.body.textContent!.replace(/\s+/g, " ");
            expect(html).toContain(t(button));
            expect(html).toContain(t("frame.turnOff"));
            expect(mail.text).toContain(t("frame.turnOff"));

            for (const sentence of englishOf(groups)) {
                // A word some languages share with English, alone as a label, is not a sentence left behind.
                if (!sentence.includes(" ")) continue;
                expect(html, sentence).not.toContain(sentence);
                expect(mail.text, sentence).not.toContain(sentence);
            }

            const turnOff = [...document.querySelectorAll("a")].find(
                (a) => a.textContent === t("frame.turnOff"),
            )!;
            expect(turnOff.getAttribute("href")).toBe(`${APP}/${locale}/unsubscribe/token`);
            expect(mail.text).toContain(`${APP}/${locale}/unsubscribe/token`);
            expect(mail.headers!["List-Unsubscribe"]).toBe(`<${UNSUBSCRIBE}>`);
        },
    );
});

describe("the notification emails' numbers and names", () => {
    it("are written as each language writes them", async () => {
        expect(
            spikeMail({
                ...NOTICE,
                locale: "de",
                people: "visitors",
                today: 1240,
                usual: 400,
                sources: [],
                entries: [],
            }).subject,
        ).toContain("1.240");
        expect(
            spikeMail({
                ...NOTICE,
                locale: "fr",
                people: "visitors",
                today: 1250,
                usual: 500,
                sources: [],
                entries: [],
            }).subject,
        ).toContain("2,5");
        expect(
            spikeMail({
                ...NOTICE,
                locale: "en",
                people: "visitors",
                today: 1250,
                usual: 500,
                sources: [],
                entries: [],
            }).subject,
        ).toBe("Acme Store has 1,250 visitors today, 2.5 times its usual day");
        expect(
            eventsResumedMail({ ...NOTICE, locale: "de", silentForMs: 51 * 3_600_000 }).text,
        ).toContain("2 Tagen und 3 Stunden");

        const weekly = weeklyReportMail({
            locale: "es",
            to: "a@b.test",
            accountName: "Acme",
            week: WEEK,
            projects: [SITE],
            appUrl: APP,
            unsubscribe: UNSUBSCRIBE,
        });
        expect(weekly.text).toContain("Directo 804");
        expect(weekly.text).toContain("(sitio web)");
        const { document } = await renderEmail(weekly.email!);
        expect(document.body.textContent).toContain("Sitio web");
    });
});
