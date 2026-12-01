import { Button, FormMessage, Text } from "deasil-components";
import { redirect, useActionData } from "react-router";
import { AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { apiFetch } from "../lib/api.ts";
import { privateMeta } from "../lib/seo.ts";
import { dueDay } from "../lib/two-factor.ts";
import { localizePath } from "../i18n/locales.ts";
import { loadMessages, requestLocale, requestT } from "../i18n/messages.server.ts";
import { metaT, useLocale, useLocalePath, useT, type MetaArgs } from "../i18n/react.tsx";

// "Lost your authenticator?": a recovery code, an Admin,
// or a reset by email that waits 7 days. Reached from the code step, so the
// password has already been given.

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "auth").t("lostAuthenticator"));
}

const SIGN_IN_AGAIN = "/login?expired=1";

export async function loader({ request }: { request: Request }) {
    const response = await apiFetch("/api/login/pending", {}, request);
    const locale = requestLocale(request);
    if (!response.ok) throw redirect(localizePath(SIGN_IN_AGAIN, locale));
    return { messages: loadMessages(locale, ["auth"]) };
}

export type LostResult =
    | { emailed: true }
    | { dueAt: string; confirmed?: boolean }
    | { error: string }
    | null;

export function LostView({ result }: { result: LostResult }) {
    const t = useT("auth");
    const locale = useLocale();
    const localePath = useLocalePath();
    const back = (
        <p>
            <a href={localePath("/login")}>{t("backToSignIn")}</a>
        </p>
    );
    if (result && "emailed" in result) {
        return (
            <AuthShell title={t("checkEmailTitle")} after={back}>
                <div className="auth-form">
                    <Text muted>{t("emailedLead")}</Text>
                    <FormMessage tone="success" title={t("emailedAdmins")} />
                    <Text size="sm" muted>
                        {t("emailedWait")}
                    </Text>
                </div>
            </AuthShell>
        );
    }

    if (result && "dueAt" in result) {
        return (
            <AuthShell title={t("resetWaitingTitle")} after={back}>
                <div className="auth-form">
                    <Text muted>
                        {t("removedOn", { day: dueDay(result.dueAt, "UTC", locale) })}
                    </Text>
                    <FormMessage tone="success" title={t("adminsWereTold")} />
                </div>
            </AuthShell>
        );
    }

    return (
        <AuthShell
            title={t("lostAuthenticator")}
            after={
                <p>
                    <a href={localePath("/login/code")}>{t("backToCode")}</a>
                </p>
            }
        >
            <RouteForm className="auth-form">
                {result && "error" in result ? (
                    <FormMessage tone="danger" title={result.error} />
                ) : null}
                <Text muted>
                    {t.rich(
                        "useRecoveryLead",
                        {},
                        {
                            recovery: (chunks) => (
                                <a href={localePath("/login/code?recovery=1")}>{chunks}</a>
                            ),
                        },
                    )}
                </Text>
                <Text muted>{t("askAdminLead")}</Text>
                <Text muted>{t("resetByEmailLead")}</Text>
                <Text size="sm" muted>
                    {t("noEmailEither")}
                </Text>
                <Button type="submit" size="lg" className="auth-submit">
                    {t("emailResetLink")}
                </Button>
            </RouteForm>
        </AuthShell>
    );
}

export async function action({ request }: { request: Request }): Promise<LostResult | Response> {
    const response = await apiFetch("/api/login/lost", { method: "POST" }, request);
    if (response.status === 401)
        return redirect(localizePath(SIGN_IN_AGAIN, requestLocale(request)));
    if (!response.ok) return { error: requestT(request, "auth")("couldNotSend") };
    return (await response.json()) as LostResult;
}

export default function LoginLost() {
    const result = useActionData<typeof action>();
    return <LostView result={(result as LostResult | undefined) ?? null} />;
}
