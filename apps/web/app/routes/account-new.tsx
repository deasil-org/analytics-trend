import { Button, TextField } from "deasil-components";
import { RouteForm } from "../components/route-form.tsx";
import { Logo } from "../components/logo.tsx";
import { BrowserTimeZone } from "../components/browser-time-zone.tsx";
import { redirect, useActionData, useLoaderData } from "react-router";
import { apiFetch, apiJson } from "../lib/api.ts";
import { privateMeta } from "../lib/seo.ts";
import "../styles/dashboard-pages.css";
import type { MetaArgs } from "../i18n/react.tsx";
import { metaT, useT } from "../i18n/react.tsx";
import { pageT } from "../i18n/page-locale.server.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "account").t("createAnAccount"));
}

// Outside the dashboard shell, because it is also where someone lands with no
// account at all, and the shell has nothing to show them.
export function NewAccountView({
    hasAccounts,
    inviteRequired,
    error,
}: {
    hasAccounts: boolean;
    inviteRequired: boolean;
    error: string | null;
}) {
    const ta = useT("account");
    return (
        <main className="auth">
            <a className="brand" href="/">
                <Logo wordmark />
            </a>
            {hasAccounts ? (
                <>
                    <h1>{ta("createAnAccount")}</h1>
                    <p>{ta("separateAccount")}</p>
                </>
            ) : (
                <>
                    <h1>{ta("notInAccount")}</h1>
                    <p>
                        {ta("loginStillHere")}{" "}
                        {inviteRequired ? ta("createWithCode") : ta("createOrOpen")}
                    </p>
                </>
            )}

            <RouteForm>
                {error ? <p role="alert">{error}</p> : null}

                <TextField
                    label={ta("accountName")}
                    name="name"
                    isRequired
                    maxLength={80}
                    autoComplete="organization"
                />

                {inviteRequired ? (
                    <TextField
                        label={ta("inviteCode")}
                        name="inviteCode"
                        isRequired
                        autoComplete="off"
                    />
                ) : null}

                <BrowserTimeZone />
                <Button type="submit">{ta("createAccountButton")}</Button>
            </RouteForm>

            {hasAccounts ? (
                <p className="auth-alt">
                    <a href="/projects">{ta("backToProjects")}</a>
                </p>
            ) : null}
        </main>
    );
}

export async function loader({ request }: { request: Request }) {
    const [response, signup] = await Promise.all([
        apiFetch("/api/me", {}, request),
        apiJson<{ inviteRequired: boolean }>("/api/signup"),
    ]);
    if (response.status === 401) throw redirect("/login");
    if (!response.ok) throw new Error(`/api/me responded ${response.status}`);
    const me = (await response.json()) as { accounts: unknown[] };
    return { hasAccounts: me.accounts.length > 0, inviteRequired: signup.inviteRequired };
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const response = await apiFetch(
        "/api/accounts",
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                name: form.get("name"),
                ...(form.get("inviteCode") ? { inviteCode: form.get("inviteCode") } : {}),
                ...(form.get("timeZone") ? { timeZone: form.get("timeZone") } : {}),
            }),
        },
        request,
    );

    if (response.status === 401) throw redirect("/login");
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? (await pageT(request, "account"))("accountNotCreated") };
    }

    const setCookie = response.headers.get("set-cookie");
    return redirect("/projects", setCookie ? { headers: { "set-cookie": setCookie } } : undefined);
}

export default function NewAccount() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <NewAccountView
            hasAccounts={data.hasAccounts}
            inviteRequired={data.inviteRequired}
            error={result?.error ?? null}
        />
    );
}
