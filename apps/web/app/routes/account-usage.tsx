import { PageHeader } from "deasil-components/views";
import { Panel, Table, Text } from "deasil-components";
import { useLocale, type MetaArgs, metaT, useT } from "../i18n/react.tsx";
import { redirect, useLoaderData } from "react-router";
import type { Usage } from "../../../api/src/usage/usage.ts";
import { Shell } from "../components/shell.tsx";
import { apiJson } from "../lib/api.ts";
import { atLeast, type AccountContext } from "../lib/dashboard.ts";
import { loadAccountContext } from "../lib/dashboard.server.ts";
import { privateMeta } from "../lib/seo.ts";
import { count, monthLabel } from "../lib/counts.ts";
import "../styles/dashboard-pages.css";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("accountUsageOnly"));
}

// The account's events: this month's, each project's, and the six months
// before. For every member, since it is about the account, not a setting, and
// the same on every copy: a plan and its limits are not the core's.
export function UsageView({ context, usage }: { context: AccountContext; usage: Usage }) {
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

export async function loader({ request }: { request: Request }) {
    const context = await loadAccountContext(request);
    // Usage is the whole account's, an Admin's to see: anyone else sees only
    // the projects on their list.
    if (!atLeast(context.me.account.role, "admin")) throw redirect("/projects");
    const usage = await apiJson<Usage>(`/api/accounts/${context.me.account.id}/usage`, {}, request);
    return { context, usage };
}

export default function AccountUsageRoute() {
    return <UsageView {...useLoaderData<typeof loader>()} />;
}
