import { Button, FormActions, FormMessage, LinkButton, Text, TextField } from "deasil-components";
import { redirect, useActionData, useLoaderData } from "react-router";
import { ItemHeader, ItemPage, RouteForm } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { type MetaArgs, metaT, useT, createTranslator } from "../i18n/react.tsx";
import { apiFetch } from "../lib/api.ts";
import { atLeast, type AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import type { DomainView } from "./account-domains.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "account").t("addDomainTitle"));
}

const BACK = "/account/domains";

/**
 * Account → Domains → Add a domain: the form that
 * adds one, on a page of its own. Once it is added the admin is back on
 * Domains, which says so and shows the record to publish.
 */
export function NewDomainView({
    context,
    error,
}: {
    context: AccountContext;
    error: string | null;
}) {
    const ta = useT("account");
    const { account } = context.me;
    const title = ta("addDomainTitle");
    return (
        <Shell context={context} page="account-domains">
            <ItemPage>
                <ItemHeader back={{ href: BACK, label: ta("backToDomains") }} title={title} />
                {!atLeast(account.role, "admin") ? (
                    // Said plainly rather than offering a form the API would refuse.
                    <Text>{ta("onlyAdminsDomains", { account: account.name })}</Text>
                ) : (
                    <>
                        {error ? <FormMessage tone="danger" title={error} /> : null}
                        <RouteForm aria-label={title}>
                            <TextField
                                label={ta("domain")}
                                name="domain"
                                isRequired
                                placeholder="acme.com"
                                autoComplete="off"
                            />
                            <FormActions>
                                <Button type="submit">{ta("addDomain")}</Button>
                                <LinkButton variant="outlined" href={BACK}>
                                    {ta("cancel")}
                                </LinkButton>
                            </FormActions>
                        </RouteForm>
                    </>
                )}
            </ItemPage>
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    return { context: await loadAccountContext(request) };
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    // The account comes from the session, checked by the API, never the form.
    const { me } = await loadAccountContext(request);
    const response = await apiFetch(
        `/api/accounts/${me.account.id}/domains`,
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ domain: form.get("domain") }),
        },
        request,
    );
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return {
            error:
                body.error ??
                createTranslator(
                    me.locale,
                    loadMessages(me.locale, ["account"]),
                    "account",
                )("domainNotAdded"),
        };
    }
    // Back to Domains, naming the domain as the API stored it, so the list can
    // say it was added beside the record to publish.
    const { domain } = (await response.json()) as { domain: DomainView };
    return redirect(`${BACK}?added=${encodeURIComponent(domain.domain)}`);
}

export default function NewDomainRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <NewDomainView
            context={data.context}
            error={result && "error" in result ? result.error : null}
        />
    );
}
