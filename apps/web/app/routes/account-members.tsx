import {
    AlertDialog,
    Badge,
    FormMessage,
    LinkButton,
    MenuItem,
    Panel,
    Table,
    Text,
} from "deasil-components";
import { PageHeader } from "deasil-components/views";
import { Icon } from "deasil-components/icons";
import { Ban, LogOut, Pencil, Plus, RefreshCw, RotateCcw, Undo2, UserMinus } from "lucide-react";
import { useState } from "react";
import { redirect, useActionData, useLoaderData, useSubmit } from "react-router";
import { InvitationLink, type InvitationLinkData } from "../components/invitation-link.tsx";
import { RowMenu } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { useLocale, useT, type MetaArgs, metaT, createTranslator } from "../i18n/react.tsx";
import { apiFetch } from "../lib/api.ts";
import { atLeast, roleLabel, type AccountContext, type Role } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { formatDate } from "../lib/dates.ts";
import { privateMeta } from "../lib/seo.ts";
import { twoFactorLabel, type TwoFactorState } from "../lib/two-factor.ts";
import "../styles/dashboard-pages.css";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("accountMembers"));
}

// The projects a member sees: every one for an Admin, otherwise their list.
export type ProjectAccess = "all" | { id: string; name: string }[];

// external: null when the account has no verified domain, so nobody is
// labelled; otherwise whether the address is outside them.
export type Member = {
    userId: string;
    email: string;
    role: Role;
    joinedAt: string;
    external: boolean | null;
    tokensAllowed: boolean;
    twoFactor: TwoFactorState;
    projects: ProjectAccess;
};
export type OpenInvitation = {
    id: string;
    email: string;
    role: Role;
    invitedByEmail: string;
    expiresAt: string;
    external: boolean | null;
    projects: ProjectAccess;
};
export type MembersData = { domains: string[]; members: Member[]; invitations: OpenInvitation[] };
export type MembersResult = {
    error?: string;
    notice?: string;
    // A renewed invitation's new link, the one time it is shown.
    link?: InvitationLinkData;
} | null;

/** Whether the member is the account's one admin, whose role cannot change and who cannot be removed. */
export function isOnlyAdmin(member: Member, members: Member[]): boolean {
    return (
        member.role === "admin" && members.filter((other) => other.role === "admin").length === 1
    );
}

// "All" for an Admin, or how many projects are on someone's list.
function ProjectsCell({ projects }: { projects: ProjectAccess }) {
    const ta = useT("account");
    return projects === "all" ? ta("projectsAll") : ta("projectsCount", { count: projects.length });
}

// Text, not only a colour: the label has to read the same to a screen reader
// and in forced colours.
function ExternalLabel({ external, domains }: { external: boolean | null; domains: string[] }) {
    const ta = useT("account");
    if (!external) return null;
    return <Badge>{ta("externalBadge", { domains: domains.join(", ") })}</Badge>;
}

/**
 * Account → Members: the people and the open
 * invitations, as lists. Inviting someone and changing a member each have a
 * page of their own; what else can be done to one row is in its menu, and the
 * two that cannot be taken back, removing someone and resetting their
 * two-factor sign-in, ask first.
 */
