import type { Meta, StoryObj } from "@storybook/react";
import { ACCOUNT, asRole } from "../lib/test-fixtures.ts";
import { NewDomainView } from "./account-domain-new.tsx";
import { DomainsView, type DomainView } from "./account-domains.tsx";
import { EditMemberView } from "./account-member-edit.tsx";
import { InviteView } from "./account-member-invite.tsx";
import { MembersView, type Member, type MembersData } from "./account-members.tsx";
import { NewTokenView } from "./account-token-new.tsx";
import { TokensView, type AccessToken, type TokensData } from "./account-tokens.tsx";

// The account's lists and the pages that add or change one thing on them:
// tokens, whose secret the new page then shows
// once; domains; and members, who are invited on a page of their own and
// changed on another.
const meta: Meta = {
    title: "Screens/Account item pages",
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj;

const LAPTOP: AccessToken = {
    id: "t1",
    name: "Laptop",
    kind: "read",
    source: "pasted",
    last4: "abcd",
    expiresAt: "2026-10-17T12:00:00.000Z",
    lastUsedAt: null,
    createdAt: "2026-10-10T12:00:00.000Z",
    expired: false,
};
const MAY = { allowed: true, canManage: true };
const TOKENS: TokensData = {
    ...MAY,
    own: [LAPTOP],
    members: [{ ...LAPTOP, id: "t2", name: "Desktop", kind: "manage", email: "kim@acme.test" }],
};

const DOMAINS: DomainView[] = [
    {
        domain: "acme.test",
        status: "verified",
        method: "dns",
        dnsRecord: { name: "_analyticstrend.acme.test", value: "at-verify=3f9c1e7a" },
        rejectedReason: null,
        requestedAt: null,
        verifiedAt: "2026-09-02T12:00:00.000Z",
    },
    {
        domain: "acme-labs.test",
        status: "unverified",
        method: null,
        dnsRecord: { name: "_analyticstrend.acme-labs.test", value: "at-verify=5b2d4c6e" },
        rejectedReason: null,
        requestedAt: null,
        verifiedAt: null,
    },
];

const FOUNDER: Member = {
    userId: "u1",
    email: "founder@acme.test",
    role: "admin",
    joinedAt: "2026-09-01T00:00:00.000Z",
    external: false,
    tokensAllowed: false,
    twoFactor: "on",
    projects: "all",
};
const SAM: Member = {
    userId: "u2",
    email: "sam@gmail.com",
    role: "read",
    joinedAt: "2026-09-10T00:00:00.000Z",
    external: true,
    tokensAllowed: false,
    twoFactor: "on",
    projects: [{ id: "p-site", name: "My Site" }],
};
const KIM: Member = {
    userId: "u3",
    email: "kim@acme.test",
    role: "write",
    joinedAt: "2026-09-12T00:00:00.000Z",
    external: false,
    tokensAllowed: true,
    twoFactor: { resetDue: "2026-11-20T12:00:00.000Z" },
    projects: [{ id: "p-site", name: "My Site" }],
};
const ANA: Member = {
    userId: "u4",
    email: "ana@acme.test",
    role: "read",
    joinedAt: "2026-10-01T00:00:00.000Z",
    external: false,
    tokensAllowed: false,
    twoFactor: "none",
    projects: [{ id: "p-site", name: "My Site" }],
};
const MEMBERS: MembersData = {
    domains: ["acme.test"],
    members: [FOUNDER, SAM, KIM, ANA],
    invitations: [
        {
            id: "i1",
            email: "bob@acme.test",
            role: "write",
            invitedByEmail: "founder@acme.test",
            expiresAt: "2026-11-24T00:00:00.000Z",
            external: false,
            projects: [{ id: "p-site", name: "My Site" }],
        },
    ],
};
const LINK = {
    email: "bob@acme.test",
    url: "https://analyticstrend.com/invitations/3f9c1e7a5b2d4c6e8f0a1b3c5d7e9f1a",
    emailed: true,
};

export const Tokens: Story = {
    render: () => (
        <TokensView
            context={ACCOUNT}
            data={TOKENS}
            result={null}
            mcpUrl="https://analyticstrend.com/mcp"
        />
    ),
};

export const NewToken: Story = {
    render: () => <NewTokenView context={ACCOUNT} may={MAY} result={null} />,
};

export const NewTokenRefused: Story = {
    render: () => (
        <NewTokenView
            context={ACCOUNT}
            may={MAY}
            result={{ error: "You already have 10 tokens. Revoke one first." }}
        />
    ),
};

/** The one time the secret is shown. */
export const TokenReady: Story = {
    render: () => (
        <NewTokenView
            context={ACCOUNT}
            may={MAY}
            result={{
                created: {
                    secret: "at_pat_3f9c1e7a5b2d4c6e8f0a1b3c5d7e9f1a2b4c6d8e",
                    token: LAPTOP,
                },
            }}
        />
    ),
};

export const NewTokenNotAllowed: Story = {
    render: () => (
        <NewTokenView
            context={asRole(ACCOUNT, "write")}
            may={{ allowed: false, canManage: false }}
            result={null}
        />
    ),
};

export const Domains: Story = {
    render: () => (
        <DomainsView
            context={ACCOUNT}
            domains={DOMAINS}
            notice="acme-labs.test added. Publish its TXT record, or request approval."
            result={null}
        />
    ),
};

export const NewDomain: Story = {
    render: () => <NewDomainView context={ACCOUNT} error={null} />,
};

export const NewDomainRefused: Story = {
    render: () => (
        <NewDomainView
            context={ACCOUNT}
            error="gmail.com is a public email provider and can't belong to an organization."
        />
    ),
};

export const Members: Story = {
    render: () => <MembersView context={ACCOUNT} data={MEMBERS} result={null} />,
};

export const MembersAsAReader: Story = {
    render: () => <MembersView context={asRole(ACCOUNT, "read")} data={MEMBERS} result={null} />,
};

/** A renewed invitation's new link, the one time it is shown. */
export const MembersLinkRenewed: Story = {
    render: () => (
        <MembersView
            context={ACCOUNT}
            data={MEMBERS}
            result={{ link: { ...LINK, emailed: false } }}
        />
    ),
};

export const InviteSomeone: Story = {
    render: () => <InviteView context={ACCOUNT} result={null} />,
};

export const InviteOutsideTheDomain: Story = {
    render: () => (
        <InviteView
            context={ACCOUNT}
            result={{
                confirmExternal: {
                    email: "eve@gmail.com",
                    role: "write",
                    projects: [],
                    domains: ["acme.test"],
                },
            }}
        />
    ),
};

/** The one time the link is shown. */
export const InvitationLinkShown: Story = {
    render: () => <InviteView context={ACCOUNT} result={{ link: LINK }} />,
};

export const InviteUnconfirmed: Story = {
    render: () => (
        <InviteView
            context={{ ...ACCOUNT, me: { ...ACCOUNT.me, emailConfirmed: false } }}
            result={null}
        />
    ),
};

export const EditMember: Story = {
    render: () => <EditMemberView context={ACCOUNT} member={SAM} soleAdmin={false} error={null} />,
};

export const EditMemberRefused: Story = {
    render: () => (
        <EditMemberView
            context={ACCOUNT}
            member={KIM}
            soleAdmin={false}
            error="Acme needs at least one admin. Make someone else an admin first."
        />
    ),
};

export const EditOnlyAdmin: Story = {
    render: () => <EditMemberView context={ACCOUNT} member={FOUNDER} soleAdmin error={null} />,
};
