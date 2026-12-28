import { Button, FormActions, FormMessage, LinkButton, TextField } from "deasil-components";
import { redirect, useActionData, useLoaderData } from "react-router";
import { ItemHeader, ItemPage, RouteForm } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { operatorJson, reviewDomain } from "../lib/admin.server.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import type { DomainRequest } from "./admin-domains.tsx";

export function meta() {
    return privateMeta("Decline a domain request · Operator");
}

const BACK = "/admin/domains";
// The API's limit (apps/api admin/domain-review.ts).
const MAX_REASON = 200;

/**
 * Operator → Domain requests → Decline: the reason
 * a request is declined, on a page of its own. The account's admin reads it.
 */
export function DeclineDomainView({
    context,
    request,
    error,
}: {
    context: AccountContext;
    request: DomainRequest;
    error?: string;
}) {
    return (
        <Shell context={context} page="admin" operatorPage="domains">
            <ItemPage>
                <ItemHeader
                    back={{ href: BACK, label: "Back to domain requests" }}
                    title={`Decline ${request.domain}`}
                    description={`Asked for by ${request.accountName}${request.requestedByEmail ? `, from ${request.requestedByEmail}` : ""}. ${request.membersAtDomain} of its ${request.members} members are at the domain.`}
                />
                {error ? <FormMessage tone="danger" title={error} /> : null}
                <RouteForm aria-label={`Decline ${request.domain}`}>
                    <TextField
                        label="Reason"
                        name="reason"
                        isRequired
                        maxLength={MAX_REASON}
                        autoComplete="off"
                        description="The account's admin sees this reason."
                    />
                    <FormActions>
                        <Button type="submit" variant="outlined" tone="danger">
                            Decline request
                        </Button>
                        <LinkButton variant="outlined" href={BACK}>
                            Cancel
                        </LinkButton>
                    </FormActions>
                </RouteForm>
            </ItemPage>
        </Shell>
    );
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { accountId?: string };
}) {
    // The operator API first, so anyone but an operator gets a 404 before anything else.
    const { requests } = await operatorJson<{ requests: DomainRequest[] }>(
        "/api/admin/domains",
        request,
    );
    const domain = new URL(request.url).searchParams.get("domain");
    const found = requests.find(
        (one) => one.accountId === params.accountId && one.domain === domain,
    );
    // Reviewed already, or never asked for: nothing here to decline.
    if (!found) throw new Response("Not found", { status: 404 });
    return { context: await loadAccountContext(request), request: found };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { accountId?: string };
}) {
    const form = await request.formData();
    // The request comes from the URL, as the API checks it, never the form.
    const domain = new URL(request.url).searchParams.get("domain") ?? "";
    const result = await reviewDomain(
        request,
        "reject",
        params.accountId ?? "",
        domain,
        form.get("reason"),
    );
    if (!result.ok) return { error: result.error };
    return redirect(`${BACK}?declined=${encodeURIComponent(domain)}`);
}

export default function AdminDomainDeclineRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <DeclineDomainView
            context={data.context}
            request={data.request}
            error={(result as { error?: string } | undefined)?.error}
        />
    );
}
