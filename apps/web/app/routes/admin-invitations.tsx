import { Button, Table, Text, type TableColumn } from "deasil-components";
import { Form, useActionData, useLoaderData } from "react-router";
import { OperatorPage, type OperatorNotice } from "../components/operator-page.tsx";
import {
    emailStateText,
    handResultText,
    type EmailState,
    type HandResult,
} from "../lib/admin-email.ts";
import { operatorJson } from "../lib/admin.server.ts";
import { apiFetch } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { formatDateTime } from "../lib/dates.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta() {
    return privateMeta("Invitations · Operator");
}

// Every open invitation across every account, and a way to send one again.
// The shape mirrors apps/api admin/invitations.ts.
export type AdminInvitation = {
    id: string;
    accountId: string;
    accountName: string;
    email: string;
    role: string;
    invitedByEmail: string;
    expiresAt: string;
    emailState: EmailState;
};

const COLUMNS: TableColumn[] = [
    { id: "email", label: "Invited" },
    { id: "account", label: "Account" },
    { id: "role", label: "Role" },
    { id: "by", label: "Invited by" },
    { id: "expires", label: "Expires" },
    { id: "emailState", label: "Email" },
    { id: "action", label: "Action" },
];

export function InvitationsView({
    context,
    invitations,
    notice,
}: {
    context: AccountContext;
    invitations: AdminInvitation[];
    notice: OperatorNotice;
}) {
    const zone = context.me.account.timeZone;

    const cell = (invitation: AdminInvitation, column: string) => {
        switch (column) {
            case "email":
                return invitation.email;
            case "account":
                return invitation.accountName;
            case "role":
                return invitation.role;
            case "by":
                return invitation.invitedByEmail;
            case "expires":
                return formatDateTime(invitation.expiresAt, zone, "en");
            case "emailState":
                return emailStateText(invitation.emailState, zone);
            default:
                // The one thing to do to an invitation here, so a button and not a
                // menu. It renews the link, as the account admin's Renew does, then
                // emails it past the daily caps.
                return (
                    <Form method="post">
                        <input type="hidden" name="intent" value="resend" />
                        <input type="hidden" name="invitationId" value={invitation.id} />
                        <Button
                            type="submit"
                            variant="outlined"
                            size="sm"
                            aria-label={`Resend invitation to ${invitation.email}`}
                        >
                            Resend
                        </Button>
                    </Form>
                );
        }
    };

    return (
        <OperatorPage context={context} page="invitations" title="Invitations" notice={notice}>
            {invitations.length === 0 ? (
                <Text muted>No open invitations.</Text>
            ) : (
                <Table
                    caption="Open invitations, newest first, with the latest email for each"
                    columns={COLUMNS}
                    rows={invitations}
                    rowKey={(invitation) => invitation.id}
                    rowLabel={(invitation) => invitation.email}
                    cell={cell}
                    narrowLayout="cards"
                />
            )}
        </OperatorPage>
    );
}

export async function loader({ request }: { request: Request }) {
    const { invitations } = await operatorJson<{ invitations: AdminInvitation[] }>(
        "/api/admin/invitations",
        request,
    );
    return { context: await loadAccountContext(request), invitations };
}

export async function action({
    request,
}: {
    request: Request;
}): Promise<{ notice: OperatorNotice }> {
    const form = await request.formData();
    if (form.get("intent") !== "resend") return { notice: null };
    const id = encodeURIComponent(String(form.get("invitationId") ?? ""));
    const response = await apiFetch(
        `/api/admin/invitations/${id}/resend`,
        { method: "POST" },
        request,
    );
    const body = (await response.json().catch(() => ({}))) as HandResult | { error?: string };
    if (!response.ok)
        return {
            notice: {
                text: ("error" in body && body.error) || "That invitation could not be sent.",
                failed: true,
            },
        };
    return { notice: { text: handResultText(body as HandResult) } };
}

export default function AdminInvitationsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <InvitationsView {...data} notice={result?.notice ?? null} />;
}
