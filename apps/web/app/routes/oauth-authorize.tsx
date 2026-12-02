import {
    Button,
    FormActions,
    FormMessage,
    LinkButton,
    Radio,
    RadioGroup,
    Select,
    Text,
} from "deasil-components";
import { useState } from "react";
import { redirect, useActionData, useLoaderData } from "react-router";
import { AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { apiFetch, busy } from "../lib/api.ts";
import { privateMeta } from "../lib/seo.ts";
import "../styles/auth-actions.css";
import { localeOr, type Locale } from "../i18n/locales.ts";
import { loadMessages } from "../i18n/messages.server.ts";
import { pageT } from "../i18n/page-locale.server.ts";
import { createTranslator, metaT, useT, type MetaArgs } from "../i18n/react.tsx";

// The approval page: where a signed-in person decides
// whether an app may connect, in the login's language. The API says what the
// request is and whether it may be shown; this page shows it and posts the
// decision. Allow and Cancel both go back to the app, by the redirect the API
// answers with.

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "connect").t("title"));
}

// A decision page is never replayed from a cache.
export function headers() {
    return { "Cache-Control": "no-store" };
}

export type Described = {
    client: { name: string; host: string; local: boolean };
    scope: "read" | "manage";
    accounts: { id: string; name: string; role: string; mayUse: boolean; canManage: boolean }[];
};

// The request's own parameters, carried through the form so the decision is
// judged against exactly what the app asked.
const PARAMS = [
    "response_type",
    "client_id",
    "redirect_uri",
    "code_challenge",
    "code_challenge_method",
    "scope",
    "state",
    "resource",
] as const;
type Params = Partial<Record<(typeof PARAMS)[number], string>>;

const EXPIRIES = [
    ["1w", "expiry1w"],
    ["2w", "expiry2w"],
    ["1m", "expiry1m"],
    ["6m", "expiry6m"],
] as const;

function pick(source: { get(name: string): unknown }): Params {
    const params: Params = {};
    for (const name of PARAMS) {
        const value = source.get(name);
        if (typeof value === "string") params[name] = value;
    }
    return params;
}

/** The language of the signed-in login, which wins over the address's. */
async function loginLocale(request: Request): Promise<Locale> {
    try {
        const response = await apiFetch("/api/me/locale", {}, request);
        if (!response.ok) return "en";
        return localeOr(((await response.json()) as { locale?: unknown }).locale);
    } catch {
        return "en";
    }
}

export async function loader({ request }: { request: Request }) {
    const url = new URL(request.url);
    const response = await apiFetch(`/api/oauth/authorize${url.search}`, {}, request);
    // Signed out: sign in, then come back to the very same request. Encoded
    // whole, so the app's own redirect address keeps its ? and &.
    if (response.status === 401)
        throw redirect(`/login?next=${encodeURIComponent(url.pathname + url.search)}`);
    if (response.status === 503) throw busy(response);
    if (response.status !== 200 && response.status !== 400 && response.status !== 429) {
        throw new Error(`/api/oauth/authorize responded ${response.status}`);
    }
    const body = (await response.json()) as Partial<Described> & {
        redirect?: string;
        error?: string;
    };
    const locale = await loginLocale(request);
    const messages = loadMessages(locale, ["connect", "account"]);
    const params = pick(url.searchParams);

    // The app's own fault, which it is sent back to fix: by a link the person
    // follows, never at once. Anyone may register an app and name its return
    // address, so an automatic redirect would make this page a link that
    // starts here and lands on anyone's site.
    if (response.status === 400 && typeof body.redirect === "string") {
        const t = createTranslator(locale, messages, "connect");
        return {
            described: null,
            params,
            error: t("appRequestRefused"),
            back: body.redirect,
            messages,
        };
    }
    if (response.ok)
        return { described: body as Described, params, error: null, back: null, messages };
    if (typeof body.error !== "string")
        throw new Error(`/api/oauth/authorize responded ${response.status} without an error`);
    return { described: null, params, error: body.error, back: null, messages };
}

