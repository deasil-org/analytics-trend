import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword } from "../../accounts/auth.ts";
import { requestPasswordReset } from "../../accounts/password-reset.ts";
import { prisma } from "../../db.ts";
import { EMAIL_PUBLIC_PATHS } from "../../i18n/links.ts";
import { translator, type Locale } from "../../i18n/locale.ts";
import { MESSAGES } from "../../i18n/messages.ts";
import {
    accountDeletedMail,
    confirmationMail,
    domainDecisionMail,
    invitationMail,
    lateConfirmationMail,
    lateResetMail,
    resetMail,
    twoFactorAdminResetMail,
    twoFactorResetCancelledMail,
    twoFactorResetDoneMail,
    twoFactorResetLinkMail,
    twoFactorResetScheduledMail,
} from "../messages.ts";
import type { Mail } from "../send.ts";
import { renderEmail } from "./render-test.ts";

// The account emails in their recipient's language:
// subject, document language, words and links, the plain text saying what the
// designed version says. English left in one is English a French reader gets.

const APP = "https://app.test";
const ASKED = new Date("2026-10-01T09:00:00Z");
type Key = keyof typeof MESSAGES.en.mail;

// Each email, built in a language, with the sentence that asks for its one
// action, which both versions carry.
const EMAILS: { name: string; group: string; build: (locale: Locale) => Mail; call: Key }[] = [
    {
        name: "confirmation",
        group: "confirmation",
        build: (locale) =>
            confirmationMail({ locale, to: "a@b.test", link: `${APP}/confirm-email/t` }),
        call: "confirmation.ifYou",
    },
    {
        name: "late confirmation",
        group: "confirmation",
        build: (locale) =>
            lateConfirmationMail({
                locale,
                to: "a@b.test",
                link: `${APP}/confirm-email/t`,
                requestedAt: ASKED,
            }),
        call: "confirmation.ifYou",
    },
    {
        name: "reset",
        group: "reset",
        build: (locale) =>
            resetMail({
                locale,
                to: "a@b.test",
                link: `${APP}/reset-password?token=t`,
                within: "hour",
            }),
        call: "reset.withinHour",
    },
    {
        name: "late reset",
        group: "reset",
        build: (locale) =>
            lateResetMail({
                locale,
                to: "a@b.test",
                link: `${APP}/reset-password?token=t`,
                requestedAt: ASKED,
            }),
        call: "reset.stillNeed",
    },
    {
        name: "admin's two-factor reset",
        group: "twoFactor",
        build: (locale) => twoFactorAdminResetMail({ locale, to: "a@b.test", accountName: "Acme" }),
        call: "twoFactor.setUpAgain",
    },
    {
        name: "two-factor reset link",
        group: "twoFactor",
        build: (locale) =>
            twoFactorResetLinkMail({ locale, to: "a@b.test", link: `${APP}/two-factor-reset/t` }),
        call: "twoFactor.link.how",
    },
    {
        name: "two-factor reset scheduled",
        group: "twoFactor",
        build: (locale) =>
            twoFactorResetScheduledMail({
                locale,
                to: "a@b.test",
                login: "sam@b.test",
                dueAt: ASKED,
                membersUrl: `${APP}/account/members`,
            }),
        call: "twoFactor.scheduled.cancel",
    },
    {
        name: "two-factor reset cancelled",
        group: "twoFactor",
        build: (locale) => twoFactorResetCancelledMail({ locale, to: "a@b.test" }),
        call: "twoFactor.cancelled.nothing",
    },
    {
        name: "two-factor reset done",
        group: "twoFactor",
        build: (locale) => twoFactorResetDoneMail({ locale, to: "a@b.test" }),
        call: "twoFactor.setUpAgain",
    },
    {
        name: "domain approved",
        group: "domainDecision",
        build: (locale) =>
            domainDecisionMail({
                locale,
                to: "a@b.test",
                accountName: "Acme",
                domain: "acme.com",
                decision: { approved: true },
                domainsUrl: `${APP}/account/domains`,
            }),
        call: "domainDecision.approved.external",
    },
    {
        name: "domain declined",
        group: "domainDecision",
        build: (locale) =>
            domainDecisionMail({
                locale,
                to: "a@b.test",
                accountName: "Acme",
                domain: "acme.com",
                decision: { approved: false, reason: "Nope." },
                domainsUrl: `${APP}/account/domains`,
            }),
        call: "domainDecision.declined.dns",
    },
    {
        name: "invitation",
        group: "invitation",
        build: (locale) =>
            invitationMail({
                locale,
                accountName: "Acme",
                email: "sam@b.test",
                role: "write",
                link: `${APP}/invitations/t`,
                invitedByEmail: "founder@b.test",
            }),
        call: "invitation.within",
    },
    {
        name: "account deleted",
        group: "accountDeleted",
        build: (locale) =>
            accountDeletedMail({
                locale,
                to: "a@b.test",
                accountName: "Acme",
                deletedBy: "founder@b.test",
                deletedAt: ASKED,
            }),
        call: "accountDeleted.gone",
    },
    {
        name: "account deleted, by its reader",
        group: "accountDeleted",
        build: (locale) =>
            accountDeletedMail({
                locale,
                to: "a@b.test",
                accountName: "Acme",
                deletedBy: null,
                deletedAt: ASKED,
            }),
        call: "accountDeleted.stays",
    },
];

