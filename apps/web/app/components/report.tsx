import { Panel, Text } from "deasil-components";
import { historyStart } from "../lib/dashboard.ts";
import { useLocale, useT, type Translator } from "../i18n/react.tsx";
import { ChartFrame } from "../charts/chart-frame.tsx";
import { MultiLineChart, SERIES_COLOURS } from "../charts/multi-line-chart.tsx";
import { ReportTable } from "../charts/report-table.tsx";
import { bucketText, clipToProject, type Bucket, type Point } from "../charts/states.ts";
import {
    formatNumber,
    peopleWord,
    projectHref,
    type ProjectContext,
    type Section,
} from "../lib/dashboard.ts";
import {
    addFilter,
    filterLabel,
    previousTitle,
    rangePhrase,
    withScope,
    type Filter,
    type FilterDimension,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import {
    canChangeGoals,
    formatMoney,
    formatRate,
    type Goal,
    type GoalChart,
} from "../lib/goals.ts";
import { GoalTrend, type GoalSeries } from "./goal-trend.tsx";
import { durationText, rateText, type VisitFigures } from "../lib/visits.ts";
import { GoalPicker } from "./goal-picker.tsx";
import { ProjectHeader } from "./page-header.tsx";

const GOAL_COLUMNS = (t: Translator<"dashboard">) => [
    { id: "conversions", label: t("conversions") },
    { id: "rate", label: t("conversionRate") },
];
// A goal with revenue adds its sum.
const REVENUE_COLUMN = (t: Translator<"dashboard">) => ({ id: "revenue", label: t("revenue") });

// A revenue cell: the sum in the goal's currency, or under 5 conversions a
// dash with a name, so one buyer's payment is never shown.
export function revenueCell(
    revenue: number | null | undefined,
    currency: string,
    t: Translator<"dashboard">,
): React.ReactNode {
    return revenue === null || revenue === undefined ? (
        <>
            <span aria-hidden="true">—</span>
            <span className="visually-hidden">{t("fewerThanFiveConversions")}</span>
        </>
    ) : (
        formatMoney(revenue, currency, t.locale)
    );
}

// A website's visits beside each traffic row.
const VISIT_COLUMNS = (t: Translator<"dashboard">) => [
    { id: "visits", label: t("visits"), sortable: true },
    { id: "bounce", label: t("bounceRate"), sortable: true },
    { id: "duration", label: t("visitDuration"), sortable: true },
];

// A visit figure's cell: its text, or under 5 visits a dash with a name.
function visitCell(text: string | null, t: Translator<"dashboard">): React.ReactNode {
    return text === null ? (
        <>
            <span aria-hidden="true">—</span>
            <span className="visually-hidden">{t("fewerThanFiveVisits")}</span>
        </>
    ) : (
        text
    );
}

/** A row's visit cells, and what they sort by. A row with nothing counted shows plain dashes. */
export function visitExtras(visits: VisitFigures | null | undefined, t: Translator<"dashboard">) {
    return {
        extras: {
            visits: visits ? formatNumber(visits.visits, t.locale) : "—",
            bounce: visits
                ? visitCell(
                      visits.bounceRate === null ? null : rateText(visits.bounceRate, t.locale),
                      t,
                  )
                : "—",
            duration: visits
                ? visitCell(
                      visits.averageSeconds === null
                          ? null
                          : durationText(visits.averageSeconds, t),
                      t,
                  )
                : "—",
        } as Record<string, React.ReactNode>,
        extraSort: {
            visits: visits?.visits ?? null,
            bounce: visits?.bounceRate ?? null,
            duration: visits?.averageSeconds ?? null,
        },
    };
}
import { Shell } from "./shell.tsx";

/** What GET /api/projects/:id/breakdown answers with. */
export type Breakdown = {
    // Imported history was left out under a filter.
    importedHidden?: boolean;
    scope: {
        from: string;
        to: string;
        previous: { from: string; to: string } | null;
        filters: Filter[];
    };
    dimension: FilterDimension;
    // newVisitors: those whose first day was in the range. name: a referring
    // site's name, when it is more than its address.
    rows: {
        value: string;
        visitors: number;
        newVisitors: number;
        previous: number | null;
        name?: string;
        // With a goal chosen.
        completions?: number;
        conversions?: number;
        conversionRate?: number | null;
        // A goal with revenue: its sum, null under 5 conversions.
        revenue?: number | null;
        // A website's traffic rows; null when nothing was counted.
        visits?: VisitFigures | null;
    }[];
    // The first day visits are counted from, when that cuts the range.
    visitsFrom?: string | null;
    goal?: string | null;
    // Under a filter, the first day the goal's figures count from.
    goalFrom?: string | null;
    rest: { rows: number; visitors: number };
    recorded: number;
    unrecorded: number;
    series: { bucket: Bucket; lines: { value: string; points: Point[] }[] };
    // By version: the version first seen latest.
    newest?: string | null;
    // With a goal chosen: its figures per bucket for the charted lines.
    goalSeries?: GoalSeries;
    regionsListed?: boolean;
};

/** The table a report page shows: what its rows are and what clicking one does. */
export type ReportTableSpec = {
    heading: string;
    nameHeading: string;
    labelOf: (value: string) => string;
    // A word after a row's name, in a badge (the newest version).
    tagOf?: (value: string) => string | undefined;
    // The dimension a row's link filters on, or null when rows are not filters.
    filter: FilterDimension | null;
    filterWord: string;
    // Shows a New visitors column (Entry pages, Referrals).
    newVisitors?: true;
};

/** The same page with the goal chart's other choice, everything else kept. */
export function goalChartHref(
    path: string,
    scope: Scope,
    extra: Record<string, string> | undefined,
    chart: GoalChart,
): string {
    const { chart: _shown, ...rest } = extra ?? {};
    return withScope(path, scope, { ...rest, ...(chart === "conversions" ? { chart } : {}) });
}

/**
 * Every report page's frame: the header with the range picker
 * and filters, then either the state the data is in — waiting for a first
 * event, or nothing matching the filters — or a trend of the first five rows
 * above a table of every row. `before` sits between the header and the
 * report (the Devices tabs); `notes` under the table.
 */
export function ReportView({
    context,
    scope,
    bounds,
    section,
    title,
    extra,
    breakdown,
    table,
    tabs,
    before,
    notes,
    empty,
    lead,
    after,
    goals,
    trend,
    placeOf,
    goalChart = "rate",
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    section: Section;
    title: string;
    extra?: Record<string, string>;
    breakdown: Breakdown;
    table: ReportTableSpec;
    // The page's own tabs (its range-tabs nav), set in one row with the goal picker.
    tabs?: React.ReactNode;
    before?: React.ReactNode;
    notes?: React.ReactNode;
    // What to say when there are no rows, when the page knows why.
    empty?: React.ReactNode;
    // Above the trend, only when the frame shows data (the Locations map).
    lead?: React.ReactNode;
    // Below the table, only when the frame shows data (a referring site's landing pages).
    after?: React.ReactNode;
    // The project's goals, for a goal picker beside the report's own controls.
    goals?: Goal[];
    // In place of the trend of the first five rows, when the page draws its own
    // (the Versions adoption chart); null draws nothing.
    trend?: React.ReactNode;
    // Each row's place in that chart, for its swatch, when the page draws its own.
    placeOf?: (value: string) => number | undefined;
    // With a goal chosen, what the trend draws: its conversion rate or its conversions.
    goalChart?: GoalChart;
}) {
    const t = useT("dashboard");
    const locale = useLocale();
    const { project, now } = context;
    const path = projectHref(project.id, section);
    const people = peopleWord(project.kind, t);
    const People = peopleWord(project.kind, t, true);
    const nothing = breakdown.recorded + breakdown.unrecorded === 0;
    // German writes its nouns with a capital, so only the catalog's own
    // sentence decides the heading's case: "Visitors by country", "Besucher nach Land".
    const trendTitle = t("peopleByDimension", {
        people: People,
        dimension:
            t.locale === "de" ? table.nameHeading : table.nameHeading.toLocaleLowerCase(locale),
    });
    const hasVisits = breakdown.rows.some((row) => row.visits !== undefined);
    // The chosen goal's currency, when it has revenue.
    const currency = goals?.find((each) => each.id === breakdown.goal)?.revenueCurrency ?? null;

    let body: React.ReactNode;
    if (project.lastEventAt === null) {
        body = (
            <ChartFrame
                title={table.heading}
                status={{ kind: "first-run", installHref: projectHref(project.id, "setup") }}
            />
        );
    } else if (nothing && scope.filters.length > 0) {
        body = (
            <ChartFrame
                title={table.heading}
                status={{
                    kind: "no-match",
                    people,
                    filters: scope.filters.map((filter) => filterLabel(filter, t, project.kind)),
                    range: rangePhrase(scope, t),
                    clearHref: withScope(path, { ...scope, filters: [] }, extra),
                }}
            />
        );
    } else {
        const lines = breakdown.series.lines.slice(0, SERIES_COLOURS);
        const place = new Map(lines.map((line, index) => [line.value, index + 1]));
        body = (
            <>
                {lead}
                {trend !== undefined ? (
                    trend
                ) : breakdown.goal && breakdown.goalSeries ? (
                    <GoalTrend
                        goalName={
                            goals?.find((each) => each.id === breakdown.goal)?.name ?? "the goal"
                        }
                        by={table.nameHeading.toLowerCase()}
                        chart={goalChart}
                        series={{
                            ...breakdown.goalSeries,
                            lines: breakdown.goalSeries.lines.slice(0, SERIES_COLOURS),
                        }}
                        labelOf={table.labelOf}
                        hrefFor={(chart) => goalChartHref(path, scope, extra, chart)}
                        createdAt={historyStart(project)}
                    />
                ) : (
                    <MultiLineChart
                        importedHidden={breakdown.importedHidden}
                        title={trendTitle}
                        unit={people}
                        series={{
                            bucket: breakdown.series.bucket,
                            lines: lines.map((line) => ({
                                ...line,
                                label: table.labelOf(line.value),
                                points: clipToProject(
                                    line.points,
                                    breakdown.series.bucket,
                                    historyStart(project),
                                ),
                            })),
                        }}
                    />
                )}
                <Panel heading={table.heading}>
                    <>
                        {breakdown.rows.length === 0 ? (
                            (empty ?? <Text muted>{t("nothingYet")}</Text>)
                        ) : (
                            <ReportTable
                                caption={table.heading}
                                nameHeading={table.nameHeading}
                                valueHeading={People}
                                denominator={breakdown.recorded}
                                // None when the API has no previous period: all time, or one
                                // that ended before the project existed.
                                previousTitle={
                                    breakdown.scope.previous ? previousTitle(scope, t) : null
                                }
                                filterWord={table.filter ? table.filterWord : undefined}
                                extraColumns={[
                                    ...(breakdown.goal ? GOAL_COLUMNS(t) : []),
                                    ...(currency ? [REVENUE_COLUMN(t)] : []),
                                    ...(hasVisits ? VISIT_COLUMNS(t) : []),
                                ]}
                                downloadHref={withScope(`${path}.csv`, scope, extra)}
                                secondHeading={
                                    table.newVisitors ? t("newPeople", { people }) : undefined
                                }
                                rows={breakdown.rows.map((row) => ({
                                    value: row.value,
                                    label: table.labelOf(row.value),
                                    count: row.visitors,
                                    previous: row.previous,
                                    ...(table.newVisitors ? { second: row.newVisitors } : {}),
                                    ...(() => {
                                        const goal = breakdown.goal
                                            ? {
                                                  conversions: formatNumber(
                                                      row.conversions ?? 0,
                                                      locale,
                                                  ),
                                                  rate: formatRate(
                                                      row.conversionRate ?? null,
                                                      locale,
                                                  ),
                                                  ...(currency
                                                      ? {
                                                            revenue: revenueCell(
                                                                row.revenue,
                                                                currency,
                                                                t,
                                                            ),
                                                        }
                                                      : {}),
                                              }
                                            : {};
                                        const visit = hasVisits
                                            ? visitExtras(row.visits, t)
                                            : { extras: {}, extraSort: {} };
                                        return {
                                            extras: { ...goal, ...visit.extras },
                                            extraSort: visit.extraSort,
                                        };
                                    })(),
                                    ...(table.filter
                                        ? {
                                              href: withScope(
                                                  path,
                                                  addFilter(scope, {
                                                      dimension: table.filter,
                                                      value: row.value,
                                                  }),
                                                  extra,
                                              ),
                                          }
                                        : {}),
                                    ...(placeOf
                                        ? placeOf(row.value) !== undefined
                                            ? { series: placeOf(row.value) }
                                            : {}
                                        : place.has(row.value)
                                          ? { series: place.get(row.value) }
                                          : {}),
                                    ...(table.tagOf?.(row.value)
                                        ? { tag: table.tagOf(row.value) }
                                        : {}),
                                }))}
                            />
                        )}
                        {breakdown.rest.rows > 0 ? (
                            <Text muted className="panel-note">
                                {t("andMore", {
                                    rows: formatNumber(breakdown.rest.rows, locale),
                                    count: formatNumber(breakdown.rest.visitors, locale),
                                    people,
                                })}
                            </Text>
                        ) : null}
                        {breakdown.goal && breakdown.goalFrom ? (
                            <Text muted className="panel-note">
                                {breakdown.goalFrom > breakdown.scope.to
                                    ? t("conversionsNotCounted")
                                    : t("conversionsFrom", {
                                          day: bucketText(breakdown.goalFrom, "day", t),
                                      })}
                            </Text>
                        ) : null}
                        {breakdown.visitsFrom ? (
                            <Text muted className="panel-note">
                                {t("visitsFrom", {
                                    day: bucketText(breakdown.visitsFrom, "day", t),
                                })}
                            </Text>
                        ) : null}
                        {notes}
                    </>
                </Panel>
                {after}
            </>
        );
    }

    return (
        <Shell context={context} current={{ project, section, scope }}>
            <ProjectHeader
                project={project}
                now={now}
                timeZone={context.me.account.timeZone}
                demo={context.demo}
                title={title}
                scope={scope}
                bounds={bounds}
                path={path}
                extra={extra}
            />
            {before}
            {/* One row of the controls that scope the report, the same on every
          page: its tabs, then the goal it converts on. */}
            {tabs || goals ? (
                <div className="filter-row">
                    {tabs}
                    {goals ? (
                        <GoalPicker
                            goals={goals}
                            goal={breakdown.goal ?? null}
                            scope={scope}
                            extra={extra ?? {}}
                            createHref={
                                canChangeGoals(context) ? projectHref(project.id, "goals") : null
                            }
                        />
                    ) : null}
                </div>
            ) : null}
            {body}
        </Shell>
    );
}

/**
 * "38 visitors in this range have no region recorded", said rather than left
 * out silently: otherwise a range reaching back before a dimension was
 * recorded would look like a smaller audience.
 */
export function UnrecordedNote({
    count,
    kind,
    what,
    why,
}: {
    count: number;
    kind: ProjectContext["project"]["kind"];
    what: string;
    why: string;
}) {
    const t = useT("dashboard");
    if (count === 0) return null;
    return (
        <Text muted className="panel-note">
            {t(kind === "web" ? "unrecordedVisitors" : "unrecordedUsers", { count, what, why })}
        </Text>
    );
}
