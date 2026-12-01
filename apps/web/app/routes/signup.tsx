import { Button, Checkbox, FormMessage, Text, TextField } from "deasil-components";
import { isSelfHosted, useSite } from "../lib/site.tsx";
import { AuthReassurance, AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { BrowserTimeZone } from "../components/browser-time-zone.tsx";
import { useEffect } from "react";
import { redirect, useActionData, useLoaderData } from "react-router";
import type { SITE_EVENTS, SiteTracker } from "../lib/analytics.ts";
import { apiFetch, apiJson, forwardCookies } from "../lib/api.ts";
import { useTrackEvent } from "../lib/page-views.ts";
import { clientAddress } from "../lib/client-address.server.ts";
import { signupLimit } from "../lib/signup-limit.server.ts";
import { privateMeta } from "../lib/seo.ts";
import { justDoneCookie } from "../lib/just-done.ts";
import { localizePath } from "../i18n/locales.ts";
import { loadMessages, requestLocale, requestT } from "../i18n/messages.server.ts";
import { metaT, useLocalePath, useT, type MetaArgs } from "../i18n/react.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "auth").t("signupTitle"));
}

export type SignupGate = "open" | "invite" | "setup" | "closed";

export function SignupForm({
    error,
    inviteRequired,
    gate = inviteRequired ? "invite" : "open",
}: {
    error: string | null;
    inviteRequired: boolean;
    gate?: SignupGate;
}) {
    const t = useT("auth");
    const localePath = useLocalePath();
    const site = useSite();
    const selfHosted = isSelfHosted(site);
    // A self-hosted copy with a login is closed: people join by invitation.
    if (gate === "closed") {
        return (
            <AuthShell
                title={t("signupTitle")}
                alt={{ href: localePath("/login"), label: t("signInTitle") }}
            >
                <p role="status">{t("signupClosed")}</p>
            </AuthShell>
        );
    }
    // Whose terms signing up accepts: ours, a self-hosted copy's own, or none,
    // when its host set none and it says who runs it instead.
    const legal = selfHosted
        ? site.terms
        : { terms: localePath("/terms"), privacy: localePath("/privacy") };
    return (
        <AuthShell
            title={t("signupTitle")}
            alt={{ href: localePath("/login"), label: t("signInTitle") }}
            aside={<AuthReassurance trial={!selfHosted} />}
            after={
                <p>
                    {t.rich(
                        "alreadyHave",
                        {},
                        { signin: (chunks) => <a href={localePath("/login")}>{chunks}</a> },
                    )}
                </p>
            }
        >
            <RouteForm className="auth-form">
                {/* role="alert" so a screen reader announces the failure rather than
            leaving someone to wonder why nothing happened. */}
                {error ? <FormMessage tone="danger" title={error} /> : null}

                {/* Only while signup is by invite code, set in
            monospace, where a mistyped one is visible. */}
                {gate === "setup" ? (
                    <TextField
                        label={t("setupCode")}
                        name="inviteCode"
                        isRequired
                        autoComplete="off"
                        className="invite-code"
                        description={t("setupCodeHint")}
                    />
                ) : inviteRequired ? (
                    <TextField
                        label={t("inviteCode")}
                        name="inviteCode"
                        isRequired
                        autoComplete="off"
                        className="invite-code"
                    />
                ) : null}

                <TextField
                    label={t("accountName")}
                    name="accountName"
                    isRequired
                    autoComplete="organization"
                />
                <TextField
                    label={t("email")}
                    name="email"
                    type="email"
                    isRequired
                    autoComplete="email"
                />
                {/* The rule is stated before submission, not after. Telling someone the
            rule only once they have broken it is a small cruelty that costs
            nothing to avoid, and the description is read out with the field. */}
                <TextField
                    label={t("password")}
                    name="password"
                    type="password"
                    isRequired
                    minLength={12}
                    autoComplete="new-password"
                    description={t("passwordRule")}
                />

                {/* For bots that fill in every field. Off-screen, out of the tab order
            and hidden from screen readers, so a person never meets it; one that
            arrives filled in is turned away without reaching the API. */}
                <div className="visually-hidden" aria-hidden="true">
                    <label htmlFor="leave_blank">{t("leaveBlank")}</label>
                    <input id="leave_blank" name="leave_blank" tabIndex={-1} autoComplete="off" />
                </div>

                <BrowserTimeZone />
                {/* Consent under CASL starts unticked, and only a tick gives it
. */}
                {/* Nobody sends a self-hosted copy's users product news. */}
                {selfHosted ? null : <Checkbox name="productNews">{t("productNews")}</Checkbox>}
                <Text size="sm" muted>
                    {legal
                        ? t.rich(
                              "acceptsTerms",
                              {},
                              {
                                  terms: (chunks) => <a href={legal.terms}>{chunks}</a>,
                                  privacy: (chunks) => <a href={legal.privacy}>{chunks}</a>,
                              },
                          )
                        : t("runBy", { organisation: site.organisation ?? "" })}
                </Text>
                <Button type="submit" size="lg" className="auth-submit">
                    {t("createAccount")}
                </Button>
            </RouteForm>
        </AuthShell>
    );
}

