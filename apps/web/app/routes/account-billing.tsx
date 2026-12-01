import { PageHeader } from "deasil-components/views";
import { hostedOnly } from "../lib/site-guards.server.ts";
import {
    Button,
    Link,
    Panel,
    Table,
    Text,
    ToggleButton,
    ToggleButtonGroup,
} from "deasil-components";
import {
    useLocale,
    type MetaArgs,
    metaT,
    type Translator,
    useT,
    useLocalePath,
    createTranslator,
} from "../i18n/react.tsx";
import { RouteForm } from "../components/route-form.tsx";
import { useEffect, useState } from "react";
import { redirect, useActionData, useLoaderData } from "react-router";
import {
    CURRENCIES,
    currencySymbol,
    formatPrice,
    PAID_PLANS,
    priceOf,
    type Currency,
    type Interval,
    type PaidPlanId,
} from "../../../api/src/plans/plans.ts";
import { Shell } from "../components/shell.tsx";
import { apiFetch, apiJson } from "../lib/api.ts";
import { writtenDay, type AccountBilling } from "../lib/billing.ts";
import { currencyForZone } from "../lib/currency.ts";
import type { AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import type { AccountUsage } from "../lib/usage.ts";
import "../styles/dashboard-pages.css";
import { loadMessages } from "../i18n/messages.server.ts";
import { planLabel } from "../lib/usage.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("accountBilling"));
}

// Where the account stands, in a sentence.
function standing(
    billing: AccountBilling,
    fits: PaidPlanId | null,
    ta: Translator<"account">,
    td: Translator<"dashboard">,
): string[] {
    const locale = ta.locale;
    switch (billing.stage) {
        case "off":
            return [ta("plansOpenSoon")];
        case "trial":
            return [
                billing.trialEndsAt
                    ? ta("trialEndsOn", { day: writtenDay(billing.trialEndsAt, locale) })
                    : ta("trialUntilPlans"),
                fits ? ta("planFits", { plan: planLabel(fits, td) }) : ta("moreThanScale"),
            ];
        case "grace":
            return [
                billing.until
                    ? ta("stopsOn", { day: writtenDay(billing.until, locale) })
                    : ta("stopsSoon"),
            ];
        case "stopped":
            return [
                billing.until
                    ? ta("stoppedRemovedOn", { day: writtenDay(billing.until, locale) })
                    : ta("stoppedChoose"),
            ];
        case "removed":
            return [ta("dataRemoved")];
        case "comped":
            return [ta("comped", { plan: planLabel(billing.plan, td) })];
        case "paid": {
            const interval = billing.interval ?? "month";
            const currency = billing.currency ?? "usd";
            const plan = planLabel(billing.plan, td);
            const line =
                billing.plan === "trial"
                    ? ta(interval === "year" ? "planYearly" : "planMonthly", { plan })
                    : ta(interval === "year" ? "planYearlyPrice" : "planMonthlyPrice", {
                          plan,
                          price: formatPrice(
                              priceOf(billing.plan, interval, currency),
                              currency,
                              locale,
                          ),
                      });
            return [
                line,
                ...(billing.renewsAt
                    ? [ta("renewsOn", { day: writtenDay(billing.renewsAt, locale) })]
                    : []),
            ];
        }
    }
}

