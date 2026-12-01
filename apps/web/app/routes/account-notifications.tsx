import { PageHeader } from "deasil-components/views";
import { Panel, Text } from "deasil-components";
import { redirect, useActionData, useLoaderData } from "react-router";
import { FormSwitch } from "../components/form-switch.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch, apiJson } from "../lib/api.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import type { MetaArgs } from "../i18n/react.tsx";
import { metaT, type MessageKey, useT, createTranslator } from "../i18n/react.tsx";
import { pageT } from "../i18n/page-locale.server.ts";
import { loadMessages } from "../i18n/messages.server.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("accountNotifications"));
}

// Each member's own email choices for the current account. One form per email, so each works without JavaScript and saves
// the moment it is pressed.

export type Choices = { weeklyReport: boolean; noEventsAlert: boolean; spikeAlert: boolean };

// Each email's words, by key: its title, what it is, and the switch's two
// actions, whole, because "turn off" takes its object differently in each language.
type EmailWords = {
    title: MessageKey<"account">;
    describe: MessageKey<"account">;
    on: MessageKey<"account">;
    off: MessageKey<"account">;
};
const EMAILS: ({ key: keyof Choices } & EmailWords)[] = [
    {
        key: "weeklyReport",
        title: "weeklyTitle",
        describe: "weeklyDescribe",
        on: "weeklyOn",
        off: "weeklyOff",
    },
    {
        key: "noEventsAlert",
        title: "noEventsTitle",
        describe: "noEventsDescribe",
        on: "noEventsOn",
        off: "noEventsOff",
    },
    {
        key: "spikeAlert",
        title: "spikeTitle",
        describe: "spikeDescribe",
        on: "spikeOn",
        off: "spikeOff",
    },
];

export function NotificationsView({
    context,
    choices,
    error,
}: {
    context: AccountContext;
    choices: Choices;
    error: string | null;
}) {
    const { account } = context.me;
    const td = useT("dashboard");
    const ta = useT("account");
    return (
        <Shell context={context} page="account-notifications">
            <PageHeader
                title={td("accountNotifications")}
                description={ta("notificationsLead", { account: account.name })}
            />

            {error ? <p role="alert">{error}</p> : null}
            {context.me.emailConfirmed ? null : <Text muted>{ta("confirmedOnly")}</Text>}

            {EMAILS.map((email) => {
                const on = choices[email.key];
                return (
                    <Panel
                        key={email.key}
                        heading={ta(email.title)}
                        surface="raised"
                        className="page-panel"
                    >
                        <div className="setting-row">
                            <p>{ta(email.describe, { account: account.name })}</p>
                            <FormSwitch
                                intent={email.key}
                                on={on}
                                label={ta(email.title)}
                                does={ta(on ? email.off : email.on)}
                            />
                        </div>
                    </Panel>
                );
            })}

            {/* Consent to product news belongs to the login, not this account
. Nothing sends to it yet. */}
            <Panel heading={ta("productNews")} surface="raised" className="page-panel">
                <div className="setting-row">
                    <p>{ta("productNewsLead")}</p>
                    <FormSwitch
                        intent="productNews"
                        on={Boolean(context.me.productNews)}
                        label={ta("productNews")}
                        does={context.me.productNews ? ta("productNewsOff") : ta("productNewsOn")}
                    />
                </div>
            </Panel>
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    const context = await loadAccountContext(request);
    const choices = await apiJson<Choices>(
        `/api/accounts/${context.me.account.id}/notifications`,
        {},
        request,
    );
    return { context, choices };
}

export async function action({ request }: { request: Request }) {
    const form = await request.formData();
    const intent = form.get("intent");
    if (intent === "productNews") {
        const response = await apiFetch(
            "/api/me/product-news",
            {
                method: "PUT",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ on: form.get("value") === "true" }),
            },
            request,
        );
        if (!response.ok) return { error: (await pageT(request, "account"))("notSaved") };
        return redirect("/account/notifications");
    }
    if (intent !== "weeklyReport" && intent !== "noEventsAlert" && intent !== "spikeAlert")
        return { error: null };
    // The account comes from the session, checked by the API, never the form.
    const { me } = await loadAccountContext(request);
    const response = await apiFetch(
        `/api/accounts/${me.account.id}/notifications`,
        {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ [intent]: form.get("value") === "true" }),
        },
        request,
    );
    if (!response.ok)
        return {
            error: createTranslator(
                me.locale,
                loadMessages(me.locale, ["account"]),
                "account",
            )("notSaved"),
        };
    return redirect("/account/notifications");
}

export default function AccountNotificationsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <NotificationsView {...data} error={result && "error" in result ? result.error : null} />
    );
}