export async function loader({ request }: { request: Request }) {
    const { inviteRequired, gate } = await apiJson<{ inviteRequired: boolean; gate?: SignupGate }>(
        "/api/signup",
    );
    return {
        inviteRequired,
        gate: gate ?? (inviteRequired ? "invite" : "open"),
        messages: loadMessages(requestLocale(request), ["auth"]),
    };
}

type SignupFailure = (typeof SITE_EVENTS.signup_failed.reason)[number];
export type SignupResult = { error: string; reason: SignupFailure };

// From the API's status alone, so the event can never carry its message.
function reasonFor(status: number): SignupFailure {
    if (status === 409) return "email_taken";
    if (status === 400 || status === 403) return "invalid";
    return "error";
}

export async function action({ request }: { request: Request }): Promise<SignupResult | Response> {
    const form = await request.formData();
    const t = requestT(request, "auth");
    const locale = requestLocale(request);
    if (String(form.get("leave_blank") ?? "") !== "")
        return { error: t("couldNotCreate"), reason: "honeypot" };

    // Checked here because this action is the only public way to sign up: the
    // proxy does not route /api/signup from outside. The place is taken before
    // the API is asked and given back if the signup fails, so requests sent at
    // once cannot all pass, and a form sent back with a mistake uses nothing up.
    const address = clientAddress(request.headers);
    const giveBack = address ? signupLimit.take(address) : undefined;
    if (giveBack === null) return { error: t("tooManySignups"), reason: "limit" };

    const inviteCode = form.get("inviteCode");
    // Only the page's language, not the browser's cookies: signing up starts
    // a sign-in of its own.
    const response = await apiFetch("/api/signup", {
        method: "POST",
        headers: { "content-type": "application/json", "accept-language": locale },
        body: JSON.stringify({
            ...(inviteCode ? { inviteCode } : {}),
            accountName: form.get("accountName"),
            ...(form.get("timeZone") ? { timeZone: form.get("timeZone") } : {}),
            email: form.get("email"),
            password: form.get("password"),
            ...(form.get("productNews") ? { productNews: true } : {}),
            // The page's language becomes the login's.
            locale,
        }),
    }).catch((error: unknown) => {
        // No account was made, so the place goes back before the error does.
        giveBack?.();
        throw error;
    });

    if (!response.ok) {
        giveBack?.();
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? t("somethingWrong"), reason: reasonFor(response.status) };
    }

    // Hand the API's cookie straight back to the browser: the sign-in waits for
    // two-factor setup, then opens the new account, rather
    // than facing a login form for credentials typed ten seconds ago.
    const headers = forwardCookies(response);
    // The next page counts the signup.
    headers.append(
        "set-cookie",
        justDoneCookie("signed_up", process.env.NODE_ENV === "production"),
    );
    return redirect(localizePath("/login/setup", locale), { headers });
}

// Once per failed submission: each one is a new result, while a page that
// renders again keeps the same one.
export function useSignupFailed(result: SignupResult | undefined, track: SiteTracker): void {
    useEffect(() => {
        if (result) track("signup_failed", { reason: result.reason });
    }, [result, track]);
}

export default function Signup() {
    const { inviteRequired, gate } = useLoaderData<typeof loader>();
    const data = useActionData<typeof action>();
    useSignupFailed(data, useTrackEvent());
    return <SignupForm error={data?.error ?? null} inviteRequired={inviteRequired} gate={gate} />;
}
