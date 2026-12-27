import { Button, LinkButton, Table, Text, type TableColumn } from "deasil-components";
import { Icon } from "deasil-components/icons";
import { Plus } from "lucide-react";
import { Form, useActionData, useLoaderData } from "react-router";
import { OperatorPage, type OperatorNotice } from "../components/operator-page.tsx";
import { operatorJson } from "../lib/admin.server.ts";
import { apiFetch } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta() {
    return privateMeta("Protected domains · Operator");
}

// Public email providers no account may claim. Protecting one is a page of
// its own (admin-protected-domain-new.tsx).

const COLUMNS: TableColumn[] = [
    { id: "domain", label: "Domain" },
    { id: "action", label: "Action" },
];

export function ProtectedDomainsView({
    context,
    protectedDomains,
    notice,
}: {
    context: AccountContext;
    protectedDomains: string[];
    notice: OperatorNotice;
}) {
    return (
        <OperatorPage
            context={context}
            page="protected-domains"
            title="Protected domains"
            description="Public email providers no account may claim."
            notice={notice}
            actions={
                <LinkButton variant="solid" tone="accent" href="/admin/protected-domains/new">
                    <Icon icon={Plus} size="sm" />
                    Protect a domain
                </LinkButton>
            }
        >
            {protectedDomains.length === 0 ? (
                <Text muted>No domain is protected yet.</Text>
            ) : (
                <Table
                    caption="Protected domains"
                    captionHidden
                    columns={COLUMNS}
                    rows={protectedDomains}
                    rowKey={(domain) => domain}
                    rowLabel={(domain) => domain}
                    cell={(domain, column) =>
                        column === "domain" ? (
                            <span className="identifier">{domain}</span>
                        ) : (
                            // One thing to do to a domain here, so a button, not a menu.
                            // It can be protected again, so it does not ask.
                            <Form method="post">
                                <input type="hidden" name="intent" value="unprotect" />
                                <input type="hidden" name="domain" value={domain} />
                                <Button
                                    type="submit"
                                    variant="outlined"
                                    size="sm"
                                    aria-label={`Remove ${domain}`}
                                >
                                    Remove
                                </Button>
                            </Form>
                        )
                    }
                />
            )}
        </OperatorPage>
    );
}

export async function loader({ request }: { request: Request }) {
    const { domains } = await operatorJson<{ domains: string[] }>(
        "/api/admin/protected-domains",
        request,
    );
    const url = new URL(request.url);
    const added = url.searchParams.get("protected");
    const rejected = Number(url.searchParams.get("rejected") ?? 0);
    return {
        context: await loadAccountContext(request),
        protectedDomains: domains,
        // What the page that protects one sends back with.
        notice: (added && domains.includes(added)
            ? {
                  text:
                      rejected > 0
                          ? `${added} is protected; ${rejected} claim(s) rejected.`
                          : `${added} is protected.`,
              }
            : null) as OperatorNotice,
    };
}

export async function action({
    request,
}: {
    request: Request;
}): Promise<{ notice: OperatorNotice }> {
    const form = await request.formData();
    if (form.get("intent") !== "unprotect") return { notice: null };
    const domain = String(form.get("domain") ?? "");
    const response = await apiFetch(
        `/api/admin/protected-domains/${encodeURIComponent(domain)}`,
        { method: "DELETE" },
        request,
    );
    if (!response.ok) return { notice: { text: `${domain} could not be removed.`, failed: true } };
    return { notice: { text: `${domain} is no longer protected.` } };
}

export default function AdminProtectedDomainsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <ProtectedDomainsView {...data} notice={result?.notice ?? data.notice} />;
}
