import { Panel, Text } from "deasil-components";
import { useT, metaT, type MetaArgs } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { ReportTable } from "../charts/report-table.tsx";
import { ReportView, type Breakdown } from "../components/report.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { peopleWord, projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import {
    goalParams,
    goalQuery,
    chosenGoal,
    readGoalChart,
    type Goal,
    type GoalChart,
} from "../lib/goals.ts";
import { loadGoals } from "../lib/goals.server.ts";
import {
    addFilter,
    apiQuery,
    boundsFor,
    previousTitle,
    readScope,
    valueLabel,
    withScope,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionReferrals"));
}

/**
 * The external sites that sent visitors, each by name and
 * address: "Reddit · reddit.com", or the address alone for a site nobody has
 * named. Choosing one filters the dashboard to it, and this page then shows
 * the pages its visitors landed on.
 */
export function ReferralsView({
    context,
    scope,
    bounds,
    breakdown,
    landing,
    goals = [],
    goal = null,
    goalChart = "rate",
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    breakdown: Breakdown;
    // The chosen site's landing pages, or null when no site is chosen.
    landing: Breakdown | null;
    goals?: Goal[];
    goal?: string | null;
    goalChart?: GoalChart;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const extra = goalParams(goal, goalChart);
    const path = projectHref(context.project.id, "referrals");
    const names = new Map(
        breakdown.rows.flatMap((row) => (row.name ? [[row.value, row.name] as const] : [])),
    );
    const labelOf = (value: string) => {
        const address = valueLabel({ dimension: "referrer", value }, td);
        const name = names.get(value);
        return name ? `${name} · ${address}` : address;
    };
    const People = peopleWord(context.project.kind, td, true);

    return (
        <ReportView
            context={context}
            scope={scope}
            bounds={bounds}
            section="referrals"
            title={td("sectionReferrals")}
            breakdown={breakdown}
            extra={extra}
            goals={goals}
            goalChart={goalChart}
            table={{
                heading: tr("referringSites"),
                nameHeading: tr("site"),
                labelOf,
                filter: "referrer",
                filterWord: tr("wordSite"),
                newVisitors: true,
            }}
            notes={
                <Text muted className="panel-note">
                    {tr.rich(
                        "noReferrerNote",
                        {},
                        {
                            sources: (chunks) => (
                                <a href={projectHref(context.project.id, "sources")}>{chunks}</a>
                            ),
                        },
                    )}
                </Text>
            }
            after={
                landing && landing.rows.length > 0 ? (
                    <Panel heading={tr("landingPages")}>
                        <div>
                            <ReportTable
                                caption={tr("landingPages")}
                                nameHeading={td("dimensionEntry")}
                                valueHeading={People}
                                secondHeading={td("newPeople", {
                                    people: peopleWord(context.project.kind, td),
                                })}
                                denominator={landing.recorded}
                                previousTitle={
                                    landing.scope.previous ? previousTitle(scope, td) : null
                                }
                                filterWord={td("pagesEntryWord")}
                                identifiers
                                downloadHref={withScope(`${path}.csv`, scope, {
                                    ...extra,
                                    landing: "1",
                                })}
                                rows={landing.rows.map((row) => ({
                                    value: row.value,
                                    label: row.value,
                                    count: row.visitors,
                                    previous: row.previous,
                                    second: row.newVisitors,
                                    href: withScope(
                                        path,
                                        addFilter(scope, { dimension: "entry", value: row.value }),
                                        extra,
                                    ),
                                }))}
                            />
                        </div>
                    </Panel>
                ) : null
            }
        />
    );
}

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    const context = await loadProjectContext(request, params.projectId);
    // An extension has no referrer, so the screen does not exist for one — the
    // same answer as a project that is not yours.
    if (context.project.kind !== "web") throw new Response("No such project", { status: 404 });

    const url = new URL(request.url);
    const bounds = boundsFor(context.project, context.now);
    const scope = readScope(url, bounds);
    const chosen = scope.filters.some((filter) => filter.dimension === "referrer");
    const goals = await loadGoals(context, request);
    const goal = chosenGoal(url, goals);

    const [sitesResponse, landingResponse] = await Promise.all([
        apiFetch(
            `${context.apiBase}/breakdown?dimension=referrer&${apiQuery(scope)}${goalQuery(goal)}`,
            {},
            request,
        ),
        chosen
            ? apiFetch(
                  `${context.apiBase}/breakdown?dimension=entry&${apiQuery(scope)}`,
                  {},
                  request,
              )
            : null,
    ]);
    ensureOk("Referrals", sitesResponse, landingResponse);

    return {
        context,
        scope,
        bounds,
        breakdown: (await sitesResponse.json()) as Breakdown,
        landing: landingResponse ? ((await landingResponse.json()) as Breakdown) : null,
        goals,
        goal,
        goalChart: readGoalChart(url),
    };
}

export default function ReferralsRoute() {
    return <ReferralsView {...useLoaderData<typeof loader>()} />;
}
