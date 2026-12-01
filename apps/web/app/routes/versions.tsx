import { Text } from "deasil-components";
import { formatPercent } from "../i18n/format.ts";
import { useT, metaT, type MetaArgs, type Translator } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { MultiLineChart } from "../charts/multi-line-chart.tsx";
import { GoalTrend, type GoalSeries } from "../components/goal-trend.tsx";
import { goalChartHref, ReportView, type Breakdown } from "../components/report.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { peopleWord, projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import {
    chosenGoal,
    goalParams,
    goalQuery,
    readGoalChart,
    type Goal,
    type GoalChart,
} from "../lib/goals.ts";
import { loadGoals } from "../lib/goals.server.ts";
import { apiQuery, boundsFor, readScope, type Scope, type ScopeBounds } from "../lib/scope.ts";
import { DOCS_URL, privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionVersions"));
}

type SharePoint = { label: string; value: number | null; partial?: true };

/** What GET /api/projects/:id/versions answers (apps/api versions/report.ts). */
export type Versions = {
    scope: Breakdown["scope"];
    newest: string | null;
    top: { value: string; users: number; share: number; firstSeen: string }[];
    adoption: {
        bucket: Breakdown["series"]["bucket"];
        // Newest first, as the API orders them, so a version keeps its colour.
        lines: { value: string; points: SharePoint[] }[];
        other: SharePoint[] | null;
    };
    recorded: number;
    unrecorded: number;
    // With a goal chosen: each charted version's figures per bucket, and Other's.
    goalSeries?: GoalSeries;
};

export const VERSIONS_GUIDE = `${DOCS_URL}guide/versions#sending-a-version`;

/** "2.4.0 (newest)" for the newest version, the version as sent otherwise. */
export function versionLabel(
    value: string,
    newest: string | null,
    tr: Translator<"reports">,
): string {
    return value === newest ? tr("newestVersion", { version: value }) : value;
}

/**
 * Which versions people run, how fast a new one takes hold, and how each did:
 * each day's shares by version above the table of users
 * per version, every row a filter for comparing releases.
 */
export function VersionsView({
    context,
    scope,
    bounds,
    versions,
    breakdown,
    goals = [],
    goal = null,
    goalChart = "rate",
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    versions: Versions;
    breakdown: Breakdown;
    goals?: Goal[];
    goal?: string | null;
    goalChart?: GoalChart;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const people = peopleWord(context.project.kind, td);
    const title = tr("shareByVersion", { people });
    const lines = versions.adoption.lines;
    const place = new Map(lines.map((line, index) => [line.value, index + 1]));
    const last = lines[0]?.points.length ? lines[0].points.length - 1 : -1;
    const description =
        last < 0
            ? title
            : tr(
                  versions.adoption.bucket === "month"
                      ? "lastMonth"
                      : versions.adoption.bucket === "week"
                        ? "lastWeek"
                        : "lastDay",
                  {
                      title,
                      values: lines
                          .map((line) => {
                              const value = line.points[last]?.value;
                              return value === null || value === undefined
                                  ? tr("versionNoData", { version: line.value })
                                  : tr("versionShare", {
                                        version: line.value,
                                        value: formatPercent(tr.locale, value / 100, 1),
                                    });
                          })
                          .join(", "),
                  },
              );

    const extra = goalParams(goal, goalChart);
    const path = projectHref(context.project.id, "versions");
    const goalName = goals.find((each) => each.id === goal)?.name;
    const trend =
        lines.length === 0 ? null : goal && versions.goalSeries ? (
            // With a goal, its rate (or conversions) by version, in the same order
            // and colours, so a release that converts worse falls below the others.
            <GoalTrend
                goalName={goalName ?? tr("theGoal")}
                by={tr("wordVersion")}
                chart={goalChart}
                series={versions.goalSeries}
                labelOf={(value) => versionLabel(value, versions.newest, tr)}
                hrefFor={(chart) => goalChartHref(path, scope, extra, chart)}
                otherLabel={tr("otherVersions")}
                createdAt={context.project.createdAt}
            />
        ) : (
            <MultiLineChart
                title={title}
                unit={tr("shareOfPeople", { people })}
                description={description}
                series={{
                    bucket: versions.adoption.bucket,
                    lines: lines.map((line) => ({
                        value: line.value,
                        label: versionLabel(line.value, versions.newest, tr),
                        points: line.points,
                    })),
                }}
                {...(versions.adoption.other
                    ? { other: { label: tr("otherVersions"), points: versions.adoption.other } }
                    : {})}
            />
        );

    return (
        <ReportView
            context={context}
            scope={scope}
            bounds={bounds}
            section="versions"
            title={td("sectionVersions")}
            extra={extra}
            breakdown={breakdown}
            goals={goals}
            trend={trend}
            placeOf={(value) => place.get(value)}
            table={{
                heading: td("sectionVersions"),
                nameHeading: tr("version"),
                labelOf: (value) => value,
                tagOf: (value) => (value === breakdown.newest ? tr("newest") : undefined),
                filter: "version",
                filterWord: tr("wordVersion"),
            }}
            empty={<Text muted>{tr("noVersionsInRange")}</Text>}
            notes={
                breakdown.unrecorded > 0 ? (
                    <Text muted className="panel-note">
                        {td(
                            context.project.kind === "web"
                                ? "unrecordedVisitors"
                                : "unrecordedUsers",
                            {
                                count: breakdown.unrecorded,
                                what: tr("wordVersion"),
                                why: tr("whyVersion"),
                            },
                        )}{" "}
                        <a href={VERSIONS_GUIDE}>{tr("howToSendVersion")}</a>
                    </Text>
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
    const url = new URL(request.url);
    const bounds = boundsFor(context.project, context.now);
    const scope = readScope(url, bounds);
    const goals = await loadGoals(context, request);
    const goal = chosenGoal(url, goals);

    const [adoption, table] = await Promise.all([
        apiFetch(`${context.apiBase}/versions?${apiQuery(scope)}${goalQuery(goal)}`, {}, request),
        apiFetch(
            `${context.apiBase}/breakdown?dimension=version&${apiQuery(scope)}${goalQuery(goal)}`,
            {},
            request,
        ),
    ]);
    ensureOk("Versions", adoption, table);

    return {
        context,
        scope,
        bounds,
        versions: (await adoption.json()) as Versions,
        breakdown: (await table.json()) as Breakdown,
        goals,
        goal,
        goalChart: readGoalChart(url),
    };
}

export default function VersionsRoute() {
    return <VersionsView {...useLoaderData<typeof loader>()} />;
}
