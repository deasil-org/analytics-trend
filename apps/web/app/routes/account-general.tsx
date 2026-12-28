import { PageHeader } from "deasil-components/views";
import { isSelfHosted, useSite } from "../lib/site.tsx";
import { Button, Panel, Select, Text, TextField } from "deasil-components";
import { data, Form, redirect, useActionData, useLoaderData } from "react-router";
import { Shell } from "../components/shell.tsx";
import {
    TwoFactorPanel,
    type MoveSetup,
    type TwoFactorResult,
    type TwoFactorStatus,
} from "../components/two-factor-panel.tsx";
import { LOCALES, LOCALE_NAMES } from "../i18n/locales.ts";
import { loadMessages } from "../i18n/messages.server.ts";
import { createTranslator, useT, type MetaArgs, metaT, type Translator } from "../i18n/react.tsx";
import { apiFetch, apiJson, forwardCookies } from "../lib/api.ts";
import { atLeast, roleLabel, type AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { PluginDeleteNotices } from "../lib/plugins.tsx";
import { privateMeta } from "../lib/seo.ts";
import "../styles/dashboard-pages.css";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("account"));
}

// Shown as people say them: America/Port_of_Spain is "America/Port of Spain".
function zoneLabel(zone: string): string {
    return zone.replaceAll("_", " ");
}