export function ConnectView({
    described,
    params,
    error,
    back = null,
}: {
    described: Described | null;
    params: Params;
    error: string | null;
    back?: string | null;
}) {
    const t = useT("connect");
    const ta = useT("account");
    const usable = described?.accounts.filter((account) => account.mayUse) ?? [];
    // With no account to name, when the app asked for the wider access the
    // first account that may give it is the one offered.
    const first =
        (described?.scope === "manage" ? usable.find((account) => account.canManage) : undefined) ??
        usable[0];
    const [accountId, setAccountId] = useState(first?.id ?? "");
    // Manage is the app's own ask, never a default of ours: it starts chosen
    // only when asked for, and only where this account may give it.
    const [kind, setKind] = useState<"read" | "manage">(described?.scope ?? "read");

    if (!described) {
        return (
            <AuthShell title={t("invalidTitle")}>
                <FormMessage tone="danger" title={error ?? t("invalidTitle")} />
                {back ? (
                    <FormActions>
                        <LinkButton variant="outlined" href={back}>
                            {t("backTo", { host: new URL(back).host })}
                        </LinkButton>
                    </FormActions>
                ) : null}
            </AuthShell>
        );
    }

    const account = usable.find((candidate) => candidate.id === accountId) ?? first;
    const canManage = account?.canManage ?? false;
    const chosen = kind === "manage" && canManage ? "manage" : "read";
    const strong = { strong: (chunks: React.ReactNode) => <strong>{chunks}</strong> };

    return (
        <AuthShell title={t("title")}>
            <RouteForm className="auth-form">
                {PARAMS.map((name) =>
                    params[name] === undefined ? null : (
                        <input key={name} type="hidden" name={name} value={params[name]} />
                    ),
                )}
                <Text muted>{t.rich("wantsAccess", { app: described.client.name }, strong)}</Text>
                <Text>{t.rich("sendsBackTo", { host: described.client.host }, strong)}</Text>
                {described.client.local ? (
                    // A warning, which the library's FormMessage has no tone for.
                    <p role="note" className="auth-message" data-tone="warning">
                        {t("localWarning")}
                    </p>
                ) : null}
                {error ? <FormMessage tone="danger" title={error} /> : null}

                {account ? (
                    <>
                        {usable.length > 1 ? (
                            <Select
                                label={t("account")}
                                name="accountId"
                                selectedKey={account.id}
                                onSelectionChange={(key) => setAccountId(String(key))}
                                items={usable.map((option) => ({
                                    id: option.id,
                                    label: option.name,
                                }))}
                            />
                        ) : (
                            <>
                                <input type="hidden" name="accountId" value={account.id} />
                                <Text>
                                    {t("account")}: <strong>{account.name}</strong>
                                </Text>
                            </>
                        )}
                        <RadioGroup
                            label={t("access")}
                            name="kind"
                            value={chosen}
                            onChange={(value) => setKind(value === "manage" ? "manage" : "read")}
                        >
                            <Radio value="read">{t("accessRead")}</Radio>
                            {canManage ? <Radio value="manage">{t("accessManage")}</Radio> : null}
                        </RadioGroup>
                        <Select
                            label={t("staysConnected")}
                            name="expiry"
                            defaultSelectedKey="1m"
                            items={EXPIRIES.map(([value, label]) => ({
                                id: value,
                                label: ta(label),
                            }))}
                        />
                    </>
                ) : (
                    <>
                        <Text>{t("notAllowed")}</Text>
                        <Text>{ta("askAdminForTokens")}</Text>
                    </>
                )}

                <FormActions>
                    {account ? (
                        <Button type="submit" name="decision" value="allow">
                            {t("allow")}
                        </Button>
                    ) : null}
                    <Button type="submit" name="decision" value="deny" variant="outlined">
                        {t("cancel")}
                    </Button>
                </FormActions>
            </RouteForm>
        </AuthShell>
    );
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const body: Record<string, string> = pick(form);
    for (const name of ["decision", "accountId", "kind", "expiry"]) {
        const value = form.get(name);
        if (typeof value === "string") body[name] = value;
    }
    const response = await apiFetch(
        "/api/oauth/authorize",
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
        },
        request,
    );
    // The session ended while the page was open: sign in, then come back to the
    // same request, which the form carried.
    if (response.status === 401)
        return redirect(
            `/login?next=${encodeURIComponent(`/oauth/authorize?${new URLSearchParams(pick(form))}`)}`,
        );
    if (response.status === 503) throw busy(response);
    const answer = (await response.json().catch(() => ({}))) as {
        redirect?: unknown;
        error?: unknown;
    };
    if (typeof answer.redirect === "string") return redirect(answer.redirect);
    return {
        error:
            typeof answer.error === "string"
                ? answer.error
                : (await pageT(request, "auth"))("somethingWrong"),
    };
}

export default function OAuthAuthorize() {
    const { described, params, error: failure, back } = useLoaderData<typeof loader>();
    const data = useActionData<typeof action>();
    return (
        <ConnectView
            described={described}
            params={params}
            error={data?.error ?? failure}
            back={back}
        />
    );
}
