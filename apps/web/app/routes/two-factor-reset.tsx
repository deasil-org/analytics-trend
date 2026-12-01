import { Button, FormMessage, Text } from "deasil-components";
import { useActionData, useLoaderData } from "react-router";
import { AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { apiFetch } from "../lib/api.ts";
import { privateMeta } from "../lib/seo.ts";
import { dueDay } from "../lib/two-factor.ts";
import type { Messages } from "../i18n/catalog.ts";
import { loadMessages, requestLocale } from "../i18n/messages.server.ts";
import { metaT, useLocale, useLocalePath, useT, type MetaArgs } from "../i18n/react.tsx";

// The emailed link for a lost authenticator: confirming
// it starts the 7 days. Its token is a credential, masked in every path we
// record, as an invitation's is.

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "auth").t("resetTwoFactorTitle"));
}

export type ResetLinkState = { email: string } | { dueAt: string } | { expired: true };

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { token?: string };
}): Promise<{ state: ResetLinkState; messages: Messages }> {
    const messages = loadMessages(requestLocale(request), ["auth"]);
    const response = await apiFetch(
        `/api/two-factor-reset/${encodeURIComponent(params.token ?? "")}`,
        {},
        request,
    );
    if (!response.ok) return { state: { expired: true }, messages };
    return { state: (await response.json()) as { email: string }, messages };
}

export function ResetLinkView({ state }: { state: ResetLinkState }) {
    const t = useT("auth");
    const locale = useLocale();
    const localePath = useLocalePath();
    const back = (
        <p>
            <a href={localePath("/login")}>{t("backToSignIn")}</a>
        </p>
    );
    if ("expired" in state) {
        return (
            <AuthShell title={t("linkExpiredTitle")} after={back}>
                <Text muted>{t("linkExpiredLead")}</Text>
            </AuthShell>
        );
    }

    if ("dueAt" in state) {
        return (
            <AuthShell title={t("resetIsWaitingTitle")} after={back}>
                <div className="auth-form">
                    <Text muted>{t("removedOn", { day: dueDay(state.dueAt, "UTC", locale) })}</Text>
                    <FormMessage tone="success" title={t("adminsWereTold")} />
                </div>
            </AuthShell>
        );
    }

    return (
        <AuthShell title={t("resetTwoFactorTitle")}>
            <RouteForm className="auth-form">
                <Text muted>
                    {t.rich(
                        "resetFor",
                        { email: state.email },
                        { strong: (chunks) => <strong>{chunks}</strong> },
                    )}
                </Text>
                <Button type="submit" size="lg" className="auth-submit">
                    {t("resetTwoFactorTitle")}
                </Button>
            </RouteForm>
        </AuthShell>
    );
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { token?: string };
}): Promise<ResetLinkState> {
    const response = await apiFetch(
        `/api/two-factor-reset/${encodeURIComponent(params.token ?? "")}`,
        { method: "POST" },
        request,
    );
    if (!response.ok) return { expired: true };
    return (await response.json()) as { dueAt: string };
}

export default function TwoFactorReset() {
    const loaded = useLoaderData<typeof loader>().state;
    const confirmed = useActionData<typeof action>();
    return <ResetLinkView state={confirmed ?? loaded} />;
}
