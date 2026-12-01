import { PageHeader } from "deasil-components/views";
import { Badge, Meter, Panel, Table, Text } from "deasil-components";
import type { Locale } from "../i18n/locales.ts";
import { useLocale, type MetaArgs, metaT, useT, useLocalePath } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { PAID_PLANS, eventsOf } from "../../../api/src/plans/plans.ts";
import { Shell } from "../components/shell.tsx";
import { apiJson } from "../lib/api.ts";
import { writtenDay } from "../lib/billing.ts";
import { atLeast, type AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import { count, monthLabel, resumesOn, type AccountUsage, planLabel } from "../lib/usage.ts";
import "../styles/dashboard-pages.css";
import { isSelfHosted, useSite } from "../lib/site.tsx";
import type { SelfHostedUsage } from "../../../api/src/plans/usage.ts";

// The largest plan's events: a trial's bar runs to it, with every plan marked
// at an even step, as limits that grow fivefold are read.
const LARGEST = PAID_PLANS[PAID_PLANS.length - 1]!.events;

// "500K", "2M": the marks under the bar have room for a few characters.
const compact = (value: number, locale: Locale) =>
    new Intl.NumberFormat(locale, { notation: "compact" }).format(value);

export function meta({ matches = [] }: MetaArgs = {}) {
    // A self-hosted copy's page has no plan in its name.
    const selfHosted = matches.some(
        (match) =>
            (match?.loaderData as { site?: { edition?: string } } | undefined)?.site?.edition ===
            "self-hosted",
    );
    return privateMeta(
        metaT(matches, "dashboard").t(selfHosted ? "accountUsageOnly" : "accountUsage"),
    );
}

// The account's plan and its events this month,
// for every member: it is about the account, not a setting. The billing
// project adds the admin-only parts.
// A self-hosted copy's: the month's events, with no plan, limit or pause.
function SelfHostedUsageView({
    context,
    usage,
}: {
    context: AccountContext;
    usage: SelfHostedUsage;
}) {
    const locale = useLocale();
    const td = useT("dashboard");
    const ta = useT("account");
    return (
        <Shell context={context} page="account-usage">
            <PageHeader title={td("accountUsageOnly")} description={context.me.account.name} />
            <Panel
                heading={ta("thisMonth")}
                actions={<p className="panel-head-note">{monthLabel(usage.month, locale)}</p>}
                surface="raised"
                className="page-panel"
            >
                <div className="stack">
                    <p>
                        {ta("eventsIn", {
                            count: count(usage.events, locale),
                            month: monthLabel(usage.month, locale),
                        })}
                    </p>
                    <Text muted>{ta("countedHourly")}</Text>
                    {usage.projects.length > 0 ? (
                        <Table
                            caption={ta("eventsByProject")}
                            columns={[
                                { id: "c0", label: td("project") },
                                { id: "c1", label: ta("events"), numeric: true },
                            ]}
                            rows={usage.projects}
                            rowKey={(project) => String(project.id)}
                            narrowLayout="cards"
                            cell={(project, column) =>
                                column === "c0" ? project.name : count(project.events, locale)
                            }
                        />
                    ) : null}
                </div>
            </Panel>
            <Panel heading={ta("monthsBefore")} surface="raised" className="page-panel">
                <div>
                    <Table
                        caption={ta("lastSixMonths")}
                        columns={[
                            { id: "c0", label: ta("month") },
                            { id: "c1", label: ta("events"), numeric: true },
                        ]}
                        rows={usage.months}
                        rowKey={(month) => String(month.month)}
                        narrowLayout="cards"
                        cell={(month, column) =>
                            column === "c0"
                                ? monthLabel(month.month, locale)
                                : count(month.events, locale)
                        }
                    />
                </div>
            </Panel>
        </Shell>
    );
}

export function UsageView({
    context,
    usage,
}: {
    context: AccountContext;
    usage: AccountUsage | SelfHostedUsage;
}) {
    if (isSelfHosted(useSite()) || !("plan" in usage))
        return <SelfHostedUsageView context={context} usage={usage} />;
    return <HostedUsageView context={context} usage={usage} />;
}

function HostedUsageView({ context, usage }: { context: AccountContext; usage: AccountUsage }) {
    const locale = useLocale();
    const td = useT("dashboard");
    const ta = useT("account");
    const localePath = useLocalePath();
    const { account } = context.me;
    const limit = eventsOf(usage.plan);
    return (
        <Shell context={context} page="account-usage">
            <PageHeader title={td("accountUsage")} description={account.name} />

            <Panel
                heading={ta("plan")}
                actions={<Badge tone="accent">{planLabel(usage.plan, td)}</Badge>}
                surface="raised"
                className="page-panel"
            >
                <div className="stack">
                    {limit === null ? (
                        <p className="usage-plan">
                            {usage.trialEndsAt
                                ? ta("trialUntil", { day: writtenDay(usage.trialEndsAt, locale) })
                                : ta("trialOpen")}
                        </p>
                    ) : (
                        <p className="usage-plan">
                            {ta("planEvents", {
                                plan: planLabel(usage.plan, td),
                                count: count(limit, locale),
                            })}
                        </p>
                    )}
                    <Text muted>
                        <a href={localePath("/pricing")}>{ta("seePlans")}</a>.
                    </Text>
                    {/* Billing is the admins'. */}
                    {atLeast(account.role, "admin") ? null : (
                        <Text muted>{ta("adminsManageBilling")}</Text>
                    )}
                </div>
            </Panel>

            <Panel
                heading={ta("thisMonth")}
                actions={<p className="panel-head-note">{monthLabel(usage.month, locale)}</p>}
                surface="raised"
                className="page-panel"
            >
                <div className="stack">
                    {limit === null ? (
                        <>
                            {/* A trial has no limit, so its events are measured against the
                  paid plans, the one they fit picked out. */}
                            <Meter
                                label={td("eventsThisMonth")}
                                value={Math.min(usage.events, LARGEST)}
                                maxValue={LARGEST}
                                scale="stepped"
                                valueLabel={ta("eventsCount", {
                                    count: count(usage.events, locale),
                                })}
                                marks={PAID_PLANS.map((plan) => ({
                                    at: plan.events,
                                    label: compact(plan.events, locale),
                                    sublabel: plan.name,
                                    current: plan.id === usage.fits,
                                }))}
                            />
                            <p>
                                {ta("eventsIn", {
                                    count: count(usage.events, locale),
                                    month: monthLabel(usage.month, locale),
                                })}
                            </p>
                            <p>
                                {usage.fits
                                    ? ta("planFits", { plan: planLabel(usage.fits, td) })
                                    : ta("moreThanScale")}
                            </p>
                        </>
                    ) : (
                        <>
                            {/* The bar runs to the pause point, so the limit and the pause
                  read as two marks along it. */}
                            <Meter
                                label={td("eventsThisMonth")}
                                value={Math.min(usage.events, usage.pauseAt)}
                                maxValue={usage.pauseAt}
                                valueLabel={ta("eventsCount", {
                                    count: count(usage.events, locale),
                                })}
                                marks={[
                                    {
                                        at: limit,
                                        label: compact(limit, locale),
                                        sublabel: planLabel(usage.plan, td),
                                        current: true,
                                    },
                                    {
                                        at: usage.pauseAt,
                                        label: compact(usage.pauseAt, locale),
                                        sublabel: ta("pauseMark"),
                                    },
                                ]}
                            />
                            <p>
                                {ta("eventsOfPlan", {
                                    count: count(usage.events, locale),
                                    month: monthLabel(usage.month, locale),
                                    limit: count(limit, locale),
                                    plan: planLabel(usage.plan, td),
                                })}
                            </p>
                            <Text muted>
                                {ta("pausesAt", { count: count(usage.pauseAt, locale) })}
                            </Text>
                        </>
                    )}
                    {usage.state === "paused" ? (
                        <p role="status">
                            {ta("pausedUntil", {
                                day: resumesOn(new Date(`${usage.month}-01T00:00:00Z`), locale),
                            })}
                        </p>
                    ) : null}
                    <Text muted>{ta("countedHourly")}</Text>
                    {usage.projects.length > 0 ? (
                        <Table
                            caption={ta("eventsByProject")}
                            columns={[
                                { id: "c0", label: td("project") },
                                { id: "c1", label: ta("events"), numeric: true },
                            ]}
                            rows={usage.projects}
                            rowKey={(project) => String(project.id)}
                            narrowLayout="cards"
                            cell={(project, column) => {
                                switch (column) {
                                    case "c0":
                                        return project.name;
                                    default:
                                        return count(project.events, locale);
                                }
                            }}
                        />
                    ) : null}
                </div>
            </Panel>

            <Panel heading={ta("monthsBefore")} surface="raised" className="page-panel">
                <div>
                    <Table
                        caption={ta("lastSixMonths")}
                        columns={[
                            { id: "c0", label: ta("month") },
                            { id: "c1", label: ta("events"), numeric: true },
                            { id: "c2", label: ta("plan") },
                        ]}
                        rows={usage.months}
                        rowKey={(month) => String(month.month)}
                        narrowLayout="cards"
                        cell={(month, column) => {
                            switch (column) {
                                case "c0":
                                    return monthLabel(month.month, locale);
                                case "c1":
                                    return count(month.events, locale);
                                default:
                                    return month.over ? (
                                        <Badge tone="danger">{ta("overPlan")}</Badge>
                                    ) : (
                                        "—"
                                    );
                            }
                        }}
                    />
                </div>
            </Panel>
        </Shell>
    );
}

export async function loader({ request }: { request: Request }) {
    const context = await loadAccountContext(request);
    const usage = await apiJson<AccountUsage | SelfHostedUsage>(
        `/api/accounts/${context.me.account.id}/usage`,
        {},
        request,
    );
    return { context, usage };
}

export default function AccountUsageRoute() {
    return <UsageView {...useLoaderData<typeof loader>()} />;
}