// The English sentences an email's group and the frame have, with nothing to
// fill: none of them may be left in another language's email.
function englishOf(group: string): string[] {
    return Object.entries(MESSAGES.en.mail)
        .filter(
            ([key, text]) =>
                (key.startsWith(`${group}.`) ||
                    key.startsWith("frame.") ||
                    key.startsWith("late.")) &&
                typeof text === "string" &&
                !text.includes("{"),
        )
        .map(([, text]) => text as string);
}

describe.each(["fr", "de"] as const)("the account emails in %s", (locale) => {
    const t = translator(locale, "mail");

    it.each(EMAILS)(
        "write the $name email in it, with its links in it",
        async ({ group, build, call }) => {
            const mail = build(locale);
            const english = build("en");
            expect(mail.locale).toBe(locale);
            expect(mail.subject).not.toBe(english.subject);

            const { document } = await renderEmail(mail.email!);
            expect(document.documentElement.getAttribute("lang")).toBe(locale);
            const html = document.body.textContent!.replace(/\s+/g, " ");
            expect(html).toContain(t(call));
            expect(mail.text).toContain(t(call));

            for (const sentence of englishOf(group)) {
                expect(html, sentence).not.toContain(sentence);
                expect(mail.text, sentence).not.toContain(sentence);
            }

            const links = [...document.querySelectorAll("a")]
                .map((a) => a.getAttribute("href")!)
                .filter((href) => href.startsWith(APP));
            for (const href of links) {
                const path = href.slice(APP.length);
                const isPublic = EMAIL_PUBLIC_PATHS.some((page) =>
                    path.replace(`/${locale}`, "").startsWith(page),
                );
                expect(path.startsWith(`/${locale}/`), href).toBe(isPublic);
                expect(mail.text.includes(href) || !isPublic, href).toBe(true);
            }
        },
    );
});

describe("the account emails in English", () => {
    it.each(EMAILS)("keep the $name email's links as they were", async ({ build }) => {
        const mail = build("en");
        const { document } = await renderEmail(mail.email!);
        expect(document.documentElement.getAttribute("lang")).toBe("en");
        for (const a of document.querySelectorAll("a"))
            expect(a.getAttribute("href")).not.toMatch(/^https:\/\/app\.test\/(fr|es|pt|de)\//);
    });
});

// Each sender reads its recipient's stored language; one AnalyticsTrend does
// not write in gets English.
describe("a reset's sender", () => {
    const EMAIL = "lang@languages.test";
    beforeEach(() => prisma.user.deleteMany({ where: { email: { endsWith: "@languages.test" } } }));
    afterAll(async () => {
        await prisma.user.deleteMany({ where: { email: { endsWith: "@languages.test" } } });
        await prisma.$disconnect();
    });

    async function resetFor(locale: string): Promise<Mail> {
        await prisma.user.create({
            data: {
                email: EMAIL,
                passwordHash: await hashPassword("a-long-enough-password"),
                locale,
            },
        });
        const sent: Mail[] = [];
        await requestPasswordReset(EMAIL, {
            sendMail: vi.fn(async (mail: Mail) => (sent.push(mail), "sent" as const)),
            appUrl: APP,
        });
        return sent[0]!;
    }

    it("writes in the login's language, linking to its page in it", async () => {
        const mail = await resetFor("pt");
        expect(mail.subject).toBe(translator("pt", "mail")("reset.subject"));
        expect(mail.text).toContain(`${APP}/pt/reset-password?token=`);
    });

    it("writes English for a language it does not know", async () => {
        const mail = await resetFor("xx");
        expect(mail.subject).toBe(translator("en", "mail")("reset.subject"));
        expect(mail.text).toContain(`${APP}/reset-password?token=`);
    });
});
