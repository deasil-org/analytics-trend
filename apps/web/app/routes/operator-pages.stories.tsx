import type { Meta, StoryObj } from "@storybook/react";
import type { HistoryRow, LoginRow } from "../lib/admin-email.ts";
import { ACCOUNT } from "../lib/test-fixtures.ts";
import { LoginsView } from "./admin.tsx";
import { ChangePlanView } from "./admin-account-plan.tsx";
import { AccountsView, type AdminAccount } from "./admin-accounts.tsx";
import { DeclineDomainView } from "./admin-domain-decline.tsx";
import { DomainRequestsView, type DomainRequest } from "./admin-domains.tsx";
import { InvitationsView } from "./admin-invitations.tsx";
import { MintCodesView } from "./admin-invite-codes-new.tsx";
import { InviteCodesView } from "./admin-invite-codes.tsx";
import { LoginView } from "./admin-login.tsx";
import { ProtectDomainView } from "./admin-protected-domain-new.tsx";
import { ProtectedDomainsView } from "./admin-protected-domains.tsx";

// The operator's pages, drawn from the component
// library: each list, and the pages that add or
// change one thing on it.
const meta: Meta = {
    title: "Screens/Operator",
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj;

// Built here, not taken from the operator tests' fixtures, which load the test runner.
const OPERATOR = { ...ACCOUNT, me: { ...ACCOUNT.me, isOperator: true } };

const ALONE: LoginRow = {
    id: "u1",
    email: "alone@x.test",
    createdAt: "2026-10-02T09:00:00.000Z",
    emailConfirmedAt: null,
    isOperator: false,
    accounts: [],
    confirmation: { status: "logged", at: "2026-10-04T09:00:00.000Z", error: null },
    reset: null,
    waiting: true,
    twoFactor: "on",
};
const MEMBER: LoginRow = {
    ...ALONE,
    id: "u2",
    email: "founder@acme.test",
    emailConfirmedAt: "2026-10-03T10:00:00.000Z",
    accounts: [{ name: "Acme", role: "admin" }],
    confirmation: { status: "sent", at: "2026-10-03T09:00:01.000Z", error: null },
    reset: { status: "failed", at: "2026-10-04T20:00:01.000Z", error: "550 no" },
};
const HISTORY: HistoryRow[] = [
    {
        kind: "confirmation",
        outcome: "sent",
        late: true,
        error: null,
        operatorEmail: "op@analyticstrend.test",
        at: "2026-10-05T09:00:00.000Z",
    },
    {
        kind: "confirmation",
        outcome: "logged",
        late: false,
        error: null,
        operatorEmail: null,
        at: "2026-10-04T09:00:00.000Z",
    },
];

const TRIAL = {
    plan: "trial",
    usage: 0,
    planChanges: [],
    billingStatus: "none",
    trialEndsAt: "2027-02-01T12:00:00.000Z",
};
const ACME: AdminAccount = {
    id: "a1",
    name: "Acme",
    members: [{ email: "founder@acme.test", role: "admin" }],
    projects: [
        { id: "p1", name: "Their App", kind: "extension", eventCount: 1200, distinctNames: 14 },
        { id: "p2", name: "Their Site", kind: "web", eventCount: 90, distinctNames: 200 },
    ],
    ...TRIAL,
    plan: "starter",
    usage: 104_000,
    planChanges: [
        {
            from: "trial",
            to: "starter",
            by: "op@analyticstrend.test",
            createdAt: "2026-10-03T10:00:00Z",
        },
    ],
};
const ACCOUNTS: AdminAccount[] = [
    ACME,
    { id: "a2", name: "Empty Co", members: [], projects: [], ...TRIAL },
];

const REQUEST: DomainRequest = {
    accountId: "a1",
    accountName: "Acme",
    domain: "acme.test",
    requestedByEmail: "founder@acme.test",
    requestedAt: "2026-09-27T10:00:00.000Z",
    members: 3,
    membersAtDomain: 2,
};

export const Logins: Story = {
    render: () => (
        <LoginsView
            context={OPERATOR}
            logins={[MEMBER, ALONE]}
            hasMore
            filters={{ search: "", waiting: false, page: 2 }}
            notice={{ text: "Sent to alone@x.test." }}
        />
    ),
};

export const Login: Story = {
    render: () => <LoginView context={OPERATOR} login={ALONE} history={HISTORY} notice={null} />,
};

export const LoginRefused: Story = {
    render: () => (
        <LoginView
            context={OPERATOR}
            login={MEMBER}
            history={[]}
            notice={{
                text: "This login is the only admin of Acme. Delete that account first.",
                failed: true,
            }}
        />
    ),
};

export const Accounts: Story = {
    render: () => (
        <AccountsView
            context={OPERATOR}
            accounts={ACCOUNTS}
            billing={{ openedAt: null, provider: "fake" }}
        />
    ),
};

export const ChangePlan: Story = {
    render: () => <ChangePlanView context={OPERATOR} account={ACME} />,
};

export const Invitations: Story = {
    render: () => (
        <InvitationsView
            context={OPERATOR}
            invitations={[
                {
                    id: "i1",
                    accountId: "a1",
                    accountName: "Acme",
                    email: "bob@acme.test",
                    role: "write",
                    invitedByEmail: "founder@acme.test",
                    expiresAt: "2026-10-09T09:00:00.000Z",
                    emailState: {
                        status: "failed",
                        at: "2026-10-02T09:00:01.000Z",
                        error: "550 no",
                    },
                },
            ]}
            notice={null}
        />
    ),
};

export const DomainRequests: Story = {
    render: () => (
        <DomainRequestsView
            context={OPERATOR}
            requests={[REQUEST]}
            notice={{ text: "acme-labs.test declined." }}
        />
    ),
};

export const DeclineDomain: Story = {
    render: () => <DeclineDomainView context={OPERATOR} request={REQUEST} />,
};

export const ProtectedDomains: Story = {
    render: () => (
        <ProtectedDomainsView
            context={OPERATOR}
            protectedDomains={["gmail.com", "outlook.com"]}
            notice={null}
        />
    ),
};

export const ProtectDomain: Story = {
    render: () => <ProtectDomainView context={OPERATOR} result={null} />,
};

export const ProtectDomainOverClaims: Story = {
    render: () => (
        <ProtectDomainView
            context={OPERATOR}
            result={{
                pendingClaims: {
                    domain: "mail.example",
                    claims: [
                        { accountName: "Acme", domain: "team.mail.example", status: "verified" },
                    ],
                },
            }}
        />
    ),
};

export const InviteCodes: Story = {
    render: () => (
        <InviteCodesView
            context={OPERATOR}
            invites={[
                { code: "AAAA-BBBB", usedBy: null, usedAt: null },
                { code: "CCCC-DDDD", usedBy: "user-1", usedAt: "2026-09-01T00:00:00.000Z" },
            ]}
            notice={null}
            inviteRequired
        />
    ),
};

export const MintCodes: Story = {
    render: () => <MintCodesView context={OPERATOR} result={null} />,
};

export const MintedCodes: Story = {
    render: () => (
        <MintCodesView
            context={OPERATOR}
            result={{ codes: ["AAAA-BBBB", "EEEE-FFFF", "GGGG-HHHH"] }}
        />
    ),
};
