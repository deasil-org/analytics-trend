import { Button, FormMessage, Text, TextField } from "deasil-components";
import { AuthReassurance, AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { useEffect } from "react";
import { useActionData } from "react-router";
import { BotTrap, caughtBot } from "../components/bot-trap.tsx";
import type { SiteTracker } from "../lib/analytics.ts";
import { apiFetch } from "../lib/api.ts";
import { useTrackEvent } from "../lib/page-views.ts";
import { privateMeta } from "../lib/seo.ts";
import { loadMessages, requestLocale, requestT } from "../i18n/messages.server.ts";
import { metaT, useLocalePath, useT, type MetaArgs } from "../i18n/react.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "auth").t("forgotTitle"));
}

export function loader({ request }: { request: Request }) {
    return { messages: loadMessages(requestLocale(request), ["auth"]) };
}

export function ForgotPasswordForm({ sent, error }: { sent: boolean; error: string | null }) {
    const t = useT("auth");
    const localePath = useLocalePath();
    return (
        <AuthShell
            title={t("forgotTitle")}
            alt={{ href: localePath("/login"), label: t("signInTitle") }}
            aside={<AuthReassurance />}
            after={
                <p>
                    {t.rich(
                        "remembered",
                        {},
                        { signin: (chunks) => <a href={localePath("/login")}>{chunks}</a> },
                    )}
                </p>
            }
        >
            {sent ? (
                // The same words whether or not the address holds an account. Saying
                // "we sent it" only when it exists would make this page a way to ask
                // which addresses are customers.
                <FormMessage tone="success" title={t("resetSent")} />
            ) : (
                <RouteForm className="auth-form">
                    {error ? <FormMessage tone="danger" title={error} /> : null}

                    <Text muted>{t("forgotLead")}</Text>

                    <TextField
                        label={t("email")}
                        name="email"
                        type="email"
                        isRequired
                        autoComplete="email"
                    />

                    <BotTrap />

                    <Button type="submit" size="lg" className="auth-submit">
                        {t("sendLink")}
                    </Button>
                </RouteForm>
            )}
        </AuthShell>
    );
}

export type ForgotResult = { sent: boolean; error: string | null; bot: boolean };

export async function action({ request }: { request: Request }): Promise<ForgotResult> {
    const form = await request.formData();
    // A script that filled in every field is told what a person is told, so it
    // learns nothing, but no email goes out and no request is counted.
    if (caughtBot(form)) return { sent: true, error: null, bot: true };

    const response = await apiFetch("/api/password-reset", {
        method: "POST",
        headers: { "content-type": "application/json", "accept-language": requestLocale(request) },
        body: JSON.stringify({ email: form.get("email") }),
    });

    if (response.status === 400) {
        const body = (await response.json()) as { error?: string };
        return {
            sent: false,
            error: body.error ?? requestT(request, "auth")("enterSignupEmail"),
            bot: false,
        };
    }

    // Anything else, including a server error, reads as sent. The request is
    // fire-and-forget on the API side for the same enumeration reason, and a
    // failure there is logged for the operator rather than shown here.
    return { sent: true, error: null, bot: false };
}

// Once per form that went, whether or not the address has an account: the page
// cannot tell, and the event must not either. A form a script filled in is not
// a request anyone made.
export function usePasswordResetRequested(
    result: { sent: boolean; bot?: boolean } | undefined,
    track: SiteTracker,
): void {
    useEffect(() => {
        if (result?.sent && !result.bot) track("password_reset_requested");
    }, [result, track]);
}

export default function ForgotPassword() {
    const data = useActionData<typeof action>();
    usePasswordResetRequested(data, useTrackEvent());
    return <ForgotPasswordForm sent={data?.sent ?? false} error={data?.error ?? null} />;
}
