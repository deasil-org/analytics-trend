import {
    Button,
    CopyButton,
    FormActions,
    FormMessage,
    LinkButton,
    Radio,
    RadioGroup,
    Select,
    Text,
    TextField,
} from "deasil-components";
import { useId } from "react";
import { useActionData, useLoaderData } from "react-router";
import { ItemHeader, ItemPage, RouteForm } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { type MetaArgs, metaT, useT, createTranslator } from "../i18n/react.tsx";
import { apiFetch, apiJson } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { DOCS_URL, privateMeta } from "../lib/seo.ts";
import type { AccessToken, TokensData } from "./account-tokens.tsx";
import "../styles/dashboard-pages.css";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "account").t("createToken"));
}

// A just-made secret is on this page once; the back button must not bring it
// back from a cache.
export function headers() {
    return { "Cache-Control": "no-store" };
}

/** What the member may make: any token at all, and the kind that changes goals and funnels. */
export type MayMakeTokens = Pick<TokensData, "allowed" | "canManage">;
export type NewTokenResult = {
    error?: string;
    created?: { secret: string; token: AccessToken };
} | null;

// What each kind of token can do, and how long one lasts, by key.
const KINDS = { read: "kindRead", manage: "kindManage" } as const;
const EXPIRIES = [
    ["1w", "expiry1w"],
    ["2w", "expiry2w"],
    ["1m", "expiry1m"],
    ["6m", "expiry6m"],
] as const;

const BACK = "/account/tokens";

/**
 * Account → Access tokens → New token: the form that makes a token, on a page of its own. Once one is made the
 * page shows its secret in place of the form, the one time it can be shown,
 * with the way back to the tokens.
 */
export function NewTokenView({
    context,
    may,
    result,
}: {
    context: AccountContext;
    may: MayMakeTokens;
    result: NewTokenResult;
}) {
    const ta = useT("account");
    const readyId = useId();
    const created = result?.created;
    const title = created ? ta("tokenReady", { name: created.token.name }) : ta("createToken");
    const guide = `${DOCS_URL}guide/connect-ai`;
    return (
        <Shell context={context} page="account-tokens">
            <ItemPage>
                <ItemHeader back={{ href: BACK, label: ta("backToTokens") }} title={title} />
                {!may.allowed ? (
                    <Text>{ta("askAdminForTokens")}</Text>
                ) : created ? (
                    <section role="status" aria-label={title} id={readyId} className="shown-once">
                        <div className="shown-once-value">
                            <code>{created.secret}</code>
                            <CopyButton
                                value={created.secret}
                                label={ta("copyToken")}
                                variant="outlined"
                                size="sm"
                            />
                        </div>
                        <Text>
                            {ta.rich(
                                "onlyTimeShown",
                                {},
                                {
                                    strong: (chunks) => <strong>{chunks}</strong>,
                                    link: (chunks) => <a href={guide}>{chunks}</a>,
                                },
                            )}
                        </Text>
                        <div>
                            <LinkButton href={BACK}>{ta("backToTokens")}</LinkButton>
                        </div>
                    </section>
                ) : (
                    <>
                        {result?.error ? <FormMessage tone="danger" title={result.error} /> : null}
                        <RouteForm aria-label={title}>
                            <TextField
                                label={ta("name")}
                                name="name"
                                isRequired
                                maxLength={60}
                                placeholder={ta("tokenPlaceholder")}
                                autoComplete="off"
                            />
                            <RadioGroup label={ta("whatItCanDo")} name="kind" defaultValue="read">
                                <Radio value="read">{ta(KINDS.read)}</Radio>
                                {may.canManage ? (
                                    <Radio value="manage">{ta(KINDS.manage)}</Radio>
                                ) : null}
                            </RadioGroup>
                            <Select
                                label={ta("expiresAfter")}
                                name="expiry"
                                defaultSelectedKey="1w"
                                items={EXPIRIES.map(([value, label]) => ({
                                    id: value,
                                    label: ta(label),
                                }))}
                            />
                            <FormActions>
                                <Button type="submit">{ta("createTokenButton")}</Button>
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
    const context = await loadAccountContext(request);
    // Only what the member may make: this page lists no tokens.
    const { allowed, canManage } = await apiJson<TokensData>(
        `/api/accounts/${context.me.account.id}/tokens`,
        {},
        request,
    );
    return { context, may: { allowed, canManage } };
}

export async function action({ request }: { request: Request }): Promise<NewTokenResult> {
    const form = await request.formData();
    // The account comes from the session, checked by the API, never the form.
    const { me } = await loadAccountContext(request);
    const ta = createTranslator(me.locale, loadMessages(me.locale, ["account"]), "account");
    const response = await apiFetch(
        `/api/accounts/${me.account.id}/tokens`,
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                name: form.get("name"),
                kind: form.get("kind"),
                expiry: form.get("expiry"),
            }),
        },
        request,
    );
    const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        secret?: string;
        token?: AccessToken;
    };
    if (!response.ok || !body.secret || !body.token)
        return { error: body.error ?? ta("tokenNotMade") };
    // Answered, not redirected: a redirect would drop the secret, and this is
    // the one time it can be shown.
    return { created: { secret: body.secret, token: body.token } };
}

export default function NewTokenRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <NewTokenView context={data.context} may={data.may} result={result ?? null} />;
}
