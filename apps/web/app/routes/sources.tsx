import { Pagination, Panel, SegmentedLinks, Text, usePages } from "deasil-components";
import { historyStart } from "../lib/dashboard.ts";
import { useLocale, useT, metaT, type MetaArgs, type MessageKey } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { MultiLineChart, SERIES_COLOURS } from "../charts/multi-line-chart.tsx";
import { Change } from "../charts/report-table.tsx";
import { bucketText, clipToProject, shareText, type Bucket, type Point } from "../charts/states.ts";
import { ProjectHeader } from "../components/page-header.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { formatNumber, projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import {
    canChangeGoals,
    formatRate,
    goalParams,
    chosenGoal,
    readGoalChart,
    type Goal,
    type GoalChart,
} from "../lib/goals.ts";
import { revenueCell } from "../components/report.tsx";
import { GoalTrend, type GoalSeries } from "../components/goal-trend.tsx";
import { goalChartHref } from "../components/report.tsx";
import { loadGoals } from "../lib/goals.server.ts";
import { GoalPicker } from "../components/goal-picker.tsx";
import { visitExtras } from "../components/report.tsx";
import type { VisitFigures } from "../lib/visits.ts";
import {
    addFilter,
    apiQuery,
    boundsFor,
    previousTitle,
    readScope,
    withScope,
    type Filter,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";

import { DownloadCsv } from "../components/download-csv.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionSources"));
}

type Dimension = "channel" | "source" | "medium" | "campaign" | "content" | "term";

// What GET /api/projects/:id/sources answers with.
export type SourcesReport = {
    // Imported history was left out under a filter.
    importedHidden?: boolean;
    scope: {
        from: string;
        to: string;
        previous: { from: string; to: string } | null;
        filters: Filter[];
    };
    dimension: Dimension;
    // The goal the rows convert on, or none.
    goal: string | null;
    // With a goal chosen: its figures per bucket for the charted lines.
    goalSeries?: GoalSeries;
    rows: {
        value: string;
        visitors: number;
        newVisitors: number;
        visitorDays: number;
        // Visitors in the previous period, or null when the range has none.
        previous: number | null;
        completions: number | null;
        conversions: number | null;
        conversionRate: number | null;
        // A goal with revenue: its sum, null under 5 conversions.
        revenue?: number | null;
        // A website's visits that arrived this way; null when
        // nothing was counted.
        visits?: VisitFigures | null;
    }[];
    // The distinct visitors in the range, which a share is of: a visitor can
    // arrive by more than one channel, so the rows add up to more than this.
    total: number;
    series: { bucket: Bucket; lines: { value: string; points: Point[] }[] };
    // Under a filter, the first day conversions count from, when later than the range's.
    goalFrom: string | null;
    // The first day visits are counted from, when that cuts the range.
    visitsFrom?: string | null;
};

// Each grouping's words, by key: its name, its table's heading, and the
// singular and plural a sentence uses.
const DIMENSIONS: {
    dimension: Dimension;
    label: MessageKey<"dashboard">;
    plural: MessageKey<"reports">;
    word: MessageKey<"reports">;
    words: MessageKey<"reports">;
}[] = [
    {
        dimension: "channel",
        label: "dimensionChannel",
        plural: "channels",
        word: "wordChannel",
        words: "wordChannels",
    },
    {
        dimension: "source",
        label: "dimensionSource",
        plural: "sources",
        word: "wordSource",
        words: "wordSources",
    },
    {
        dimension: "medium",
        label: "dimensionMedium",
        plural: "mediums",
        word: "wordMedium",
        words: "wordMediums",
    },
    {
        dimension: "campaign",
        label: "dimensionCampaign",
        plural: "campaigns",
        word: "wordCampaign",
        words: "wordCampaigns",
    },
    {
        dimension: "content",
        label: "dimensionContent",
        plural: "contents",
        word: "wordContent",
        words: "wordContents",
    },
    {
        dimension: "term",
        label: "dimensionTerm",
        plural: "terms",
        word: "wordTerm",
        words: "wordTerms",
    },
];

