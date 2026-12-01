import { describe, expect, it } from "vitest";
import {
    confirmationMail,
    domainDecisionMail,
    domainRequestedMail,
    invitationMail,
    lateConfirmationMail,
    lateResetMail,
    resetMail,
} from "./messages.ts";

describe("invitationMail", () => {
    const mail = invitationMail({
        locale: "en",
        accountName: "Acme",
        email: "bob@acme.test",
        role: "write",
        link: "https://app.test/invitations/abc",
        invitedByEmail: "founder@acme.test",
    });

    it("goes to the invited address, with replies to whoever sent it", () => {
        expect(mail.to).toBe("bob@acme.test");
        // no-reply is the sender; a question about the invitation belongs with
        // the person who made it.
        expect(mail.replyTo).toBe("founder@acme.test");
    });

    it("names the account, the inviter, the role and what the role allows", () => {
        expect(mail.subject).toBe("Join Acme on AnalyticsTrend");
        expect(mail.text).toContain("founder@acme.test invited you to Acme on AnalyticsTrend");
        expect(mail.text).toContain("Write access");
        expect(mail.text).toContain("create projects");
    });

    it("carries the link, how long it lasts, and who it works for", () => {
        expect(mail.text).toContain("\nhttps://app.test/invitations/abc\n");
        expect(mail.text).toContain("7 days");
        expect(mail.text).toContain("only for bob@acme.test");
    });
});

describe("domainRequestedMail", () => {
    it("gives the operator what the queue shows, and where to review it", () => {
        const mail = domainRequestedMail({
            to: "operator@analyticstrend.test",
            request: {
                accountId: "a1",
                accountName: "Acme",
                domain: "acme.test",
                requestedByEmail: "founder@acme.test",
                requestedAt: "2026-09-28T10:00:00.000Z",
                members: 3,
                membersAtDomain: 2,
            },
            adminUrl: "https://app.test/admin",
        });

        expect(mail.to).toBe("operator@analyticstrend.test");
        expect(mail.subject).toBe("Domain approval requested: acme.test");
        expect(mail.text).toContain("founder@acme.test asked to verify acme.test for Acme.");
        expect(mail.text).toContain("2 of 3 members already have an address at acme.test.");
        expect(mail.text).toContain("\nhttps://app.test/admin\n");
    });

    it("still reads when the requester's login is gone", () => {
        const mail = domainRequestedMail({
            to: "operator@analyticstrend.test",
            request: {
                accountId: "a1",
                accountName: "Acme",
                domain: "acme.test",
                requestedByEmail: null,
                requestedAt: "2026-09-28T10:00:00.000Z",
                members: 1,
                membersAtDomain: 0,
            },
            adminUrl: "https://app.test/admin",
        });

        expect(mail.text).toContain("An admin asked to verify acme.test for Acme.");
        expect(mail.text).toContain("0 of 1 member already has an address at acme.test.");
    });
});

describe("domainDecisionMail", () => {
    it("says an approved domain is verified and what that changes", () => {
        const mail = domainDecisionMail({
            locale: "en",
            to: "founder@acme.test",
            accountName: "Acme",
            domain: "acme.test",
            decision: { approved: true },
            domainsUrl: "https://app.test/account/domains",
        });

        expect(mail.subject).toBe("acme.test is verified for Acme");
        expect(mail.text).toContain("External");
        expect(mail.text).toContain("https://app.test/account/domains");
    });

    it("gives a declined domain's reason, and the way that needs no approval", () => {
        const mail = domainDecisionMail({
            locale: "en",
            to: "founder@acme.test",
            accountName: "Acme",
            domain: "acme.test",
            decision: { approved: false, reason: "Nobody at Acme uses it" },
            domainsUrl: "https://app.test/account/domains",
        });

        expect(mail.subject).toBe("acme.test was not approved for Acme");
        expect(mail.text).toContain("Nobody at Acme uses it");
        expect(mail.text).toContain("DNS");
    });
});

describe("each email's kind, for the record", () => {
    it("names what each email is", () => {
        const request = {
            accountId: "a1",
            accountName: "Acme",
            domain: "acme.test",
            requestedByEmail: null,
            requestedAt: "2026-09-28T10:00:00.000Z",
            members: 1,
            membersAtDomain: 1,
        };
        const decision = {
            to: "a@b.test",
            accountName: "Acme",
            domain: "acme.test",
            domainsUrl: "u",
        };
        expect(confirmationMail({ locale: "en", to: "a@b.test", link: "L" }).kind).toBe(
            "confirmation",
        );
        expect(
            invitationMail({
                locale: "en",
                accountName: "Acme",
                email: "a@b.test",
                role: "read",
                link: "L",
                invitedByEmail: "c@d.test",
            }).kind,
        ).toBe("invitation");
        expect(domainRequestedMail({ to: "a@b.test", request, adminUrl: "u" }).kind).toBe(
            "domain-request",
        );
        expect(
            domainDecisionMail({ locale: "en", ...decision, decision: { approved: true } }).kind,
        ).toBe("domain-decision");
        expect(
            domainDecisionMail({
                locale: "en",
                ...decision,
                decision: { approved: false, reason: "no" },
            }).kind,
        ).toBe("domain-decision");
    });
});

describe("late and hand-sent links", () => {
    const requestedAt = new Date("2026-10-02T09:00:00Z");

    it("apologises for a link that never arrived, without blaming the mail setup", () => {
        const mail = lateConfirmationMail({ locale: "en", to: "a@b.test", link: "L", requestedAt });
        expect(mail).toMatchObject({
            kind: "confirmation",
            late: true,
            subject: "Confirm your email for AnalyticsTrend",
        });
        expect(mail.text).toContain("on October 2, 2026");
        expect(mail.text).toContain("the email never reached you. Sorry about that.");
        expect(mail.text).not.toMatch(/not working/);
    });

    it("gives a late reset a day", () => {
        const mail = lateResetMail({
            locale: "en",
            to: "a@b.test",
            link: "L",
            requestedAt,
            operatorId: "op",
        });
        expect(mail).toMatchObject({ kind: "reset", late: true, operatorId: "op" });
        expect(mail.text).toContain("on October 2, 2026");
        expect(mail.text).toContain("the email never reached you. Sorry about that.");
        expect(mail.text).toContain("within the next 24 hours");
    });

    it("words the usual reset by how long its link lasts", () => {
        expect(
            resetMail({ locale: "en", to: "a@b.test", link: "L", within: "hour" }).text,
        ).toContain("within the next hour");
        expect(
            resetMail({ locale: "en", to: "a@b.test", link: "L", within: "day", operatorId: "op" }),
        ).toMatchObject({
            kind: "reset",
            operatorId: "op",
            text: expect.stringContaining("within the next 24 hours"),
        });
    });
});
