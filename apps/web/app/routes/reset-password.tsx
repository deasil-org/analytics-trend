import { Button, FormMessage, TextField } from "deasil-components";
import { AuthReassurance, AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { redirect, useActionData, useLoaderData } from "react-router";
import { apiFetch } from "../lib/api.ts";
import { privateMeta } from "../lib/seo.ts";
import { localizePath } from "../i18n/locales.ts";
import { loadMessages, requestLocale, requestT } from "../i18n/messages.server.ts";
import { metaT, useLocalePath, useT, type MetaArgs } from "../i18n/react.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return [
        ...privateMeta(metaT(matches, "auth").t("newPasswordTitle")),
        // The token is in this page's URL. Browsers already trim the referrer to an
        // origin for cross-site requests by default, but this page loads fonts from
        // another host and has links on it, and the cost of being wrong about every
        // browser is a working password-reset link in someone else's access log.
        { name: "referrer", content: "no-referrer" },
    ];
}

export function ResetPasswordForm({
    token,
    error,
}: {
    token: string | null;
    error: string | null;
}) {
    const t = useT("auth");
    const localePath = useLocalePath();
    const request = (chunks: React.ReactNode) => (
        <a href={localePath("/forgot-password")}>{chunks}</a>
    );
    return (
        <AuthShell
            title={t("newPasswordTitle")}
            alt={{ href: localePath("/login"), label: t("signInTitle") }}
            aside={<AuthReassurance />}
            after={<p>{t.rich("linkExpiredAsk", {}, { request })}</p>}
        >
            {token ? (
                <RouteForm className="auth-form">
                    {error ? <FormMessage tone="danger" title={error} /> : null}

                    <input type="hidden" name="token" value={token} />

                    <TextField
                        label={t("newPassword")}
                        name="password"
                        type="password"
                        isRequired
                        minLength={12}
                        autoComplete="new-password"
                        description={t("newPasswordRule")}
                    />

                    <Button type="submit" size="lg" className="auth-submit">
                        {t("setNewPassword")}
                    </Button>
                </RouteForm>
            ) : (
                <p role="alert" className="auth-message" data-tone="danger">
                    {t.rich("linkIncomplete", {}, { request })}
                </p>
            )}
        </AuthShell>
    );
}

export function loader({ request }: { request: Request }) {
    return {
        token: new URL(request.url).searchParams.get("token"),
        messages: loadMessages(requestLocale(request), ["auth"]),
    };
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const response = await apiFetch("/api/password-reset/confirm", {
        method: "POST",
        headers: { "content-type": "application/json", "accept-language": requestLocale(request) },
        body: JSON.stringify({ token: form.get("token"), password: form.get("password") }),
    });

    // To sign-in rather than signing the person straight in. Every older session
    // was just ended, including any this browser held, and typing the new
    // password once is also the check that it was typed as intended.
    if (response.status === 204)
        return redirect(localizePath("/login?reset=1", requestLocale(request)));

    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return { error: body.error ?? requestT(request, "auth")("resetFailed") };
}

export default function ResetPassword() {
    const { token } = useLoaderData<typeof loader>();
    const data = useActionData<typeof action>();
    return <ResetPasswordForm token={token} error={data?.error ?? null} />;
}
