import { Button, LinkButton, Table, Text, type TableColumn } from "deasil-components";
import { hostedOnly } from "../lib/site-guards.server.ts";
import { Icon } from "deasil-components/icons";
import { Plus } from "lucide-react";
import { Form, useActionData, useLoaderData } from "react-router";
import { OperatorPage, type OperatorNotice } from "../components/operator-page.tsx";
import { operatorJson } from "../lib/admin.server.ts";
import { apiFetch, apiJson } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta() {
    return privateMeta("Invite codes · Operator");
}

// Every invite code and who has spent it. Minting more is a page of its own
// (admin-invite-codes-new.tsx).

export type AdminInvite = { code: string; usedBy: string | null; usedAt: string | null };

const COLUMNS: TableColumn[] = [
    { id: "code", label: "Code" },
    { id: "status", label: "Status" },
    { id: "action", label: "Action" },
];

export function InviteCodesView({
    context,
    invites,
    notice,
    inviteRequired,
}: {
    context: AccountContext;
    invites: AdminInvite[];
    notice: OperatorNotice;
    // Whether signup asks for a code, so the codes below are read in context.
    inviteRequired: boolean;
}) {
    const unused = invites.filter((invite) => invite.usedBy === null);

    return (
        <OperatorPage
            context={context}
            page="invite-codes"
            title="Invite codes"
            notice={notice}
            description={
                inviteRequired ? (
                    "Signup is by invite code."
                ) : (
                    <>
                        Signup is open. Codes are only needed if <code>SIGNUP</code> is set to{" "}
                        <code>invite</code>.
                    </>
                )
            }
            actions={
                <LinkButton variant="solid" tone="accent" href="/admin/invite-codes/new">
                    <Icon icon={Plus} size="sm" />
                    Mint codes
                </LinkButton>
            }
        >
            <Text>
                {unused.length} unused, {invites.length - unused.length} redeemed.
            </Text>

            {invites.length === 0 ? null : (
                <Table
                    caption="Invite codes and who has spent them"
                    columns={COLUMNS}
                    rows={invites}
                    rowKey={(invite) => invite.code}
                    rowLabel={(invite) => invite.code}
                    narrowLayout="cards"
                    cell={(invite, column) => {
                        if (column === "code")
                            return <span className="identifier">{invite.code}</span>;
                        if (column === "status") return invite.usedBy ? "Redeemed" : "Unused";
                        // A spent code cannot be revoked: doing so erases the record of
                        // who was admitted without un-admitting them.
                        if (invite.usedBy) return "—";
                        return (
                            <Form method="post">
                                <input type="hidden" name="intent" value="revoke" />
                                <input type="hidden" name="code" value={invite.code} />
                                <Button
                                    type="submit"
                                    variant="outlined"
                                    size="sm"
                                    aria-label={`Revoke ${invite.code}`}
                                >
                                    Revoke
                                </Button>
                            </Form>
                        );
                    }}
                />
            )}
        </OperatorPage>
    );
}

export async function loader({ request }: { request: Request }) {
    await hostedOnly();
    const { invites } = await operatorJson<{ invites: AdminInvite[] }>(
        "/api/admin/invites",
        request,
    );
    return {
        context: await loadAccountContext(request),
        invites,
        inviteRequired: (await apiJson<{ inviteRequired: boolean }>("/api/signup")).inviteRequired,
    };
}

export async function action({
    request,
}: {
    request: Request;
}): Promise<{ notice: OperatorNotice }> {
    await hostedOnly();
    const form = await request.formData();
    if (form.get("intent") !== "revoke") return { notice: null };
    const code = String(form.get("code"));
    const response = await apiFetch(
        `/api/admin/invites/${encodeURIComponent(code)}`,
        { method: "DELETE" },
        request,
    );
    if (response.status === 409)
        return { notice: { text: `${code} has been used and cannot be revoked.`, failed: true } };
    if (!response.ok) return { notice: { text: `${code} could not be revoked.`, failed: true } };
    return { notice: { text: `${code} revoked.` } };
}

export default function AdminInviteCodesRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <InviteCodesView {...data} notice={result?.notice ?? null} />;
}
