import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import {
    confirmationMail,
    domainDecisionMail,
    domainRequestedMail,
    invitationMail,
    lateConfirmationMail,
    lateResetMail,
    resetMail,
} from "../messages.ts";
import { renderEmail } from "./render-test.ts";

async function view(mail: { email?: ReactElement }) {
    const { document } = await renderEmail(mail.email!);
    const text = document.body.textContent!.replace(/\s+/g, " ");
    const button = document.querySelector("a[class*='at-button']")!;
    return {
        document,
        text,
        heading: document.querySelector("h1")!.textContent,
        button: { label: button.textContent, href: button.getAttribute("href") },
    };
}

const LINK = "https://app.test/confirm-email/abc";
const ASKED = new Date("2026-10-01T09:00:00Z");

describe("the confirmation email", () => {
    it("asks for one press, says how long it lasts, and what waits on it", async () => {
        const page = await view(confirmationMail({ locale: "en", to: "a@b.test", link: LINK }));
        expect(page.heading).toBe("Confirm your email");
        expect(page.button).toEqual({ label: "Confirm my email", href: LINK });
        expect(page.text).toMatch(/^\s*Confirm it within 7 days to invite people\./);
        expect(page.text).toContain("If it was you, confirm it within 7 days.");
        expect(page.text).toContain(
            "Until you do, you can use the dashboard, but you cannot invite anyone.",
        );
        expect(page.text).toContain("If it was not you, ignore this email.");
        expect(page.text).toContain("Sent by AnalyticsTrend");
    });

    it("apologises first when it is late", async () => {
        const page = await view(
            lateConfirmationMail({ locale: "en", to: "a@b.test", link: LINK, requestedAt: ASKED }),
        );
        expect(page.text).toMatch(/^\s*Sorry, this email never reached you\./);
        expect(page.text).toContain(
            "An AnalyticsTrend login was created with this address on October 1, 2026, but the email never reached you. Sorry about that.",
        );
        expect(page.button.label).toBe("Confirm my email");
    });
});

describe("the reset email", () => {
    it("says how long the link works", async () => {
        const page = await view(
            resetMail({ locale: "en", to: "a@b.test", link: LINK, within: "hour" }),
        );
        expect(page.heading).toBe("Reset your password");
        expect(page.button).toEqual({ label: "Choose a new password", href: LINK });
        expect(page.text).toMatch(/^\s*The link works for the next hour\./);
        expect(page.text).toContain(
            "To choose a new password, open this link within the next hour.",
        );
        expect(page.text).toContain(
            "If that was not you, ignore this email. Your password has not changed, and the link stops working on its own.",
        );
    });

    it("apologises first when it is late, and gives a day", async () => {
        const page = await view(
            lateResetMail({ locale: "en", to: "a@b.test", link: LINK, requestedAt: ASKED }),
        );
        expect(page.text).toMatch(/^\s*Sorry, this email never reached you\./);
        expect(page.text).toContain(
            "on October 1, 2026, but the email never reached you. Sorry about that.",
        );
        expect(page.text).toContain(
            "If you still need it, open this link within the next 24 hours to choose a new password.",
        );
        expect(page.text).toContain(
            "If you have sorted it out since, or that was not you, ignore this email.",
        );
    });
});

describe("the invitation email", () => {
    it("names the account, who invited, the role, and who the link works for", async () => {
        const page = await view(
            invitationMail({
                locale: "en",
                accountName: "Acme",
                email: "bob@acme.test",
                role: "write",
                link: LINK,
                invitedByEmail: "founder@acme.test",
            }),
        );
        expect(page.heading).toBe("Join Acme");
        expect(page.button).toEqual({ label: "Accept the invitation", href: LINK });
        expect(page.text).toMatch(/^\s*founder@acme\.test invited you, with Write access\./);
        expect(page.text).toContain(
            "founder@acme.test invited you to Acme on AnalyticsTrend, with Write access, so you can view every report and create projects.",
        );
        expect(page.text).toContain("It works once, and only for bob@acme.test.");
        expect(page.text).toContain(
            "If you were not expecting this, ignore this email. Nothing happens unless you open the link.",
        );
    });
});

describe("the domain emails", () => {
    const request = {
        accountId: "a1",
        accountName: "Acme",
        domain: "acme.test",
        requestedByEmail: "founder@acme.test",
        requestedAt: "2026-10-01",
        members: 3,
        membersAtDomain: 2,
    };

    it("asks an operator to review a request", async () => {
        const page = await view(
            domainRequestedMail({
                to: "op@at.test",
                request,
                adminUrl: "https://app.test/admin/domains",
            }),
        );
        expect(page.heading).toBe("Domain approval requested");
        expect(page.button).toEqual({
            label: "Review the request",
            href: "https://app.test/admin/domains",
        });
        expect(page.text).toContain("founder@acme.test asked to verify acme.test for Acme.");
        expect(page.text).toContain("2 of 3 members already have an address at acme.test.");
    });

    it("says a domain is verified", async () => {
        const page = await view(
            domainDecisionMail({
                locale: "en",
                to: "f@acme.test",
                accountName: "Acme",
                domain: "acme.test",
                decision: { approved: true },
                domainsUrl: "https://app.test/account/domains",
            }),
        );
        expect(page.heading).toBe("acme.test is verified");
        expect(page.button).toEqual({
            label: "Open Domains",
            href: "https://app.test/account/domains",
        });
        expect(page.text).toMatch(/^\s*Acme is now an organization\./);
    });

    it("gives the reason a domain was declined, set off as a quote", async () => {
        const page = await view(
            domainDecisionMail({
                locale: "en",
                to: "f@acme.test",
                accountName: "Acme",
                domain: "acme.test",
                decision: { approved: false, reason: "Nobody there uses it" },
                domainsUrl: "https://app.test/account/domains",
            }),
        );
        expect(page.heading).toBe("acme.test was not approved");
        expect(page.document.querySelector("[class*='at-rule']")!.textContent).toBe(
            "Nobody there uses it",
        );
        expect(page.text).toContain(
            "You can still verify it without approval by publishing its DNS record.",
        );
    });
});
