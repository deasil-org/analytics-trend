import { Button, Checkbox, CodeField, FormMessage, Text, TextField } from "deasil-components";
import { redirect, useActionData, useLoaderData } from "react-router";
import { AuthReassurance, AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { apiFetch, forwardCookies } from "../lib/api.ts";
import { justDoneCookie } from "../lib/just-done.ts";
import { privateMeta } from "../lib/seo.ts";
import { safeNext } from "../lib/url.ts";
import { localizePath } from "../i18n/locales.ts";
import { loadMessages, requestLocale, requestT } from "../i18n/messages.server.ts";
import { metaT, useLocalePath, useT, type MetaArgs } from "../i18n/react.tsx";

// After the password: the code.

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "auth").t("codeTitle"));
}

// A pending sign-in that ran out, or never began, starts again at the password.
const SIGN_IN_AGAIN = "/login?expired=1";

export async function loader({ request }: { request: Request }) {
    const response = await apiFetch("/api/login/pending", {}, request);
    const locale = requestLocale(request);
    if (!response.ok) throw redirect(localizePath(SIGN_IN_AGAIN, locale));
    const { email } = (await response.json()) as { email: string };
    const url = new URL(request.url);
    return {
        email,
        recovery: url.searchParams.get("recovery") === "1",
        next: safeNext(url.searchParams.get("next")),
        messages: loadMessages(locale, ["auth"]),
    };
}

export function LoginCodeForm({
    email,
    error,
    recovery,
    next,
}: {
    email: string;
    error: string | null;
    recovery: boolean;
    next: string | null;
}) {
    const t = useT("auth");
    const localePath = useLocalePath();
    return (
        <AuthShell
            title={t("codeTitle")}
            aside={<AuthReassurance />}
            after={
                <>
                    <p>
                        <a href={recovery ? "?" : "?recovery=1"}>
                            {recovery ? t("useAppCode") : t("useRecoveryCode")}
                        </a>
                    </p>
                    <p>
                        <a href={localePath("/login/lost")}>{t("lostAuthenticator")}</a>
                    </p>
                </>
            }
        >
            <RouteForm className="auth-form">
                <Text muted>{recovery ? t("recoveryLead") : t("codeLead")}</Text>
                {error ? <FormMessage tone="danger" title={error} /> : null}
                {/* Which login the code belongs to, for a password manager. An email
            input, hidden: managers pass over type="hidden". */}
                <input
                    type="email"
                    name="username"
                    autoComplete="username"
                    value={email}
                    readOnly
                    hidden
                />
                {next ? <input type="hidden" name="next" value={next} /> : null}

                {recovery ? (
                    <TextField
                        label={t("recoveryCode")}
                        name="recoveryCode"
                        isRequired
                        autoComplete="off"
                        autoFocus
                    />
                ) : (
                    <CodeField name="code" label={t("code")} autoSubmit autoFocus />
                )}
                <Checkbox name="trust" description={t("trustDescription")}>
                    {t("trustBrowser")}
                </Checkbox>
                <Button type="submit" size="lg" className="auth-submit">
                    {t("continue")}
                </Button>
            </RouteForm>
        </AuthShell>
    );
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const recoveryCode = String(form.get("recoveryCode") ?? "");
    const response = await apiFetch(
        "/api/login/code",
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                ...(recoveryCode ? { recoveryCode } : { code: String(form.get("code") ?? "") }),
                ...(form.get("trust") ? { trust: true } : {}),
            }),
        },
        request,
    );

    if (response.status === 401)
        return redirect(localizePath(SIGN_IN_AGAIN, requestLocale(request)));
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? requestT(request, "auth")("somethingWrong") };
    }

    const headers = forwardCookies(response);
    headers.append(
        "set-cookie",
        justDoneCookie("signed_in", process.env.NODE_ENV === "production"),
    );
    const next =
        safeNext(String(form.get("next") ?? "")) ??
        safeNext(new URL(request.url).searchParams.get("next")) ??
        "/projects";
    return redirect(next, { headers });
}

export default function LoginCode() {
    const { email, recovery, next } = useLoaderData<typeof loader>();
    const data = useActionData<typeof action>();
    return (
        <LoginCodeForm email={email} error={data?.error ?? null} recovery={recovery} next={next} />
    );
}
