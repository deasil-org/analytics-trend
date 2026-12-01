import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { englishLeft } from "../i18n/english-left.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { AccountBilling } from "../lib/billing.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT } from "../lib/test-fixtures.ts";
import type { AccountUsage } from "../lib/usage.ts";
import { BillingView } from "./account-billing.tsx";
import { NewDomainView } from "./account-domain-new.tsx";
import { DomainsView } from "./account-domains.tsx";
import { GeneralView } from "./account-general.tsx";
import { EditMemberView } from "./account-member-edit.tsx";
import { InviteView } from "./account-member-invite.tsx";
import { MembersView, type MembersData } from "./account-members.tsx";
import { NotificationsView } from "./account-notifications.tsx";
import { NewTokenView } from "./account-token-new.tsx";
import { TokensView, type AccessToken, type TokensData } from "./account-tokens.tsx";
import { UsageView } from "./account-usage.tsx";

// The account's screens in every language: General,
// Plan and usage, Billing, Members, Notifications, Access tokens and Domains,
// and the pages that add or change one thing on them, as a French, Spanish, Portuguese or German login sees them.

const MEMBERS: MembersData = {
    domains: ["acme.test"],
    members: [
        {
            userId: "u1",
            email: "founder@acme.test",
            role: "admin",
            joinedAt: "2026-09-01T00:00:00.000Z",
            external: false,
            tokensAllowed: false,
            twoFactor: "on",
        },
        {
            userId: "u2",
            email: "sam@gmail.com",
            role: "read",
            joinedAt: "2026-09-10T00:00:00.000Z",
            external: true,
            tokensAllowed: false,
            twoFactor: { resetDue: "2026-09-30T00:00:00.000Z" },
        },
        {
            userId: "u3",
            email: "kim@acme.test",
            role: "write",
            joinedAt: "2026-09-12T00:00:00.000Z",
            external: false,
            tokensAllowed: true,
            twoFactor: "none",
        },
    ],
    invitations: [
        {
            id: "i1",
            email: "bob@acme.test",
            role: "write",
            invitedByEmail: "founder@acme.test",
            expiresAt: "2026-09-28T00:00:00.000Z",
            external: false,
        },
    ],
};
const USAGE: AccountUsage = {
    plan: "trial",
    trialEndsAt: null,
    month: "2026-10",
    events: 150_000,
    limit: null,
    pauseAt: 6_000_000,
    fits: "growth",
    state: "ok",
    projects: [{ id: "p1", name: "Acme Shop", events: 120_000 }],
    months: [{ month: "2026-09", events: 130_000, over: true }],
};
const BILLING: AccountBilling = {
    open: true,
    provider: "fake",
    stage: "trial",
    until: "2027-02-01T00:00:00.000Z",
    plan: "trial",
    interval: null,
    currency: null,
    renewsAt: null,
    trialEndsAt: "2027-02-01T00:00:00.000Z",
    pastDue: false,
};
const TOKEN: AccessToken = {
    id: "t1",
    name: "MacBook",
    kind: "read",
    source: "pasted",
    last4: "abcd",
    expiresAt: "2026-10-17T12:00:00.000Z",
    lastUsedAt: null,
    createdAt: "2026-10-10T12:00:00.000Z",
    expired: false,
};
const TOKENS: TokensData = {
    allowed: true,
    canManage: true,
    own: [TOKEN],
    members: [{ ...TOKEN, id: "t2", email: "kim@acme.test" }],
};

const SCREENS = {
    General: () => <GeneralView context={ACCOUNT} error={null} zones={["UTC", "Europe/Paris"]} />,
    Usage: () => <UsageView context={ACCOUNT} usage={USAGE} />,
    Billing: () => (
        <BillingView
            context={ACCOUNT}
            billing={BILLING}
            fits="growth"
            currency={null}
            error={null}
        />
    ),
    Members: () => <MembersView context={ACCOUNT} data={MEMBERS} result={null} />,
    Notifications: () => (
        <NotificationsView
            context={ACCOUNT}
            choices={{ weeklyReport: true, noEventsAlert: false, spikeAlert: true }}
            error={null}
        />
    ),
    Tokens: () => (
        <TokensView
            context={ACCOUNT}
            data={TOKENS}
            result={null}
            mcpUrl="https://analyticstrend.com/mcp"
        />
    ),
    NewToken: () => (
        <NewTokenView context={ACCOUNT} may={{ allowed: true, canManage: true }} result={null} />
    ),
    TokenReady: () => (
        <NewTokenView
            context={ACCOUNT}
            may={{ allowed: true, canManage: true }}
            result={{ created: { secret: "at_pat_3f9c1e7a", token: TOKEN } }}
        />
    ),
    Domains: () => <DomainsView context={ACCOUNT} domains={[]} result={null} />,
    NewDomain: () => <NewDomainView context={ACCOUNT} error={null} />,
    Invite: () => (
        <InviteView
            context={ACCOUNT}
            result={{
                confirmExternal: { email: "eve@gmail.com", role: "write", domains: ["acme.test"] },
            }}
        />
    ),
    InvitationLink: () => (
        <InviteView
            context={ACCOUNT}
            result={{
                link: {
                    email: "bob@acme.test",
                    url: "https://analyticstrend.com/invitations/abc",
                    emailed: false,
                },
            }}
        />
    ),
    EditMember: () => (
        <EditMemberView
            context={ACCOUNT}
            member={MEMBERS.members[2]!}
            soleAdmin={false}
            error={null}
        />
    ),
    EditOnlyAdmin: () => (
        <EditMemberView context={ACCOUNT} member={MEMBERS.members[0]!} soleAdmin error={null} />
    ),
};

describe.each(["fr", "es", "pt", "de"] as const)("the account's screens in %s", (locale) => {
    const options = { locale, path: "/account", source: "login" as const };

    it("heads Members in that language", () => {
        renderRoute(SCREENS.Members(), options);
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            allMessages(locale).dashboard!.accountMembers,
        );
    });

    it.each(Object.keys(SCREENS) as (keyof typeof SCREENS)[])("leaves no English on %s", (name) => {
        const { container } = renderRoute(SCREENS[name](), options);
        expect(englishLeft(container, locale, ["account", "dashboard"])).toEqual([]);
    });

    it("has no accessibility violations on Members", async () => {
        const { container } = renderRoute(SCREENS.Members(), options);
        await expectNoAxeViolations(container);
    });
});
