import { Button, LinkButton, Panel } from "deasil-components";
import { RouteForm } from "../components/route-form.tsx";
import { Icon } from "deasil-components/icons";
import { Plus } from "lucide-react";
import { useActionData, useLoaderData } from "react-router";
import { CopyButton } from "../components/copy-button.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch } from "../lib/api.ts";
import { atLeast, type AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import "../styles/dashboard-pages.css";
import type { MetaArgs } from "../i18n/react.tsx";
import { metaT, type Translator, useT, createTranslator } from "../i18n/react.tsx";
import { loadMessages } from "../i18n/messages.server.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("accountDomains"));
}

// What GET /api/accounts/:id/domains answers with, one per domain.
export type DomainView = {
    domain: string;
    status: "unverified" | "pending" | "verified" | "rejected";
    method: "dns" | "approval" | null;
    dnsRecord: { name: string; value: string };
    rejectedReason: string | null;
    requestedAt: string | null;
    verifiedAt: string | null;
};

type DomainsResult = { notice?: string; error?: string } | null;

function statusText(domain: DomainView, ta: Translator<"account">): string {
    if (domain.status === "verified") {
        return domain.method === "dns" ? ta("verifiedDns") : ta("verifiedApproval");
    }
    if (domain.status === "pending") return ta("waitingApproval");
    if (domain.status === "rejected") return ta("approvalDeclined");
    return ta("notVerified");
}

function DomainPanel({ domain }: { domain: DomainView }) {
    const ta = useT("account");
    const verified = domain.status === "verified";

    return (
        <Panel
            heading={<span className="identifier">{domain.domain}</span>}
            surface="raised"
            className="page-panel"
        >
            <div className="stack">
                <p>
                    <strong>{statusText(domain, ta)}</strong>
                    {domain.status === "rejected" && domain.rejectedReason
                        ? `: ${domain.rejectedReason}`
                        : null}
                </p>

                {verified ? null : (
                    <>
                        {/* DNS works from every state but verified: a declined request
                judged the request, not whether the admin controls the zone. */}
                        <p>
                            {ta("publishTxt")}{" "}
                            {/* A plain anchor: the docs are a separate build on this origin,
                  so the router has no route for them. */}
                            <a href="/docs/guide/organizations#verify-by-dns">{ta("howTxt")}</a>
                        </p>
                        <dl className="dns-record">
                            <div>
                                <dt>{ta("name")}</dt>
                                <dd className="key-row">
                                    <span className="identifier key-value">
                                        {domain.dnsRecord.name}
                                    </span>
                                    <CopyButton
                                        value={domain.dnsRecord.name}
                                        label={ta("copyName")}
                                    />
                                </dd>
                            </div>
                            <div>
                                <dt>{ta("value")}</dt>
                                <dd className="key-row">
                                    <span className="identifier key-value">
                                        {domain.dnsRecord.value}
                                    </span>
                                    <CopyButton
                                        value={domain.dnsRecord.value}
                                        label={ta("copyValue")}
                                    />
                                </dd>
                            </div>
                        </dl>
                    </>
                )}

                <div className="inline-form">
                    {verified ? null : (
                        <RouteForm>
                            <input type="hidden" name="intent" value="check" />
                            <input type="hidden" name="domain" value={domain.domain} />
                            <Button type="submit" variant="outlined">
                                {ta("checkDns")}
                            </Button>
                        </RouteForm>
                    )}
                    {domain.status === "unverified" || domain.status === "rejected" ? (
                        <RouteForm>
                            <input type="hidden" name="intent" value="request" />
                            <input type="hidden" name="domain" value={domain.domain} />
                            <Button type="submit" variant="outlined">
                                {ta("requestApproval")}
                            </Button>
                        </RouteForm>
                    ) : null}
                    <RouteForm>
                        <input type="hidden" name="intent" value="remove" />
                        <input type="hidden" name="domain" value={domain.domain} />
                        <Button
                            type="submit"
                            aria-label={ta("removeNamed", { email: domain.domain })}
                            variant="outlined"
                            size="sm"
                        >
                            {ta("remove")}
                        </Button>
                    </RouteForm>
                </div>
            </div>
        </Panel>
    );
}

