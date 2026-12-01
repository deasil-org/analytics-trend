import { Button, FormMessage, Text } from "deasil-components";
import { redirect, useActionData, useLoaderData } from "react-router";
import { apiFetch } from "../lib/api.ts";
import { privateMeta } from "../lib/seo.ts";
import { AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import type { MetaArgs } from "../i18n/react.tsx";
import { metaT, useT } from "../i18n/react.tsx";
import { pageT } from "../i18n/page-locale.server.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "links").t("confirmTitle"));
}

type Result = { sent: string } | { confirmed: true } | { error: string };

// Where "Send a new link" posts, from the dashboard's banner, the Members
// page, and a dead confirmation link.
export function ResendView({ email, result }: { email: string; result: Result | null }) {
    const tl = useT("links");
    return (
        <AuthShell
            title={tl("confirmTitle")}
            after={
                <p>
                    <a href="/projects">{tl("backToProjects")}</a>
                </p>
            }
        >
            {result && "sent" in result ? (
                <p role="status" className="auth-message">
                    {tl.rich(
                        "newLinkSent",
                        { email: result.sent },
                        { strong: (chunks) => <strong>{chunks}</strong> },
                    )}
                </p>
            ) : result && "confirmed" in result ? (
                <FormMessage tone="success" title={tl("alreadyConfirmed")} />
            ) : (
                <RouteForm className="auth-form">
                    {result && "error" in result ? (
                        <FormMessage tone="danger" title={result.error} />
                    ) : null}
                    <Text muted>
                        {tl.rich(
                            "willSend",
                            { email },
                            { strong: (chunks) => <strong>{chunks}</strong> },
                        )}
                    </Text>
                    <Button type="submit" size="lg" className="auth-submit">
                        {tl("sendNewLink")}
                    </Button>
                </RouteForm>
            )}
        </AuthShell>
    );
}

async function signedInEmail(request: Request): Promise<string> {
    const response = await apiFetch("/api/me", {}, request);
    if (response.status === 401) throw redirect("/login?next=/confirm-email");
    if (!response.ok) throw new Error(`/api/me responded ${response.status}`);
    return ((await response.json()) as { email: string }).email;
}

export async function loader({ request }: { request: Request }) {
    return { email: await signedInEmail(request) };
}

export async function action({ request }: { request: Request }): Promise<Result> {
    const email = await signedInEmail(request);
    const response = await apiFetch("/api/email-confirmation", { method: "POST" }, request);
    if (response.ok) {
        const outcome = (await response.json()) as { sent?: true; confirmed?: true };
        return outcome.confirmed ? { confirmed: true } : { sent: email };
    }
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return { error: body.error ?? (await pageT(request, "links"))("linkNotSent") };
}

export default function ConfirmEmailResend() {
    const { email } = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <ResendView email={email} result={result ?? null} />;
}