export function MembersView({
    context,
    data,
    result,
}: {
    context: AccountContext;
    data: MembersData;
    result: MembersResult;
}) {
    const td = useT("dashboard");
    const ta = useT("account");
    const locale = useLocale();
    const submit = useSubmit();
    // The question that is open, or the last one that was: it keeps its words
    // while it closes.
    const [question, setQuestion] = useState<{ about: "remove" | "reset"; member: Member } | null>(
        null,
    );
    const [asking, setAsking] = useState(false);
    const ask = (about: "remove" | "reset", member: Member) => {
        setQuestion({ about, member });
        setAsking(true);
    };
    const { me } = context;
    const isAdmin = atLeast(me.account.role, "admin");
    const send = (fields: Record<string, string>) => void submit(fields, { method: "post" });

    return (
        <Shell context={context} page="account-members">
            <PageHeader
                title={td("accountMembers")}
                description={ta("membersCount", {
                    account: me.account.name,
                    count: data.members.length,
                })}
                actions={
                    // Inviting someone is a page of its own, for an admin. Not until
                    // their address is confirmed: the notice at the
                    // top of the page says so, with the button for a new link.
                    isAdmin && me.emailConfirmed ? (
                        <LinkButton href="/account/members/invite">
                            <Icon icon={Plus} size="sm" />
                            {ta("inviteSomeone")}
                        </LinkButton>
                    ) : null
                }
            />

            {result?.error ? <FormMessage tone="danger" title={result.error} /> : null}
            {result?.notice ? <FormMessage tone="success" title={result.notice} /> : null}
            {result?.link ? <InvitationLink link={result.link} titled /> : null}

            <Panel heading={ta("people")} surface="raised" className="page-panel">
                <Table
                    caption={ta("people")}
                    captionHidden
                    columns={[
                        { id: "email", label: ta("email") },
                        { id: "role", label: ta("role") },
                        { id: "projects", label: ta("projectsLabel") },
                        { id: "joined", label: ta("joined") },
                        ...(isAdmin
                            ? [
                                  { id: "tokens", label: td("accountTokens") },
                                  { id: "twoFactor", label: ta("twoFactor") },
                                  { id: "actions", label: ta("actions") },
                              ]
                            : []),
                    ]}
                    rows={data.members}
                    rowKey={(member) => member.userId}
                    rowLabel={(member) => member.email}
                    narrowLayout="cards"
                    cell={(member, column) => {
                        const self = member.userId === me.userId;
                        switch (column) {
                            case "email":
                                return (
                                    <>
                                        {member.email}
                                        {self ? ta("you") : ""}
                                        <ExternalLabel
                                            external={member.external}
                                            domains={data.domains}
                                        />
                                    </>
                                );
                            case "role":
                                return roleLabel(member.role, td);
                            case "projects":
                                return <ProjectsCell projects={member.projects} />;
                            case "joined":
                                return formatDate(
                                    member.joinedAt,
                                    context.me.account.timeZone,
                                    locale,
                                );
                            case "tokens":
                                // An Admin may always use access tokens; anyone else once an
                                // Admin allows them, on the member's page.
                                return member.role === "admin" ? (
                                    <Text as="span" size="sm" muted>
                                        {ta("always")}
                                    </Text>
                                ) : member.tokensAllowed ? (
                                    ta("tokensCellAllowed")
                                ) : (
                                    <Text as="span" size="sm" muted>
                                        {ta("tokensCellNotAllowed")}
                                    </Text>
                                );
                            case "twoFactor":
                                return (
                                    <Text as="span" size="sm" muted={member.twoFactor === "none"}>
                                        {twoFactorLabel(member.twoFactor, me.account.timeZone, ta)}
                                    </Text>
                                );
                            default: {
                                // The only admin's role cannot change: the API would refuse,
                                // so their own menu does not offer the page that changes it.
                                const fixed = self && isOnlyAdmin(member, data.members);
                                return (
                                    <RowMenu name={member.email}>
                                        {fixed ? null : (
                                            <MenuItem
                                                id="edit"
                                                label={ta("edit")}
                                                icon={Pencil}
                                                href={`/account/members/${member.userId}/edit`}
                                            />
                                        )}
                                        {/* An Admin's own two-factor sign-in is on General. A reset
                        that waits can be cancelled, without asking: it changes
                        nothing. */}
                                        {!self && member.twoFactor === "on" ? (
                                            <MenuItem
                                                id="reset"
                                                label={ta("resetTwoFactor")}
                                                icon={RotateCcw}
                                                onAction={() => ask("reset", member)}
                                            />
                                        ) : null}
                                        {typeof member.twoFactor === "object" ? (
                                            <MenuItem
                                                id="cancel-reset"
                                                label={ta("cancelReset")}
                                                icon={Undo2}
                                                onAction={() =>
                                                    send({
                                                        intent: "two-factor-cancel",
                                                        userId: member.userId,
                                                    })
                                                }
                                            />
                                        ) : null}
                                        {self ? (
                                            <MenuItem
                                                id="leave"
                                                label={ta("leaveThis")}
                                                icon={LogOut}
                                                href="/account#leave"
                                            />
                                        ) : (
                                            <MenuItem
                                                id="remove"
                                                label={ta("remove")}
                                                icon={UserMinus}
                                                tone="danger"
                                                onAction={() => ask("remove", member)}
                                            />
                                        )}
                                    </RowMenu>
                                );
                            }
                        }
                    }}
                />
            </Panel>

            <Panel heading={ta("openInvitations")} surface="raised" className="page-panel">
                {data.invitations.length === 0 ? (
                    <Text muted>{ta("noOpenInvitations")}</Text>
                ) : (
                    <Table
                        caption={ta("openInvitations")}
                        captionHidden
                        columns={[
                            { id: "email", label: ta("email") },
                            { id: "role", label: ta("role") },
                            { id: "projects", label: ta("projectsLabel") },
                            { id: "invitedBy", label: ta("invitedBy") },
                            { id: "expires", label: ta("expires") },
                            ...(isAdmin ? [{ id: "actions", label: ta("actions") }] : []),
                        ]}
                        rows={data.invitations}
                        rowKey={(invitation) => invitation.id}
                        rowLabel={(invitation) => invitation.email}
                        narrowLayout="cards"
                        cell={(invitation, column) => {
                            switch (column) {
                                case "email":
                                    return (
                                        <>
                                            {invitation.email}
                                            <ExternalLabel
                                                external={invitation.external}
                                                domains={data.domains}
                                            />
                                        </>
                                    );
                                case "role":
                                    return roleLabel(invitation.role, td);
                                case "projects":
                                    return <ProjectsCell projects={invitation.projects} />;
                                case "invitedBy":
                                    return invitation.invitedByEmail;
                                case "expires":
                                    return formatDate(
                                        invitation.expiresAt,
                                        context.me.account.timeZone,
                                        locale,
                                    );
                                default:
                                    // Neither asks first: a renewed link replaces the old one,
                                    // and a revoked invitation is sent again from the invite page.
                                    return (
                                        <RowMenu name={invitation.email}>
                                            <MenuItem
                                                id="renew"
                                                label={ta("renewLink")}
                                                icon={RefreshCw}
                                                onAction={() =>
                                                    send({
                                                        intent: "renew",
                                                        invitationId: invitation.id,
                                                    })
                                                }
                                            />
                                            <MenuItem
                                                id="revoke"
                                                label={ta("revoke")}
                                                icon={Ban}
                                                tone="danger"
                                                onAction={() =>
                                                    send({
                                                        intent: "revoke",
                                                        invitationId: invitation.id,
                                                    })
                                                }
                                            />
                                        </RowMenu>
                                    );
                            }
                        }}
                    />
                )}
            </Panel>

            {/* The question before either change that cannot be taken back. It is
          not dismissed by a press outside, and focus starts on Cancel. */}
            {question ? (
                <AlertDialog
                    isOpen={asking}
                    onOpenChange={setAsking}
                    title={
                        question.about === "remove"
                            ? ta("removeQuestion", {
                                  email: question.member.email,
                                  account: me.account.name,
                              })
                            : ta("resetTwoFactorQuestion", { email: question.member.email })
                    }
                    confirmLabel={question.about === "remove" ? ta("remove") : ta("resetTwoFactor")}
                    cancelLabel={ta("cancel")}
                    onConfirm={() =>
                        send({
                            intent: question.about === "remove" ? "remove" : "two-factor-reset",
                            userId: question.member.userId,
                        })
                    }
                >
                    {question.about === "remove"
                        ? ta("removeExplains", { account: me.account.name })
                        : ta("resetExplains", { email: question.member.email })}
                </AlertDialog>
            ) : null}
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    const context = await loadAccountContext(request);
    // The account's members are an Admin's to see: anyone else sees only the
    // projects on their list, and nobody else on it.
    if (!atLeast(context.me.account.role, "admin")) throw redirect("/projects");
    const response = await apiFetch(`/api/accounts/${context.me.account.id}/members`, {}, request);
    if (!response.ok) throw new Error(`Members responded ${response.status}`);
    return { context, data: (await response.json()) as MembersData };
}

async function failure(response: Response, fallback: string): Promise<MembersResult> {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return { error: body.error ?? fallback };
}

// What a row's menu sends. Inviting someone, and changing a member's role or
// access tokens, are sent by their own pages.
export async function action({ request }: { request: Request }): Promise<MembersResult> {
    const form = await request.formData();
    const intent = form.get("intent");
    // The account comes from the session, checked by the API on every call,
    // never from a hidden form field.
    const { me } = await loadAccountContext(request);
    const ta = createTranslator(me.locale, loadMessages(me.locale, ["account"]), "account");
    const base = `/api/accounts/${me.account.id}`;
    const send = (path: string, method: string) => apiFetch(path, { method }, request);

    if (intent === "renew") {
        const response = await send(
            `${base}/invitations/${form.get("invitationId")}/renew`,
            "POST",
        );
        if (!response.ok) return failure(response, ta("invitationNotCreated"));
        const { invitation, link, emailed } = (await response.json()) as {
            invitation: OpenInvitation;
            link: string;
            emailed?: boolean;
        };
        return { link: { email: invitation.email, url: link, emailed: emailed === true } };
    }

    if (intent === "revoke") {
        const response = await send(`${base}/invitations/${form.get("invitationId")}`, "DELETE");
        if (!response.ok) return failure(response, ta("invitationNotRevoked"));
        return { notice: ta("invitationRevoked") };
    }

    if (intent === "two-factor-reset") {
        const response = await send(
            `${base}/members/${form.get("userId")}/two-factor-reset`,
            "POST",
        );
        if (!response.ok) return failure(response, ta("twoFactorNotReset"));
        return { notice: ta("twoFactorWasReset") };
    }

    if (intent === "two-factor-cancel") {
        const response = await send(
            `${base}/members/${form.get("userId")}/two-factor-reset`,
            "DELETE",
        );
        if (!response.ok) return failure(response, ta("resetNotCancelled"));
        return { notice: ta("resetCancelled") };
    }

    if (intent === "remove") {
        const response = await send(`${base}/members/${form.get("userId")}`, "DELETE");
        if (!response.ok) return failure(response, ta("memberNotRemoved"));
        return { notice: ta("memberRemoved") };
    }

    return null;
}

export default function MembersRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <MembersView {...data} result={result ?? null} />;
}
