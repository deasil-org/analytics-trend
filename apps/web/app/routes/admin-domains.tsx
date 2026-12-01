import { MenuItem, Table, Text, type TableColumn } from "deasil-components";
import { Check, X } from "lucide-react";
import { useActionData, useLoaderData, useSubmit } from "react-router";
import { RowMenu } from "../components/item-page.tsx";
import { OperatorPage, type OperatorNotice } from "../components/operator-page.tsx";
import { operatorJson, reviewDomain } from "../lib/admin.server.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta() {
    return privateMeta("Domain requests · Operator");
}

// One account's request to have a domain approved (GET /api/admin/domains).
export type DomainRequest = {
    accountId: string;
    accountName: string;
    domain: string;
    requestedByEmail: string | null;
    requestedAt: string;
    members: number;
    membersAtDomain: number;
};

/**
 * Where a request is declined, with the reason its admin will read. The
 * domain rides in the query string, which the server's log drops: a domain
 * can be a person's own name.
 */
export function declineHref(request: Pick<DomainRequest, "accountId" | "domain">): string {
    return `/admin/domains/${encodeURIComponent(request.accountId)}/decline?${new URLSearchParams({ domain: request.domain })}`;
}

const COLUMNS: TableColumn[] = [
    { id: "domain", label: "Domain" },
    { id: "account", label: "Account" },
    { id: "by", label: "Requested by" },
    { id: "members", label: "Members at the domain" },
    { id: "decision", label: "Decision" },
];

export function DomainRequestsView({
    context,
    requests,
    notice,
}: {
    context: AccountContext;
    requests: DomainRequest[];
    notice: OperatorNotice;
}) {
    const submit = useSubmit();

    const cell = (request: DomainRequest, column: string) => {
        switch (column) {
            case "domain":
                return <span className="identifier">{request.domain}</span>;
            case "account":
                return request.accountName;
            case "by":
                return request.requestedByEmail ?? "—";
            case "members":
                // The strongest sign a request is genuine: people already at the
                // domain.
                return `${request.membersAtDomain} of ${request.members}`;
            default:
                // Approving is what the operator came to do, so it posts at once.
                // Declining needs a reason the admin will read, so it is a page.
                return (
                    <RowMenu name={request.domain}>
                        <MenuItem
                            id="approve"
                            label="Approve"
                            icon={Check}
                            onAction={() =>
                                void submit(
                                    {
                                        intent: "approve",
                                        accountId: request.accountId,
                                        domain: request.domain,
                                    },
                                    { method: "post" },
                                )
                            }
                        />
                        <MenuItem
                            id="decline"
                            label="Decline"
                            icon={X}
                            tone="danger"
                            href={declineHref(request)}
                        />
                    </RowMenu>
                );
        }
    };

    return (
        <OperatorPage context={context} page="domains" title="Domain requests" notice={notice}>
            {requests.length === 0 ? (
                <Text muted>Nothing waiting.</Text>
            ) : (
                <Table
                    caption="Domain requests awaiting review, oldest first"
                    columns={COLUMNS}
                    rows={requests}
                    rowKey={(request) => `${request.accountId}/${request.domain}`}
                    rowLabel={(request) => request.domain}
                    cell={cell}
                    narrowLayout="cards"
                />
            )}
        </OperatorPage>
    );
}

export async function loader({ request }: { request: Request }) {
    const { requests } = await operatorJson<{ requests: DomainRequest[] }>(
        "/api/admin/domains",
        request,
    );
    const declined = new URL(request.url).searchParams.get("declined");
    return {
        context: await loadAccountContext(request),
        requests,
        // What the page that declines one sends back with: that it was declined.
        notice: (declined ? { text: `${declined} declined.` } : null) as OperatorNotice,
    };
}

export async function action({
    request,
}: {
    request: Request;
}): Promise<{ notice: OperatorNotice }> {
    const form = await request.formData();
    if (form.get("intent") !== "approve") return { notice: null };
    const domain = String(form.get("domain") ?? "");
    const result = await reviewDomain(
        request,
        "approve",
        String(form.get("accountId") ?? ""),
        domain,
    );
    return {
        notice: result.ok ? { text: `${domain} approved.` } : { text: result.error, failed: true },
    };
}

export default function AdminDomainsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <DomainRequestsView {...data} notice={result?.notice ?? data.notice} />;
}
