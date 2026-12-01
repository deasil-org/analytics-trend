import { describe, expect, it } from "vitest";
import { billingMail, type BillingMailKind } from "../../billing/mail.ts";
import { translator, type Locale } from "../../i18n/locale.ts";
import { MESSAGES } from "../../i18n/messages.ts";
import { usageMail, type UsageMailInput } from "../../plans/usage-mail.ts";
import type { Mail } from "../send.ts";
import { renderEmail } from "./render-test.ts";

// The billing and usage emails in their recipient's language: subject, document language and words, dates and counts as the
// language writes them. Each sender's choice of language is tested beside it
// (plans/usage-check.test.ts).

const APP = "https://app.test";
const DAY = new Date("2026-04-02T00:00:00Z");
const KINDS: BillingMailKind[] = [
    "trial-ending",
    "trial-ended",
    "stopped",
    "final-warning",
    "removed",
    "welcome-back",
    "payment-failed",
];
const USAGE: Omit<UsageMailInput, "locale"> = {
    to: "a@b.test",
    accountName: "Acme",
    level: "100",
    plan: "starter",
    events: 104_000,
    resumesOn: new Date("2026-11-01T00:00:00Z"),
    fits: "growth",
    overLastMonth: true,
    appUrl: APP,
};

const EMAILS: {
    name: string;
    group: string;
    build: (locale: Locale) => Mail;
    button: "billing.button" | "usage.button";
}[] = [
    ...KINDS.map((kind) => ({
        name: `billing ${kind}`,
        group: "billing",
        build: (locale: Locale) =>
            billingMail({
                locale,
                to: "a@b.test",
                accountName: "Acme",
                kind,
                date: DAY,
                appUrl: APP,
            }),
        button: "billing.button" as const,
    })),
    ...(["80", "100", "paused"] as const).map((level) => ({
        name: `usage ${level}`,
        group: "usage",
        build: (locale: Locale) => usageMail({ ...USAGE, locale, level }),
        button: "usage.button" as const,
    })),
];

const englishOf = (group: string) =>
    Object.entries(MESSAGES.en.mail)
        .filter(
            ([key, text]) =>
                (key.startsWith(`${group}.`) || key.startsWith("frame.")) &&
                typeof text === "string" &&
                !text.includes("{"),
        )
        .map(([, text]) => text as string);

describe.each(["fr", "de"] as const)("the billing and usage emails in %s", (locale) => {
    const t = translator(locale, "mail");

    it.each(EMAILS)("write the $name email in it", async ({ group, build, button }) => {
        const mail = build(locale);
        expect(mail.locale).toBe(locale);
        expect(mail.subject).not.toBe(build("en").subject);
        const { document } = await renderEmail(mail.email!);
        expect(document.documentElement.getAttribute("lang")).toBe(locale);
        const html = document.body.textContent!.replace(/\s+/g, " ");
        expect(html).toContain(t(button));
        expect(html).toContain(mail.subject);
        // The text names the page its link opens, in the same language.
        expect(mail.text).toContain(t(group === "billing" ? "billing.page" : "usage.page"));
        for (const sentence of englishOf(group)) {
            expect(html, sentence).not.toContain(sentence);
            expect(mail.text, sentence).not.toContain(sentence);
        }
    });
});

describe("a billing email's date and a usage email's counts", () => {
    it("are written as each language writes them", () => {
        expect(
            billingMail({
                locale: "de",
                to: "a@b.test",
                accountName: "Acme",
                kind: "final-warning",
                date: DAY,
                appUrl: APP,
            }).subject,
        ).toContain("2. April 2026");
        expect(
            billingMail({
                locale: "en",
                to: "a@b.test",
                accountName: "Acme",
                kind: "final-warning",
                date: DAY,
                appUrl: APP,
            }).subject,
        ).toContain("April 2, 2026");
        expect(usageMail({ ...USAGE, locale: "de" }).text).toContain("104.000");
        expect(usageMail({ ...USAGE, locale: "fr" }).text).toMatch(/104\s000/);
        expect(usageMail({ ...USAGE, locale: "en" }).text).toContain("104,000");
    });
});
