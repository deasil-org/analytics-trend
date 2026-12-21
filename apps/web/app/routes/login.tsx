import { Button, FormMessage, TextField } from "deasil-components";
import { isSelfHosted, useSite } from "../lib/site.tsx";
import { AuthReassurance, AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { useEffect } from "react";
import { redirect, useActionData, useSearchParams } from "react-router";
import { BotTrap, caughtBot } from "../components/bot-trap.tsx";
import type { SITE_EVENTS, SiteTracker } from "../lib/analytics.ts";
import { apiFetch, forwardCookies } from "../lib/api.ts";
import { clientAddress } from "../lib/client-address.server.ts";
import { justDoneCookie } from "../lib/just-done.ts";
import { useTrackEvent } from "../lib/page-views.ts";
import { privateMeta } from "../lib/seo.ts";
import { safeNext } from "../lib/url.ts";
import { localizePath } from "../i18n/locales.ts";
import { loadMessages, requestLocale, requestT } from "../i18n/messages.server.ts";
import { metaT, useLocalePath, useT, type MetaArgs } from "../i18n/react.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "auth").t("signInTitle"));
}

export function loader({ request }: { request: Request }) {
    return { messages: loadMessages(requestLocale(request), ["auth"]) };
}

export function LoginForm({
    error,
    notice = null,
    next = null,
}: {
    error: string | null;
    notice?: string | null;
    // Where to go after signing in, such as the invitation that asked for it.
    next?: string | null;
}) {
    const t = useT("auth");
    const localePath = useLocalePath();
    // A self-hosted copy is joined by invitation: its first login signs up with
    // the setup code at the address its server printed.
    const open = !isSelfHosted(useSite());
    return (
        <AuthShell
            title={t("signInTitle")}
            alt={open ? { href: localePath("/signup"), label: t("createAccount") } : null}
            aside={<AuthReassurance />}
            after={
                <>
                    <p>
                        <a href={localePath("/forgot-password")}>{t("forgotPassword")}</a>
                    </p>
                    {open ? (
                        <p>
                            {t.rich(
                                "newHere",
                                {},
                                {
                                    signup: (chunks) => (
                                        <a href={localePath("/signup")}>{chunks}</a>
                                    ),
                                },
                            )}
                        </p>
                    ) : null}
                </>
            }
        >
            <RouteForm className="auth-form">
                {notice ? <FormMessage tone="success" title={notice} /> : null}
                {error ? <FormMessage tone="danger" title={error} /> : null}
                {next ? <input type="hidden" name="next" value={next} /> : null}

                <TextField
                    label={t("email")}
                    name="email"
                    type="email"
                    isRequired
                    autoComplete="email"
                />
                <TextField
                    label={t("password")}
                    name="password"
                    type="password"
                    isRequired
                    autoComplete="current-password"
                />

                <BotTrap />

                <Button type="submit" size="lg" className="auth-submit">
                    {t("signInTitle")}
                </Button>
            </RouteForm>
        </AuthShell>
    );
}

type SignInFailure = (typeof SITE_EVENTS.sign_in_failed.reason)[number];
export type LoginResult = { error: string; reason: SignInFailure };

export async function action({ request }: { request: Request }): Promise<LoginResult | Response> {
    const form = await request.formData();
    const locale = requestLocale(request);
    // Turned away before the API is asked, in the words a wrong password gets,
    // so a script that fills in every field learns nothing from the answer.
    if (caughtBot(form)) {
        return { error: requestT(request, "auth")("wrongEmailOrPassword"), reason: "honeypot" };
    }
    // The API limits failed sign-ins per address, and this server is the one
    // calling it: the visitor's address goes with the request, read as the
    // signup's is, or every sign-in would share this server's own. The API is
    // reachable only inside the copy, so it trusts what this server writes.
    const address = clientAddress(request.headers);
    const response = await apiFetch("/api/login", {
        method: "POST",
        headers: {
            "content-type": "application/json",
            "accept-language": locale,
            ...(address ? { "x-forwarded-for": address } : {}),
        },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });

    // Too many failed attempts: the API's own words, in the page's language.
    // Saying the password is wrong would send someone with the right one to reset it.
    if (response.status === 429) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return {
            error: body.error ?? requestT(request, "auth")("wrongEmailOrPassword"),
            reason: "limit",
        };
    }

    // The API deliberately answers the same way for an unknown email and a wrong
    // password, and this message must not undo that by being more specific.
    if (!response.ok) {
        return { error: requestT(request, "auth")("wrongEmailOrPassword"), reason: "rejected" };
    }

    // The password alone signs in only a browser trusted for 30 days; otherwise
    // the code, or setup for a login with none yet.
    const { step } = (await response.json()) as { step: "code" | "setup" | "done" };
    const headers = forwardCookies(response);
    const next = safeNext(String(form.get("next") ?? ""));
    if (step !== "done") {
        const query = next ? `?next=${encodeURIComponent(next)}` : "";
        return redirect(localizePath(`/login/${step}${query}`, locale), { headers });
    }
    // The next page counts the sign-in, as it counts a signup.
    headers.append(
        "set-cookie",
        justDoneCookie("signed_in", process.env.NODE_ENV === "production"),
    );
    return redirect(next ?? "/projects", { headers });
}

// A failed sign-in with its broad reason, once per submission, and a finished
// password reset, once per arrival from the reset page. Neither carries
// anything about the address.
export function useLoginEvents(
    result: LoginResult | undefined,
    reset: boolean,
    track: SiteTracker,
): void {
    useEffect(() => {
        if (result) track("sign_in_failed", { reason: result.reason });
    }, [result, track]);
    useEffect(() => {
        if (reset) track("password_reset_completed");
    }, [reset, track]);
}

export default function Login() {
    const data = useActionData<typeof action>();
    const [params] = useSearchParams();
    // Set by the reset page's redirect, so the person arriving here knows the
    // change took and that signing in again is expected, not a sign of failure.
    const reset = params.get("reset") === "1";
    useLoginEvents(data, reset, useTrackEvent());
    // Set when a sign-in waited too long for its code.
    const expired = params.get("expired") === "1";
    const t = useT("auth");
    const notice = reset ? t("passwordChanged") : expired ? t("tookTooLong") : null;
    return (
        <LoginForm
            error={data?.error ?? null}
            notice={notice}
            next={safeNext(params.get("next"))}
        />
    );
}
