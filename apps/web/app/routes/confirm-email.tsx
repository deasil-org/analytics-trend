import { Button, FormMessage, Text } from "deasil-components";
import { useEffect } from "react";
import { Form, useActionData, useLoaderData } from "react-router";
import type { SiteTracker } from "../lib/analytics.ts";
import { useTrackEvent } from "../lib/page-views.ts";
import { apiFetch } from "../lib/api.ts";
import { privateMeta } from "../lib/seo.ts";
import { AuthShell } from "../components/auth-shell.tsx";
import type { MetaArgs } from "../i18n/react.tsx";
import { metaT, useT, useLocalePath } from "../i18n/react.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return [
        ...privateMeta(metaT(matches, "links").t("confirmTitle")),
        // The link's token is in this page's URL, as it is on the password reset
        // page, and for the same reason it goes in no referrer.
        { name: "referrer", content: "no-referrer" },
    ];
}

export type ConfirmState =
    | { email: string }
    | { confirmed: true }
    | { dead: true; signedIn: boolean };

// Opening the link shows this page and changes nothing. Mail scanners follow
// links, so only the button's POST confirms.
export function ConfirmEmailView({ state }: { state: ConfirmState }) {
    const tl = useT("links");
    const localePath = useLocalePath();
    return (
        <AuthShell
            title={tl("confirmTitle")}
            after={
                "confirmed" in state ? (
                    <p>
                        <a href="/projects">{tl("goToProjects")}</a>
                    </p>
                ) : "dead" in state && !state.signedIn ? (
                    <p>
                        {tl.rich(
                            "signInForLink",
                            {},
                            { signin: (chunks) => <a href={localePath("/login")}>{chunks}</a> },
                        )}
                    </p>
                ) : null
            }
        >
            {"email" in state ? (
                <Form method="post" className="auth-form">
                    <Text muted>
                        {tl.rich(
                            "confirmLead",
                            { email: state.email },
                            { strong: (chunks) => <strong>{chunks}</strong> },
                        )}
                    </Text>
                    <Button type="submit" size="lg" className="auth-submit">
                        {tl("confirm")}
                    </Button>
                </Form>
            ) : "confirmed" in state ? (
                <FormMessage tone="success" title={tl("confirmed")} />
            ) : (
                <>
                    <FormMessage tone="danger" title={tl("linkDead")} />
                    {state.signedIn ? (
                        <Form method="post" action="/confirm-email" className="auth-form">
                            <Button type="submit" size="lg" className="auth-submit">
                                {tl("sendNewLink")}
                            </Button>
                        </Form>
                    ) : null}
                </>
            )}
        </AuthShell>
    );
}

// Once the button has worked: opening the link confirms nothing.
export function useConfirmedEmail(state: ConfirmState, track: SiteTracker): void {
    const confirmed = "confirmed" in state;
    useEffect(() => {
        if (confirmed) track("email_confirmed");
    }, [confirmed, track]);
}

async function deadState(request: Request): Promise<ConfirmState> {
    const me = await apiFetch("/api/me", {}, request);
    return { dead: true, signedIn: me.ok };
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { token?: string };
}): Promise<ConfirmState> {
    const response = await apiFetch(
        `/api/email-confirmation/${encodeURIComponent(params.token ?? "")}`,
    );
    if (!response.ok) return deadState(request);
    const { email } = (await response.json()) as { email: string };
    return { email };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { token?: string };
}): Promise<ConfirmState> {
    const response = await apiFetch(
        `/api/email-confirmation/${encodeURIComponent(params.token ?? "")}`,
        {
            method: "POST",
        },
    );
    return response.status === 204 ? { confirmed: true } : deadState(request);
}

export default function ConfirmEmail() {
    const loaded = useLoaderData<typeof loader>();
    const acted = useActionData<typeof action>();
    const state = acted ?? loaded;
    useConfirmedEmail(state, useTrackEvent());
    return <ConfirmEmailView state={state} />;
}