// The groupings read from the landing link's own utm_ tags.
const TAGS = new Set<Dimension>(["medium", "campaign", "content", "term"]);

function parseDimension(value: string | null): Dimension {
    return DIMENSIONS.some((each) => each.dimension === value) ? (value as Dimension) : "channel";
}

// The screen's own choices, after the scope in every link: the grouping
// (left out when it is the default) and the goal.
function choices(
    dimension: Dimension,
    goal: string | null,
    chart: GoalChart = "rate",
): Record<string, string> {
    return { ...(dimension === "channel" ? {} : { dimension }), ...goalParams(goal, chart) };
}

export function SourcesView({
    context,
    scope,
    bounds,
    report,
    goals,
    goalChart = "rate",
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    report: SourcesReport;
    goals: Goal[];
    goalChart?: GoalChart;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const locale = useLocale();
    const { project, now } = context;
    const { dimension, rows } = report;
    const goal = goals.find((each) => each.id === report.goal) ?? null;
    const event = goal?.name ?? null;
    const currency = goal?.revenueCurrency ?? null;
    // A page at a time.
    const pages = usePages(rows);
    const current = DIMENSIONS.find((each) => each.dimension === dimension)!;
    const max = Math.max(1, ...rows.map((row) => row.visitors));
    const path = projectHref(project.id, "sources");
    const extra = choices(dimension, report.goal, goalChart);
    const hasVisits = report.rows.some((row) => row.visits !== undefined);
    const compare = report.scope.previous ? previousTitle(scope, td) : null;
    // A row drawn in the trend above carries its line's colour.
    const place = new Map(
        report.series.lines.slice(0, SERIES_COLOURS).map((line, index) => [line.value, index + 1]),
    );

    return (
        <Shell context={context} current={{ project, section: "sources", scope }}>
            <ProjectHeader
                project={project}
                now={now}
                timeZone={context.me.account.timeZone}
                demo={context.demo}
                title={td("sectionSources")}
                scope={scope}
                bounds={bounds}
                path={path}
                extra={extra}
            />

            {/* One row of controls above everything they scope: the chart and the
          table always show the same slice. */}
            <div className="filter-row">
                <SegmentedLinks
                    aria-label={tr("groupBy")}
                    items={DIMENSIONS.map((each) => ({
                        href: withScope(
                            path,
                            scope,
                            choices(each.dimension, report.goal, goalChart),
                        ),
                        label: td(each.label),
                        current: each.dimension === dimension,
                    }))}
                />

                <GoalPicker
                    goals={goals}
                    goal={report.goal}
                    scope={scope}
                    extra={choices(dimension, null)}
                    createHref={canChangeGoals(context) ? projectHref(project.id, "goals") : null}
                />
            </div>

            {report.visitsFrom ? (
                <Text muted className="panel-note">
                    {td("visitsFrom", { day: bucketText(report.visitsFrom, "day", td) })}
                </Text>
            ) : null}
            {report.goalFrom && event ? (
                <Text muted className="panel-note">
                    {report.goalFrom > report.scope.to
                        ? tr("eventNotCounted", { event })
                        : td("conversionsFrom", { day: bucketText(report.goalFrom, "day", td) })}
                </Text>
            ) : null}

            {report.goal && report.goalSeries ? (
                <GoalTrend
                    goalName={goal?.name ?? tr("theGoal")}
                    by={tr(current.word)}
                    chart={goalChart}
                    series={{
                        ...report.goalSeries,
                        lines: report.goalSeries.lines.slice(0, SERIES_COLOURS),
                    }}
                    labelOf={(value) => value}
                    hrefFor={(chart) => goalChartHref(path, scope, extra, chart)}
                    createdAt={historyStart(project)}
                />
            ) : (
                <MultiLineChart
                    importedHidden={report.importedHidden}
                    title={tr("visitorsBy", { dimension: tr(current.word) })}
                    unit={td("visitors")}
                    series={{
                        bucket: report.series.bucket,
                        lines: report.series.lines.slice(0, SERIES_COLOURS).map((line) => ({
                            ...line,
                            label: line.value,
                            points: clipToProject(
                                line.points,
                                report.series.bucket,
                                historyStart(project),
                            ),
                        })),
                    }}
                />
            )}

            <Panel heading={tr(current.plural)}>
                {rows.length === 0 ? (
                    <Text muted>{tr("noVisitorsYet")}</Text>
                ) : (
                    <div className="table-wrap">
                        <table className="breakdown">
                            <caption className="visually-hidden">
                                {event
                                    ? tr("sourcesCaptionEvent", {
                                          event,
                                          dimension: tr(current.word),
                                      })
                                    : tr("sourcesCaption", { dimension: tr(current.word) })}
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">{td(current.label)}</th>
                                    <th scope="col" className="numeric">
                                        {td("visitorsTitle")}
                                    </th>
                                    <th scope="col" className="numeric">
                                        {tr("newVisitors")}
                                    </th>
                                    <th scope="col" className="numeric">
                                        {td("share")}
                                    </th>
                                    {compare ? (
                                        <th scope="col" className="numeric">
                                            {tr("versus", { previous: compare })}
                                        </th>
                                    ) : null}
                                    {event ? (
                                        <>
                                            <th scope="col" className="numeric">
                                                {td("conversions")}
                                            </th>
                                            <th
                                                scope="col"
                                                className="numeric"
                                                aria-describedby="conversion-rate-definition"
                                            >
                                                {td("conversionRate")}
                                            </th>
                                            {currency ? (
                                                <th scope="col" className="numeric">
                                                    {td("revenue")}
                                                </th>
                                            ) : null}
                                        </>
                                    ) : null}
                                    {hasVisits ? (
                                        <>
                                            <th scope="col" className="numeric">
                                                {td("visits")}
                                            </th>
                                            <th scope="col" className="numeric">
                                                {td("bounceRate")}
                                            </th>
                                            <th scope="col" className="numeric">
                                                {td("visitDuration")}
                                            </th>
                                        </>
                                    ) : null}
                                </tr>
                            </thead>
                            <tbody>
                                {pages.rows.map((row) => (
                                    <tr key={row.value}>
                                        <th scope="row">
                                            {/* The bar is decoration: the number beside it is what is
                          read out and what the eye compares. */}
                                            <span
                                                className="breakdown-bar"
                                                style={{ width: `${(row.visitors / max) * 100}%` }}
                                                aria-hidden="true"
                                            />
                                            {place.has(row.value) ? (
                                                <span
                                                    className={`chart-swatch chart-color-${place.get(row.value)} breakdown-swatch`}
                                                    aria-hidden="true"
                                                />
                                            ) : null}
                                            <a
                                                className="breakdown-label"
                                                href={withScope(
                                                    path,
                                                    addFilter(scope, {
                                                        dimension,
                                                        value: row.value,
                                                    }),
                                                    extra,
                                                )}
                                            >
                                                {row.value}
                                                <span className="visually-hidden">
                                                    {td("filterToThis", { word: tr(current.word) })}
                                                </span>
                                            </a>
                                        </th>
                                        <td className="numeric" data-label={td("visitorsTitle")}>
                                            {formatNumber(row.visitors, locale)}
                                        </td>
                                        <td className="numeric" data-label={tr("newVisitors")}>
                                            {formatNumber(row.newVisitors, locale)}
                                        </td>
                                        <td className="numeric" data-label={td("share")}>
                                            {shareText(row.visitors, report.total, td)}
                                        </td>
                                        {compare ? (
                                            <td
                                                className="numeric"
                                                data-label={tr("versus", { previous: compare })}
                                            >
                                                <Change
                                                    row={{
                                                        count: row.visitors,
                                                        previous: row.previous,
                                                    }}
                                                    previousTitle={compare}
                                                />
                                            </td>
                                        ) : null}
                                        {event ? (
                                            <>
                                                <td
                                                    className="numeric"
                                                    data-label={td("conversions")}
                                                >
                                                    {row.conversions === null
                                                        ? "—"
                                                        : formatNumber(row.conversions, locale)}
                                                </td>
                                                <td
                                                    className="numeric"
                                                    data-label={td("conversionRate")}
                                                >
                                                    {formatRate(row.conversionRate, locale)}
                                                </td>
                                                {currency ? (
                                                    <td
                                                        className="numeric"
                                                        data-label={td("revenue")}
                                                    >
                                                        {revenueCell(row.revenue, currency, td)}
                                                    </td>
                                                ) : null}
                                            </>
                                        ) : null}
                                        {hasVisits ? (
                                            <>
                                                <td className="numeric" data-label={td("visits")}>
                                                    {visitExtras(row.visits, td).extras.visits}
                                                </td>
                                                <td
                                                    className="numeric"
                                                    data-label={td("bounceRate")}
                                                >
                                                    {visitExtras(row.visits, td).extras.bounce}
                                                </td>
                                                <td
                                                    className="numeric"
                                                    data-label={td("visitDuration")}
                                                >
                                                    {visitExtras(row.visits, td).extras.duration}
                                                </td>
                                            </>
                                        ) : null}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <Pagination
                            aria-label={tr("pagesOf", { list: tr(current.words) })}
                            {...pages}
                        />
                        <p className="panel-note">
                            <DownloadCsv href={withScope(`${path}.csv`, scope, extra)} />
                        </p>
                    </div>
                )}
                <div className="panel-note muted footnote">
                    {event ? (
                        <p id="conversion-rate-definition">
                            {tr("conversionRateDefinition", { event })}
                        </p>
                    ) : null}
                    <p>
                        {tr.rich(
                            "directMeans",
                            {},
                            { strong: (chunks) => <strong>{chunks}</strong> },
                        )}
                    </p>
                    {/* Grouped by one of the link's tags, an empty value is mostly a
              link without it, which the reader should not take for a fault. */}
                    {TAGS.has(dimension) ? (
                        <p>
                            {tr.rich(
                                "notSetTag",
                                { tag: dimension },
                                { strong: (chunks) => <strong>{chunks}</strong> },
                            )}
                        </p>
                    ) : (
                        <p>
                            {tr.rich(
                                "notSetSource",
                                {},
                                { strong: (chunks) => <strong>{chunks}</strong> },
                            )}
                        </p>
                    )}
                    {hasVisits ? <p>{tr("visitDefinition")}</p> : null}
                    <p>{tr("sourcesFootnote")}</p>
                </div>
            </Panel>
        </Shell>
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
    // An extension has no referrer and no landing page, so the screen does not
    // exist for one — the same answer as a project that is not yours.
    if (context.project.kind !== "web") throw new Response("No such project", { status: 404 });

    const url = new URL(request.url);
    const bounds = boundsFor(context.project, context.now);
    const scope = readScope(url, bounds);
    const dimension = parseDimension(url.searchParams.get("dimension"));
    const goals = await loadGoals(context, request);
    const goal = chosenGoal(url, goals);
    const own = new URLSearchParams({ dimension, ...goalParams(goal) });

    const response = await apiFetch(
        `${context.apiBase}/sources?${apiQuery(scope)}&${own}`,
        {},
        request,
    );
    ensureOk("Sources", response);

    return {
        context,
        scope,
        bounds,
        report: (await response.json()) as SourcesReport,
        goals,
        goalChart: readGoalChart(url),
    };
}

export default function SourcesRoute() {
    const data = useLoaderData<typeof loader>();
    return <SourcesView {...data} />;
}