// The plans with a Choose button each, or without one while billing is off.
function Plans({ choosable, initial }: { choosable: boolean; initial: Currency | null }) {
    const locale = useLocale();
    const ta = useT("account");
    const localePath = useLocalePath();
    const [currency, setCurrency] = useState<Currency>(initial ?? "usd");
    const [interval, setInterval] = useState<Interval>("month");
    // As on the pricing page: a guess from the browser's own time zone, after
    // the first render, unless the account already pays in a currency.
    useEffect(() => {
        if (!initial)
            setCurrency(currencyForZone(Intl.DateTimeFormat().resolvedOptions().timeZone));
    }, [initial]);
    return (
        <div className="stack">
            <div className="row">
                <ToggleButtonGroup
                    aria-label={ta("billingPeriod")}
                    selectedKeys={[interval]}
                    onSelectionChange={(keys) =>
                        setInterval(([...keys][0] as Interval | undefined) ?? interval)
                    }
                >
                    <ToggleButton id="month">{ta("monthly")}</ToggleButton>
                    <ToggleButton id="year">{ta("yearly")}</ToggleButton>
                </ToggleButtonGroup>
                <ToggleButtonGroup
                    aria-label={ta("currency")}
                    selectedKeys={[currency]}
                    onSelectionChange={(keys) =>
                        setCurrency(([...keys][0] as Currency | undefined) ?? currency)
                    }
                >
                    {CURRENCIES.map((each) => (
                        <ToggleButton key={each} id={each}>
                            {currencySymbol(each, locale)}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
            </div>
            <Table
                caption={interval === "year" ? ta("yearlyCaption") : ta("monthlyCaption")}
                columns={[
                    { id: "plan", label: ta("plan") },
                    { id: "events", label: ta("eventsAMonth"), numeric: true },
                    {
                        id: "price",
                        label: interval === "year" ? ta("priceYear") : ta("priceMonth"),
                        numeric: true,
                    },
                    ...(choosable ? [{ id: "choose", label: ta("choose") }] : []),
                ]}
                rows={[...PAID_PLANS]}
                rowKey={(plan) => plan.id}
                rowLabel={(plan) => plan.name}
                narrowLayout="cards"
                cell={(plan, column) => {
                    switch (column) {
                        case "plan":
                            return plan.name;
                        case "events":
                            return plan.events.toLocaleString(locale);
                        case "price":
                            return formatPrice(
                                priceOf(plan.id, interval, currency),
                                currency,
                                locale,
                            );
                        default:
                            return (
                                <RouteForm>
                                    <input type="hidden" name="intent" value="checkout" />
                                    <input type="hidden" name="plan" value={plan.id} />
                                    <input type="hidden" name="interval" value={interval} />
                                    <input type="hidden" name="currency" value={currency} />
                                    <Button type="submit">
                                        {ta("chooseNamed", { plan: plan.name })}
                                    </Button>
                                </RouteForm>
                            );
                    }
                }}
            />
            {choosable ? (
                <Text muted>
                    {ta.rich(
                        "paymentNote",
                        {},
                        {
                            terms: (chunks) => <Link href={localePath("/terms")}>{chunks}</Link>,
                            refunds: (chunks) => (
                                <Link href={localePath("/refunds")}>{chunks}</Link>
                            ),
                        },
                    )}
                </Text>
            ) : null}
        </div>
    );
}

export function BillingView({
    context,
    billing,
    fits,
    currency,
    error,
}: {
    context: AccountContext;
    billing: AccountBilling;
    fits: PaidPlanId | null;
    currency: Currency | null;
    error: string | null;
}) {
    const td = useT("dashboard");
    const ta = useT("account");
    const paying = billing.stage === "paid" || billing.stage === "comped";
    return (
        <Shell context={context} page="account-billing">
            <PageHeader title={td("accountBilling")} description={context.me.account.name} />

            {error ? <p role="alert">{error}</p> : null}
            {billing.pastDue ? <p role="alert">{ta("pastDue")}</p> : null}

            <Panel heading={ta("yourPlan")} surface="raised" className="page-panel">
                <div className="stack">
                    {standing(billing, fits, ta, td).map((line) => (
                        <p key={line}>{line}</p>
                    ))}
                    {billing.stage === "paid" ? (
                        <RouteForm>
                            <input type="hidden" name="intent" value="portal" />
                            <Button type="submit">{ta("manageBilling")}</Button>
                        </RouteForm>
                    ) : null}
                </div>
            </Panel>

            {paying ? null : (
                <Panel heading={ta("plans")} surface="raised" className="page-panel">
                    <div>
                        <Plans choosable={billing.open} initial={currency} />
                    </div>
                </Panel>
            )}
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    await hostedOnly();
    const context = await loadAccountContext(request);
    const id = context.me.account.id;
    const [billing, usage] = await Promise.all([
        apiJson<AccountBilling>(`/api/accounts/${id}/billing`, {}, request),
        apiJson<AccountUsage>(`/api/accounts/${id}/usage`, {}, request),
    ]);
    return { context, billing, fits: usage.fits, currency: billing.currency };
}

export async function action({ request }: { request: Request }) {
    await hostedOnly();
    const form = await request.formData();
    const intent = form.get("intent");
    const { me } = await loadAccountContext(request);
    const ta = createTranslator(me.locale, loadMessages(me.locale, ["account"]), "account");
    const base = `/api/accounts/${me.account.id}/billing`;
    const post = (path: string, body: object) =>
        apiFetch(
            path,
            {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(body),
            },
            request,
        );

    const response =
        intent === "checkout"
            ? await post(`${base}/checkout`, {
                  plan: form.get("plan"),
                  interval: form.get("interval"),
                  currency: form.get("currency"),
              })
            : intent === "portal"
              ? await post(`${base}/portal`, {})
              : null;
    if (!response) return { error: ta("unknownAction") };
    const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!response.ok || !body.url) return { error: body.error ?? ta("billingNotOpened") };
    return redirect(body.url);
}

export default function AccountBillingRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <BillingView
            {...data}
            error={result && "error" in result ? (result.error ?? null) : null}
        />
    );
}
