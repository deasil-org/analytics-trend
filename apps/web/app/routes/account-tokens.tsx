import { useLocale, type MetaArgs, metaT, useT, createTranslator } from "../i18n/react.tsx";
import { RouteForm } from "../components/route-form.tsx";
import {
    Badge,
    Button,
    FormMessage,
    Link,
    LinkButton,
    Panel,
    Table,
    type TableColumn,
    Text,
} from "deasil-components";
import { PageHeader } from "deasil-components/views";
import { Icon } from "deasil-components/icons";
import { Plus } from "lucide-react";
import { redirect, useActionData, useLoaderData } from "react-router";
import { CopyButton } from "../components/copy-button.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch, apiJson } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { formatDate } from "../lib/dates.ts";
import { DOCS_URL, SITE_URL, privateMeta } from "../lib/seo.ts";
import "../styles/dashboard-pages.css";
import { loadMessages } from "../i18n/messages.server.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("accountTokens"));
}

// Who holds a token, and when each was last used, is not for a shared cache
// or a back button to keep.
export function headers() {
    return { "Cache-Control": "no-store" };
}

// Account → Access tokens: a member's own tokens and, for an
// Admin, every member's too. Making one is a page of its own
// (account-token-new.tsx). A token reaches this
// account's projects through an AI client, and nowhere else.

export type AccessToken = {
    id: string;
    name: string;
    kind: "read" | "manage";
    source: "pasted" | "oauth";
    last4: string;
    expiresAt: string;
    lastUsedAt: string | null;
    createdAt: string;
    expired: boolean;
};
export type TokensData = {
    allowed: boolean;
    canManage: boolean;
    own: AccessToken[];
    members: (AccessToken & { email: string })[];
};
export type TokensResult = { error?: string } | null;

// What each kind of token can do, by key.
const KINDS = { read: "kindRead", manage: "kindManage" } as const;

type ListedToken = AccessToken & { email?: string };

function TokenTable({
    title,
    tokens,
    timeZone,
    owner,
}: {
    title: string;
    tokens: ListedToken[];
    timeZone: string;
    owner: boolean;
}) {
    const locale = useLocale();
    const ta = useT("account");
    const columns: TableColumn[] = [
        { id: "name", label: ta("name") },
        ...(owner ? [{ id: "owner", label: ta("owner") }] : []),
        { id: "can", label: ta("can") },
        { id: "ends", label: ta("ends") },
        { id: "expires", label: ta("expires") },
        { id: "lastUsed", label: ta("lastUsed") },
        { id: "actions", label: ta("actions") },
    ];
    const cell = (token: ListedToken, column: string) => {
        switch (column) {
            case "name":
                return (
                    <>
                        {token.name}
                        {token.source === "oauth" ? (
                            <>
                                {" "}
                                <Badge>{ta("connectedApp")}</Badge>
                            </>
                        ) : null}
                    </>
                );
            case "owner":
                return token.email;
            case "can":
                return ta(KINDS[token.kind]);
            case "ends":
                // A connection has no pasted secret to end in.
                return token.source === "oauth" ? null : (
                    <span className="identifier token-end">…{token.last4}</span>
                );
            case "expires":
                return token.expired
                    ? ta("expiredOn", { day: formatDate(token.expiresAt, timeZone, locale) })
                    : formatDate(token.expiresAt, timeZone, locale);
            case "lastUsed":
                return token.lastUsedAt
                    ? formatDate(token.lastUsedAt, timeZone, locale)
                    : ta("never");
            default:
                // The one thing to do to a token here, so a button and not a menu.
                return (
                    <RouteForm>
                        <input type="hidden" name="intent" value="revoke" />
                        <input type="hidden" name="tokenId" value={token.id} />
                        <Button
                            type="submit"
                            variant="outlined"
                            size="sm"
                            aria-label={ta("revokeNamed", { name: token.name })}
                        >
                            {ta("revoke")}
                        </Button>
                    </RouteForm>
                );
        }
    };
    return (
        <Panel heading={title} surface="raised" className="page-panel">
            {tokens.length === 0 ? (
                <Text muted>{owner ? ta("noMemberTokens") : ta("noOwnTokens")}</Text>
            ) : (
                <Table
                    caption={title}
                    captionHidden
                    columns={columns}
                    rows={tokens}
                    rowKey={(token) => token.id}
                    rowLabel={(token) => token.name}
                    cell={cell}
                    narrowLayout="cards"
                />
            )}
        </Panel>
    );
}

// mcpUrl: where an AI client connects, this site's own origin plus /mcp.
export function TokensView({
    context,
    data,
    result,
    mcpUrl = `${SITE_URL}/mcp`,
}: {
    context: AccountContext;
    data: TokensData;
    result: TokensResult;
    mcpUrl?: string;
}) {
    const { account } = context.me;
    const td = useT("dashboard");
    const ta = useT("account");
    return (
        <Shell context={context} page="account-tokens">
            <PageHeader
                title={td("accountTokens")}
                description={ta("tokensLead", { account: account.name })}
                actions={
                    // Only for someone who may make one: the API would refuse anyone else.
                    data.allowed ? (
                        <LinkButton href="/account/tokens/new">
                            <Icon icon={Plus} size="sm" />
                            {ta("newToken")}
                        </LinkButton>
                    ) : null
                }
            />

            {result?.error ? <FormMessage tone="danger" title={result.error} /> : null}

            {!data.allowed ? (
                <Text>{ta("askAdminForTokens")}</Text>
            ) : (
                <>
                    {/* The address goes with a token, so it sits above them: a client
              needs both, and the page is where people look for the token. */}
                    <Panel heading={ta("connectClient")} surface="raised" className="page-panel">
                        <div className="stack">
                            <div className="key-row">
                                <Text className="identifier key-value">{mcpUrl}</Text>
                                <CopyButton value={mcpUrl} label={ta("copyAddress")} />
                            </div>
                            <Text muted>
                                {ta("giveAddress")}{" "}
                                <Link href={`${DOCS_URL}guide/connect-ai`}>
                                    {ta("connectGuide")}
                                </Link>
                            </Text>
                        </div>
                    </Panel>

                    <TokenTable
                        title={ta("yourTokens")}
                        tokens={data.own}
                        timeZone={account.timeZone}
                        owner={false}
                    />

                    {account.role === "admin" ? (
                        <TokenTable
                            title={ta("membersTokens")}
                            tokens={data.members}
                            timeZone={account.timeZone}
                            owner
                        />
                    ) : null}
                </>
            )}
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    const context = await loadAccountContext(request);
    const data = await apiJson<TokensData>(
        `/api/accounts/${context.me.account.id}/tokens`,
        {},
        request,
    );
    return { context, data, mcpUrl: `${new URL(request.url).origin}/mcp` };
}

export async function action({ request }: { request: Request }): Promise<TokensResult | Response> {
    const form = await request.formData();
    const intent = form.get("intent");
    // The account comes from the session, checked by the API, never the form.
    const { me } = await loadAccountContext(request);
    const ta = createTranslator(me.locale, loadMessages(me.locale, ["account"]), "account");
    const base = `/api/accounts/${me.account.id}/tokens`;

    if (intent === "revoke") {
        const response = await apiFetch(
            `${base}/${form.get("tokenId")}`,
            { method: "DELETE" },
            request,
        );
        if (!response.ok) return { error: ta("tokenNotRevoked") };
        return redirect("/account/tokens");
    }
    return null;
}

export default function AccountTokensRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <TokensView {...data} result={result && !(result instanceof Response) ? result : null} />
    );
}
