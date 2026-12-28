import { Button, FormActions, FormMessage, LinkButton, Text, TextField } from "deasil-components";
import { redirect, useActionData, useLoaderData } from "react-router";
import { ItemHeader, ItemPage, RouteForm } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { jsonBody, operatorJson } from "../lib/admin.server.ts";
import { apiFetch } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import "../components/operator-page.css";

export function meta() {
    return privateMeta("Protect a domain · Operator");
}

// A claim that protecting a domain would reject, shown before it happens.
export type Claim = { accountName: string; domain: string; status: string };
export type PendingClaims = { domain: string; claims: Claim[] };
export type ProtectResult = { error?: string; pendingClaims?: PendingClaims } | null;

const BACK = "/admin/protected-domains";

/**
 * Operator → Protected domains → Protect a domain.
 * When accounts have already claimed the domain, the page names them and asks
 * before rejecting someone's verified domain.
 */
export function ProtectDomainView({
    context,
    result,
}: {
    context: AccountContext;
    result: ProtectResult;
}) {
    const pending = result?.pendingClaims;
    return (
        <Shell context={context} page="admin" operatorPage="protected-domains">
            <ItemPage>
                <ItemHeader
                    back={{ href: BACK, label: "Back to protected domains" }}
                    title="Protect a domain"
                    description="A public email provider no account may claim."
                />
                {result?.error && !pending ? (
                    <FormMessage tone="danger" title={result.error} />
                ) : null}
                {pending ? (
                    <section role="alert" className="operator-question">
                        <Text weight="semibold">{`Protecting ${pending.domain} rejects these claims`}</Text>
                        <ul>
                            {pending.claims.map((claim) => (
                                <li
                                    key={`${claim.accountName}/${claim.domain}`}
                                >{`${claim.accountName}: ${claim.domain} (${claim.status})`}</li>
                            ))}
                        </ul>
                        <RouteForm aria-label={`Protect ${pending.domain} anyway`}>
                            <input type="hidden" name="domain" value={pending.domain} />
                            <input type="hidden" name="confirm" value="yes" />
                            <FormActions>
                                <Button type="submit" variant="outlined" tone="danger">
                                    Protect anyway
                                </Button>
                            </FormActions>
                        </RouteForm>
                    </section>
                ) : null}
                <RouteForm key={pending?.domain ?? "new"} aria-label="Protect a domain">
                    <TextField
                        label="Domain"
                        name="domain"
                        isRequired
                        autoComplete="off"
                        defaultValue={pending?.domain}
                    />
                    <FormActions>
                        <Button type="submit">Protect domain</Button>
                        <LinkButton variant="outlined" href={BACK}>
                            Cancel
                        </LinkButton>
                    </FormActions>
                </RouteForm>
            </ItemPage>
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    // A 404 to anyone but an operator, before anything else, as on every
    // operator page.
    await operatorJson("/api/admin/protected-domains", request);
    return { context: await loadAccountContext(request) };
}

export async function action({ request }: { request: Request }): Promise<Response | ProtectResult> {
    const form = await request.formData();
    const domain = String(form.get("domain") ?? "").trim();
    const response = await apiFetch(
        "/api/admin/protected-domains",
        { method: "POST", ...jsonBody({ domain, confirm: form.get("confirm") === "yes" }) },
        request,
    );
    const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        claims?: Claim[];
        domain?: string;
        rejectedClaims?: number;
    };
    // Accounts have already claimed it: name them and ask, rather than silently
    // rejecting someone's verified domain.
    if (response.status === 409 && body.claims)
        return { error: body.error, pendingClaims: { domain, claims: body.claims } };
    if (!response.ok) return { error: body.error ?? `${domain} could not be protected.` };
    const query = new URLSearchParams({ protected: body.domain ?? domain });
    if (body.rejectedClaims) query.set("rejected", String(body.rejectedClaims));
    return redirect(`${BACK}?${query}`);
}

export default function AdminProtectDomainRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <ProtectDomainView
            context={data.context}
            result={(result as ProtectResult | undefined) ?? null}
        />
    );
}