export function DomainsView({
    context,
    domains,
    notice = null,
    result,
}: {
    context: AccountContext;
    domains: DomainView[];
    // What the page that adds a domain sends back with: that it was added.
    notice?: string | null;
    result: DomainsResult;
}) {
    const { account } = context.me;
    const isAdmin = atLeast(account.role, "admin");
    const td = useT("dashboard");
    const ta = useT("account");

    return (
        <Shell context={context} page="account-domains">
            <header className="page-header">
                <div className="page-header-main">
                    <h1>{td("accountDomains")}</h1>
                    <p className="page-header-meta muted">
                        {ta("domainsLead", { account: account.name })}
                    </p>
                </div>
                {/* Adding a domain is a page of its own, for an admin. */}
                {isAdmin ? (
                    <div className="page-header-actions">
                        <LinkButton href="/account/domains/new">
                            <Icon icon={Plus} size="sm" />
                            {ta("addDomain")}
                        </LinkButton>
                    </div>
                ) : null}
            </header>

            {!isAdmin ? (
                <p>{ta("onlyAdminsDomains", { account: account.name })}</p>
            ) : (
                <>
                    {result?.error ? <p role="alert">{result.error}</p> : null}
                    {/* The newest thing said: what an action on this page answered, or else that a domain was just added. */}
                    {result?.notice ? (
                        <p role="status">{result.notice}</p>
                    ) : !result?.error && notice ? (
                        <p role="status">{notice}</p>
                    ) : null}

                    {domains.map((domain) => (
                        <DomainPanel key={domain.domain} domain={domain} />
                    ))}
                </>
            )}
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    const context = await loadAccountContext(request);
    // A non-admin gets the explanation, not a request the API would refuse.
    if (!atLeast(context.me.account.role, "admin"))
        return { context, domains: [] as DomainView[], notice: null };

    const response = await apiFetch(`/api/accounts/${context.me.account.id}/domains`, {}, request);
    if (!response.ok) throw new Error(`Domains responded ${response.status}`);
    const { domains } = (await response.json()) as { domains: DomainView[] };
    // Back from the page that adds one: say so, for a domain that is in the list.
    const added = new URL(request.url).searchParams.get("added");
    const { me } = context;
    const notice =
        added && domains.some((domain) => domain.domain === added)
            ? createTranslator(
                  me.locale,
                  loadMessages(me.locale, ["account"]),
                  "account",
              )("domainAdded", { domain: added })
            : null;
    return { context, domains, notice };
}

async function failure(response: Response, fallback: string): Promise<DomainsResult> {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return { error: body.error ?? fallback };
}

export async function action({ request }: { request: Request }): Promise<DomainsResult> {
    const form = await request.formData();
    const intent = form.get("intent");
    // The account comes from the session, checked by the API on every call,
    // never from a hidden form field.
    const { me } = await loadAccountContext(request);
    const ta = createTranslator(me.locale, loadMessages(me.locale, ["account"]), "account");
    const base = `/api/accounts/${me.account.id}/domains`;
    const domain = encodeURIComponent(String(form.get("domain") ?? ""));

    if (intent === "check") {
        const response = await apiFetch(`${base}/${domain}/check`, { method: "POST" }, request);
        if (!response.ok) return failure(response, ta("domainNotChecked"));
        const { outcome, domain: checked } = (await response.json()) as {
            outcome: string;
            domain: DomainView;
        };
        if (outcome === "verified")
            return { notice: ta("domainVerified", { domain: checked.domain }) };
        if (outcome === "timeout") return { notice: ta("dnsTimeout") };
        return {
            notice: ta("noTxtYet", { name: checked.dnsRecord.name }),
        };
    }

    if (intent === "request") {
        const response = await apiFetch(`${base}/${domain}/request`, { method: "POST" }, request);
        if (!response.ok) return failure(response, ta("approvalNotRequested"));
        return { notice: ta("approvalRequested") };
    }

    if (intent === "remove") {
        const response = await apiFetch(`${base}/${domain}`, { method: "DELETE" }, request);
        if (!response.ok) return failure(response, ta("domainNotRemoved"));
        return { notice: ta("domainRemoved") };
    }

    return null;
}

export default function DomainsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <DomainsView {...data} result={result ?? null} />;
}
