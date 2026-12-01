import { Button, Checkbox, CodeField, FormMessage, Text } from "deasil-components";
import {
    data,
    redirect,
    useActionData,
    useLoaderData,
    type ShouldRevalidateFunctionArgs,
} from "react-router";
import { AuthShell } from "../components/auth-shell.tsx";
import { RouteForm } from "../components/route-form.tsx";
import "../styles/auth-actions.css";
import "../styles/two-factor.css";
import { apiFetch, forwardCookies } from "../lib/api.ts";
import { privateMeta } from "../lib/seo.ts";
import { safeNext } from "../lib/url.ts";
import { localizePath } from "../i18n/locales.ts";
import { loadMessages, requestLocale, requestT } from "../i18n/messages.server.ts";
import { metaT, useT, type MetaArgs } from "../i18n/react.tsx";

// Setting up two-factor sign-in: at
// sign-up, after an invitation, or at the first sign-in after launch.

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "auth").t("setupTitle"));
}

const SIGN_IN_AGAIN = "/login?expired=1";

type Setup = { key: string; uri: string; qrSvg: string };

export async function loader({ request }: { request: Request }) {
    const response = await apiFetch("/api/login/setup", {}, request);
    const locale = requestLocale(request);
    if (response.status === 409) throw redirect(localizePath("/login/code", locale));
    if (!response.ok) throw redirect(localizePath(SIGN_IN_AGAIN, locale));
    // The secret rides in the session cookie, so a reload shows the same QR
    // code: the cookie the API set goes back to the browser.
    const setup = (await response.json()) as Setup;
    return data(
        {
            setup,
            next: safeNext(new URL(request.url).searchParams.get("next")),
            messages: loadMessages(locale, ["auth"]),
        },
        { headers: forwardCookies(response) },
    );
}

function copy(text: string) {
    void navigator.clipboard?.writeText(text);
}

export function SetupForm({ setup, error }: { setup: Setup; error: string | null }) {
    const t = useT("auth");
    const strong = (chunks: React.ReactNode) => <strong>{chunks}</strong>;
    return (
        <AuthShell title={t("setupTitle")}>
            <RouteForm className="auth-form">
                <Text muted>{t("setupLead")}</Text>
                {error ? <FormMessage tone="danger" title={error} /> : null}
                <ol className="auth-steps">
                    <li>
                        {t.rich("scanStep", {}, { strong })}
                        <div className="auth-qr-row">
                            {/* Drawn by the API from the key below; nothing is fetched from elsewhere. */}
                            <div
                                className="auth-qr"
                                role="img"
                                aria-label={t("qrLabel")}
                                dangerouslySetInnerHTML={{ __html: setup.qrSvg }}
                            />
                            <div className="auth-key">
                                <Text as="span" size="sm" weight="semibold">
                                    {t("orEnterKey")}
                                </Text>
                                <code>{setup.key}</code>
                                <Button
                                    variant="plain"
                                    onPress={() => copy(setup.key.replace(/ /g, ""))}
                                >
                                    {t("copyKey")}
                                </Button>
                            </div>
                        </div>
                    </li>
                    <li>
                        {t.rich("enterCodeStep", {}, { strong })}
                        <CodeField name="code" label={t("code")} autoFocus />
                    </li>
                </ol>
                <Button type="submit" size="lg" className="auth-submit">
                    {t("turnOn")}
                </Button>
            </RouteForm>
        </AuthShell>
    );
}

function download(codes: string[], title: string) {
    const file = new Blob([`${title}\n\n${codes.join("\n")}\n`], { type: "text/plain" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "analyticstrend-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(link.href);
}

// The origin only lets URL parse a path; it never reaches the page.
const PARSE_BASE = "https://analyticstrend.invalid";
const DASHBOARD = { action: "/projects", fields: [] as [string, string][] };

/**
 * Where the Continue button goes: the path of `next`, as safeNext let it
 * through, with its query carried as fields, since a GET form drops its
 * action's query and sends its own fields instead. The path is used as
 * written, never as URL resolved it: `/.//evil.example` resolves to
 * `//evil.example`, which a browser reads as another site. A path safeNext
 * would refuse once decoded or resolved goes to /projects instead, and so does
 * anything that cannot be parsed: this renders after the factor is saved, so
 * it must never throw.
 */
export function continueTarget(next: string): { action: string; fields: [string, string][] } {
    try {
        const path = next.split(/[?#]/)[0]!;
        const resolved = new URL(next, PARSE_BASE);
        const refused = [next, path, decodeURIComponent(path), resolved.pathname].some(
            (value) => safeNext(value) === null,
        );
        if (refused || resolved.origin !== PARSE_BASE) return DASHBOARD;
        return { action: path, fields: [...resolved.searchParams] };
    } catch {
        return DASHBOARD;
    }
}

export function RecoveryCodesView({ codes, next }: { codes: string[]; next: string }) {
    const t = useT("auth");
    const target = continueTarget(next);
    return (
        <AuthShell title={t("saveCodesTitle")}>
            {/* A plain GET form: the box must be ticked before it goes on. */}
            <form method="get" action={target.action} className="auth-form">
                {target.fields.map(([name, value], index) => (
                    <input key={index} type="hidden" name={name} value={value} />
                ))}
                <Text muted>{t("saveCodesLead")}</Text>
                <ul className="auth-codes" aria-label={t("recoveryCodes")}>
                    {codes.map((code) => (
                        <li key={code}>{code}</li>
                    ))}
                </ul>
                <div className="auth-actions">
                    <Button variant="outlined" onPress={() => copy(codes.join("\n"))}>
                        {t("copy")}
                    </Button>
                    <Button
                        variant="outlined"
                        onPress={() => download(codes, t("recoveryCodesFile"))}
                    >
                        {t("download")}
                    </Button>
                </div>
                <Checkbox isRequired>{t("savedThem")}</Checkbox>
                <Button type="submit" size="lg" className="auth-submit">
                    {t("continueToDashboard")}
                </Button>
            </form>
        </AuthShell>
    );
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const response = await apiFetch(
        "/api/login/setup",
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ code: String(form.get("code") ?? "") }),
        },
        request,
    );
    if (response.status === 401)
        return redirect(localizePath(SIGN_IN_AGAIN, requestLocale(request)));
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? requestT(request, "auth")("somethingWrong") };
    }
    const { recoveryCodes } = (await response.json()) as { recoveryCodes: string[] };
    return data({ recoveryCodes }, { headers: forwardCookies(response) });
}

// Turning it on ends the pending sign-in, so the setup the loader asks for is
// gone and asking again would send the person to sign in before they have
// seen their recovery codes. Once the codes are back, the loader stays put.
export function shouldRevalidate({
    actionResult,
    defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
    if (actionResult && typeof actionResult === "object" && "recoveryCodes" in actionResult)
        return false;
    return defaultShouldRevalidate;
}

export default function LoginSetup() {
    const { setup, next } = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    if (result && "recoveryCodes" in result)
        return <RecoveryCodesView codes={result.recoveryCodes} next={next ?? "/projects"} />;
    return <SetupForm setup={setup} error={result && "error" in result ? result.error : null} />;
}
