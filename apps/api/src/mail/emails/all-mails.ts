// Every email the product sends, each with a hostile name wherever a name can
// go, for the tests that hold all of them at once (all.test.tsx,
// self-hosted-mail.test.tsx). Built on each call, so a test can change the
// environment an email reads first. Test-only, as render-test.ts is.
import { eventsResumedMail, noEventsMail } from "../../notifications/no-events.ts";
import { spikeMail } from "../../notifications/spike.ts";
import { storageNoticeMail } from "../../notifications/storage-notice.ts";
import { weeklyReportMail, type ProjectWeek } from "../../notifications/weekly-report.ts";
import {
    accountDeletedMail,
    confirmationMail,
    domainDecisionMail,
    domainRequestedMail,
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

export const HOSTILE = `<img src=x onerror=alert(1)> Tom & "Jerry"`;
const LINK = "https://app.test/x/abc";
const WEEK = { monday: new Date("2026-10-05T00:00:00Z"), sunday: new Date("2026-10-11T00:00:00Z") };
const PROJECT: ProjectWeek = {
    id: "p1",
    name: HOSTILE,
    kind: "web",
    visitors: 10,
    previousVisitors: 5,
    events: 20,
    topEvents: [{ name: HOSTILE, count: 3 }],
    installs: 0,
    uninstalls: 0,
    sources: [{ value: HOSTILE, visitors: 2 }],
    quiet: false,
};
const NOTICE = {
    locale: "en" as const,
    to: "a@b.test",
    projectName: HOSTILE,
    projectId: "p1",
    appUrl: "https://app.test",
    unsubscribe: "https://app.test/unsubscribe/t",
    accountName: HOSTILE,
};
const REQUEST = {
    accountId: "a",
    accountName: HOSTILE,
    domain: "acme.test",
    requestedByEmail: HOSTILE,
    requestedAt: "2026-10-01",
    members: 2,
    membersAtDomain: 1,
};

export function allMails(): [string, Mail][] {
    return [
        ["confirmation", confirmationMail({ locale: "en", to: "a@b.test", link: LINK })],
        [
            "late confirmation",
            lateConfirmationMail({
                locale: "en",
                to: "a@b.test",
                link: LINK,
                requestedAt: new Date("2026-10-01"),
            }),
        ],
        ["reset", resetMail({ locale: "en", to: "a@b.test", link: LINK, within: "hour" })],
        [
            "two-factor admin reset",
            twoFactorAdminResetMail({ locale: "en", to: "a@b.test", accountName: HOSTILE }),
        ],
        [
            "two-factor reset link",
            twoFactorResetLinkMail({ locale: "en", to: "a@b.test", link: LINK }),
        ],
        [
            "two-factor reset waiting",
            twoFactorResetScheduledMail({
                locale: "en",
                to: "a@b.test",
                login: HOSTILE,
                dueAt: new Date("2026-11-08"),
                membersUrl: LINK,
            }),
        ],
        [
            "two-factor reset cancelled",
            twoFactorResetCancelledMail({ locale: "en", to: "a@b.test" }),
        ],
        ["two-factor reset done", twoFactorResetDoneMail({ locale: "en", to: "a@b.test" })],
        [
            "two-factor reset done, to Admins",
            twoFactorResetDoneMail({ locale: "en", to: "a@b.test", login: HOSTILE }),
        ],
        [
            "late reset",
            lateResetMail({
                locale: "en",
                to: "a@b.test",
                link: LINK,
                requestedAt: new Date("2026-10-01"),
            }),
        ],
        [
            "invitation",
            invitationMail({
                locale: "en",
                accountName: HOSTILE,
                email: "a@b.test",
                role: "read",
                link: LINK,
                invitedByEmail: HOSTILE,
            }),
        ],
        [
            "account deleted",
            accountDeletedMail({
                locale: "en",
                to: "a@b.test",
                accountName: HOSTILE,
                deletedBy: HOSTILE,
                deletedAt: new Date("2026-10-01"),
            }),
        ],
        [
            "domain request",
            domainRequestedMail({ to: "op@b.test", request: REQUEST, adminUrl: LINK }),
        ],
        [
            "domain approved",
            domainDecisionMail({
                locale: "en",
                to: "a@b.test",
                accountName: HOSTILE,
                domain: "acme.test",
                decision: { approved: true },
                domainsUrl: LINK,
            }),
        ],
        [
            "domain declined",
            domainDecisionMail({
                locale: "en",
                to: "a@b.test",
                accountName: HOSTILE,
                domain: "acme.test",
                decision: { approved: false, reason: HOSTILE },
                domainsUrl: LINK,
            }),
        ],
        [
            "no events",
            noEventsMail({ ...NOTICE, lastAt: new Date("2026-10-05T14:00:00Z"), timeZone: "UTC" }),
        ],
        ["events resumed", eventsResumedMail({ ...NOTICE, silentForMs: 48 * 3_600_000 })],
        [
            "traffic spike",
            spikeMail({
                ...NOTICE,
                people: "visitors",
                today: 120,
                usual: 50,
                sources: [{ value: HOSTILE, visitors: 10 }],
                entries: [{ value: HOSTILE, visitors: 10 }],
            }),
        ],
        [
            "weekly report",
            weeklyReportMail({
                locale: "en",
                to: "a@b.test",
                accountName: HOSTILE,
                week: WEEK,
                projects: [PROJECT, { ...PROJECT, id: "p2", quiet: true }],
                appUrl: "https://app.test",
                unsubscribe: "https://app.test/unsubscribe/t",
            }),
        ],
        [
            "storage notice",
            storageNoticeMail(
                {
                    userId: "u1",
                    accountId: "a1",
                    accountName: HOSTILE,
                    email: "a@b.test",
                    locale: "en",
                },
                { appUrl: "https://app.test", now: new Date("2026-12-18T00:00:00Z") },
            ),
        ],
    ];
}