export function GeneralView({
    context,
    error,
    zones,
    blocking = [],
    twoFactor,
    twoFactorResult = null,
}: {
    context: AccountContext;
    error: string | null;
    // The person's own two-factor sign-in, and what its last form answered.
    twoFactor?: TwoFactorStatus;
    twoFactorResult?: TwoFactorResult;
    // Every zone the server knows, computed there so the browser bundle does
    // not depend on its own Intl having the same list.
    zones: string[];
    // The accounts whose only admin this login is, when deleting it was refused.
    blocking?: { id: string; name: string }[];
}) {
    const td = useT("dashboard");
    const { account } = context.me;
    const isAdmin = atLeast(account.role, "admin");
    const t = useT("account");
    const site = useSite();

    return (
        <Shell context={context} page="account-general">
            <PageHeader
                title={td("account")}
                description={t("yourRole", {
                    account: account.name,
                    role: roleLabel(account.role, td),
                })}
            />

            {error ? <p role="alert">{error}</p> : null}

            {isAdmin ? (
                <Panel heading={t("name")} surface="raised" className="page-panel">
                    <div>
                        <Form method="post" className="invite-form">
                            <input type="hidden" name="intent" value="rename" />
                            <TextField
                                label={t("accountName")}
                                name="name"
                                isRequired
                                maxLength={80}
                                defaultValue={account.name}
                            />
                            <Button type="submit">{t("rename")}</Button>
                        </Form>
                    </div>
                </Panel>
            ) : null}

            <Panel heading={t("timeZone")} surface="raised" className="page-panel">
                <div className="stack">
                    {isAdmin ? (
                        <Form method="post" className="invite-form">
                            <input type="hidden" name="intent" value="time-zone" />
                            <Select
                                label={t("timeZone")}
                                name="timeZone"
                                defaultSelectedKey={account.timeZone}
                                items={zones.map((zone) => ({ id: zone, label: zoneLabel(zone) }))}
                            />
                            <Button type="submit">{t("saveTimeZone")}</Button>
                        </Form>
                    ) : null}
                    <Text muted>{t("timesShownIn", { zone: zoneLabel(account.timeZone) })}</Text>
                </div>
            </Panel>

            {/* The login's own language, the one setting the dashboard, its emails
          and Stripe all follow. Each name is written
          in its own language. */}
            <Panel heading={t("languageTitle")} surface="raised" className="page-panel">
                <div className="stack">
                    <Form method="post" className="invite-form">
                        <input type="hidden" name="intent" value="locale" />
                        <Select
                            label={t("languageLabel")}
                            name="locale"
                            defaultSelectedKey={context.me.locale}
                            items={LOCALES.map((locale) => ({
                                id: locale,
                                label: LOCALE_NAMES[locale],
                                lang: locale,
                            }))}
                        />
                        <Button type="submit">{t("saveLanguage")}</Button>
                    </Form>
                    <Text muted>{t("languageLead")}</Text>
                </div>
            </Panel>

            {twoFactor ? (
                <TwoFactorPanel
                    status={twoFactor}
                    result={twoFactorResult}
                    timeZone={account.timeZone}
                />
            ) : null}

            {/* A self-hosted copy's users have no other way to reach us. */}
            {isSelfHosted(site) ? (
                <Panel heading={t("featureRequestTitle")} surface="raised" className="page-panel">
                    <p>
                        {t.rich(
                            "featureRequest",
                            {},
                            {
                                email: (chunks) => (
                                    <a href="mailto:info@analyticstrend.com">{chunks}</a>
                                ),
                            },
                        )}
                    </p>
                </Panel>
            ) : null}

            {/* Linked from a member's own row on Members. */}
            <Panel heading={t("leave")} surface="raised" className="page-panel" id="leave">
                <div className="stack">
                    <p>{t("leaveLead", { account: account.name })}</p>
                    <Form method="post">
                        <input type="hidden" name="intent" value="leave" />
                        <Button type="submit" variant="outlined">
                            {t("leaveNamed", { account: account.name })}
                        </Button>
                    </Form>
                </div>
            </Panel>

            {/* The person's own login, everywhere: never
          while it is an account's only admin, which the API checks. */}
            <Panel heading={t("deleteLogin")} tone="danger" className="page-panel">
                <div className="stack">
                    <p>{t("deleteLoginLead")}</p>
                    {blocking.length > 0 ? (
                        <ul className="stack" aria-label={t("accountsFirst")}>
                            {blocking.map((each) => (
                                <li key={each.id} className="row">
                                    <span>{each.name}</span>
                                    <Form method="post" action="/switch-account">
                                        <input type="hidden" name="accountId" value={each.id} />
                                        <Button type="submit" variant="outlined" size="sm">
                                            {t("openNamed", { name: each.name })}
                                        </Button>
                                    </Form>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    <Form method="post">
                        <input type="hidden" name="intent" value="delete-login" />
                        <TextField
                            label={t("typeEmail", { email: context.me.email })}
                            name="confirmEmail"
                            type="email"
                            isRequired
                            autoComplete="off"
                        />
                        <Button type="submit" variant="outlined" tone="danger">
                            {t("deleteMyLogin")}
                        </Button>
                    </Form>
                </div>
            </Panel>

            {isAdmin ? (
                <Panel heading={t("deleteAccount")} tone="danger" className="page-panel">
                    <div className="stack">
                        <Text>{t("deleteAccountLead", { account: account.name })}</Text>
                        <PluginDeleteNotices me={context.me} accountId={account.id} />
                        <Form method="post">
                            <input type="hidden" name="intent" value="delete" />
                            {/* Typing the name rather than ticking a box, as for a project:
                  this takes every project with it. */}
                            <TextField
                                label={t.rich(
                                    "typeToConfirm",
                                    { name: account.name },
                                    {
                                        name: (chunks) => (
                                            <span className="identifier">{chunks}</span>
                                        ),
                                    },
                                )}
                                name="confirmName"
                                isRequired
                                autoComplete="off"
                            />
                            <Button type="submit" variant="outlined" tone="danger">
                                {t("deleteThisAccount")}
                            </Button>
                        </Form>
                    </div>
                </Panel>
            ) : null}
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    const context = await loadAccountContext(request);
    const zones = [...new Set([...Intl.supportedValuesOf("timeZone"), "UTC"])].sort();
    const twoFactor = await apiJson<TwoFactorStatus>("/api/two-factor", {}, request);
    return { context, zones, twoFactor };
}

// The Two-factor sign-in panel's forms. Moving to a new
// authenticator keeps its secret in the session, and confirming it renews the
// session, so their cookies go back to the browser.
const TWO_FACTOR_PATHS: Record<string, string> = {
    "two-factor-codes": "/api/two-factor/recovery-codes",
    "two-factor-move": "/api/two-factor/move",
    "two-factor-move-confirm": "/api/two-factor/move/confirm",
    "two-factor-forget": "/api/two-factor/forget-browsers",
};

async function twoFactorAction(
    intent: string,
    form: FormData,
    request: Request,
    t: Translator<"account">,
) {
    const path = TWO_FACTOR_PATHS[intent];
    if (!path) return { error: null };
    const response = await apiFetch(
        path,
        intent === "two-factor-forget"
            ? { method: "POST" }
            : {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ code: String(form.get("code") ?? "") }),
              },
        request,
    );
    const headers = forwardCookies(response);
    let twoFactor: TwoFactorResult;
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        twoFactor = { error: body.error ?? t("notChanged") };
    } else if (intent === "two-factor-forget") {
        twoFactor = { notice: t("browsersForgotten") };
    } else {
        const body = (await response.json()) as { recoveryCodes?: string[] } & Partial<MoveSetup>;
        twoFactor = body.recoveryCodes
            ? { recoveryCodes: body.recoveryCodes }
            : { move: body as MoveSetup };
    }
    return data({ error: null, twoFactor }, { headers });
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const intent = form.get("intent");
    // The account comes from the session, checked by the API on every call,
    // never from a hidden form field.
    const { me } = await loadAccountContext(request);
    const base = `/api/accounts/${me.account.id}`;
    const t = createTranslator(me.locale, loadMessages(me.locale, ["account"]), "account");

    async function failure(response: Response, fallback: string) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? fallback };
    }

    if (typeof intent === "string" && intent.startsWith("two-factor-"))
        return twoFactorAction(intent, form, request, t);

    if (intent === "rename") {
        const response = await apiFetch(
            base,
            {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ name: form.get("name") }),
            },
            request,
        );
        if (!response.ok) return failure(response, t("accountNotRenamed"));
        return redirect("/account");
    }

    if (intent === "time-zone") {
        const response = await apiFetch(
            base,
            {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ timeZone: form.get("timeZone") }),
            },
            request,
        );
        if (!response.ok) return failure(response, t("zoneNotSaved"));
        return redirect("/account");
    }

    // Saved, then the page reloads in the new language: redirecting reruns the
    // root's loader, which asks the API for the login's language again.
    if (intent === "locale") {
        const response = await apiFetch(
            "/api/me/locale",
            {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ locale: form.get("locale") }),
            },
            request,
        );
        if (!response.ok) return failure(response, t("languageNotSaved"));
        return redirect("/account");
    }

    if (intent === "leave") {
        const response = await apiFetch(
            `${base}/members/${me.userId}`,
            { method: "DELETE" },
            request,
        );
        if (!response.ok) return failure(response, t("couldNotLeave"));
        // The session still names the account just left; the API falls back to
        // the oldest remaining one, or the loader sends them to create one.
        return redirect("/projects");
    }

    if (intent === "delete") {
        const confirmName = String(form.get("confirmName") ?? "").trim();
        if (confirmName !== me.account.name)
            return { error: t("typeAccountExactly", { account: me.account.name }) };

        const response = await apiFetch(
            base,
            {
                method: "DELETE",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ confirmName }),
            },
            request,
        );
        if (!response.ok) return failure(response, t("accountNotDeleted"));
        return redirect("/projects");
    }

    // Deleting one's own login. The API clears the
    // session; its cookie is passed on, as signing out does.
    if (intent === "delete-login") {
        const response = await apiFetch(
            "/api/me",
            {
                method: "DELETE",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ confirmEmail: String(form.get("confirmEmail") ?? "") }),
            },
            request,
        );
        if (!response.ok) {
            const body = (await response.json().catch(() => ({}))) as {
                error?: string;
                accounts?: { id: string; name: string }[];
            };
            return {
                error: body.error ?? t("loginNotDeleted"),
                ...(body.accounts ? { accounts: body.accounts } : {}),
            };
        }
        const setCookie = response.headers.get("set-cookie");
        return redirect("/", setCookie ? { headers: { "set-cookie": setCookie } } : undefined);
    }

    return { error: null };
}

export default function GeneralRoute() {
    const loaded = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <GeneralView
            {...loaded}
            error={result?.error ?? null}
            blocking={
                result && "accounts" in result
                    ? (result.accounts as { id: string; name: string }[])
                    : undefined
            }
            twoFactorResult={
                result && "twoFactor" in result ? (result.twoFactor as TwoFactorResult) : null
            }
        />
    );
}
