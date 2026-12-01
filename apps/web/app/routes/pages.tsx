import { Panel, TabLinks, Text } from "deasil-components";
import { historyStart } from "../lib/dashboard.ts";
import { useLocale, useT, metaT, type MetaArgs } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { ChartFrame } from "../charts/chart-frame.tsx";
import { MultiLineChart, SERIES_COLOURS } from "../charts/multi-line-chart.tsx";
import { ReportTable } from "../charts/report-table.tsx";
import { bucketText, clipToProject } from "../charts/states.ts";
import { ProjectHeader } from "../components/page-header.tsx";
import { ReportView, UnrecordedNote, type Breakdown } from "../components/report.tsx";
import { Shell } from "../components/shell.tsx";
import { formatNumber, peopleWord, projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { goalParams, type Goal, type GoalChart } from "../lib/goals.ts";
import {
    filterLabel,
    previousTitle,
    rangePhrase,
    withScope,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";
import { viewsLoader } from "../lib/views.server.ts";
import {
    capital,
    viewParams,
    wordsOf,
    type PageCounts,
    type PageView,
    type ViewSubject,
} from "../lib/views.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionPages"));
}

export type { PageCounts, PageView, ViewSubject } from "../lib/views.ts";

function Tabs({
    context,
    scope,
    view,
    subject,
}: {
    context: ProjectContext;
    scope: Scope;
    view: PageView;
    subject: ViewSubject;
}) {
    const td = useT("dashboard");
    const words = wordsOf(subject, td);
    const path = projectHref(context.project.id, words.section);
    const views: { view: PageView; label: string }[] = [
        { view: "top", label: words.top },
        { view: "entry", label: words.entry },
    ];
    return (
        <TabLinks
            label={words.tabs}
            items={views.map((each) => ({
                href: withScope(path, scope, viewParams(each.view, subject)),
                label: each.label,
                current: each.view === view,
            }))}
        />
    );
}

/**
 * The pages people view, in two reports: top pages, by
 * views, and entry pages, by the visitors who arrived on each. Top pages do
 * not filter: "visitors who saw this page" would need each visitor's page
 * history, which is not kept.
 */
export function PagesView(
    props: { context: ProjectContext; scope: Scope; bounds: ScopeBounds; subject?: ViewSubject } & (
        | { view: "top"; pages: PageCounts }
        | {
              view: "entry";
              breakdown: Breakdown;
              goals?: Goal[];
              goal?: string | null;
              goalChart?: GoalChart;
          }
    ),
) {
    const td = useT("dashboard");
    const { context, scope, bounds } = props;
    const subject = props.subject ?? "pages";
    const words = wordsOf(subject, td);
    if (props.view === "entry") {
        return (
            <ReportView
                context={context}
                scope={scope}
                bounds={bounds}
                section={words.section}
                title={words.title}
                extra={{
                    ...viewParams("entry", subject),
                    ...goalParams(props.goal ?? null, props.goalChart),
                }}
                breakdown={props.breakdown}
                goals={props.goals ?? []}
                goalChart={props.goalChart}
                table={{
                    heading: words.entry,
                    nameHeading: words.entryOne,
                    labelOf: (value) => value,
                    filter: "entry",
                    filterWord: words.entryWord,
                    newVisitors: true,
                }}
                tabs={<Tabs context={context} scope={scope} view="entry" subject={subject} />}
                notes={
                    <>
                        <UnrecordedNote
                            count={props.breakdown.unrecorded}
                            kind={context.project.kind}
                            what={words.entryWord}
                            why={words.unrecorded}
                        />
                        {props.breakdown.rows.some((row) => row.visits !== undefined) ? (
                            <Text muted className="panel-note">
                                {td("entryVisitsNote")}
                            </Text>
                        ) : null}
                    </>
                }
            />
        );
    }
    return (
        <TopPages
            context={context}
            scope={scope}
            bounds={bounds}
            pages={props.pages}
            subject={subject}
        />
    );
}

function TopPages({
    context,
    scope,
    bounds,
    pages,
    subject,
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    pages: PageCounts;
    subject: ViewSubject;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const locale = useLocale();
    const { project, now } = context;
    const words = wordsOf(subject, td);
    const People = peopleWord(project.kind, td, true);
    const path = projectHref(project.id, words.section);
    const lines = pages.series.lines.slice(0, SERIES_COLOURS);
    const place = new Map(lines.map((line, index) => [line.value, index + 1]));
    const total = pages.rows.reduce((sum, row) => sum + row.views, 0) + pages.rest.views;
    // Under a filter, a range that ends before the raw-event window has no
    // page views to count.
    const noViews = pages.viewsFrom !== null && pages.viewsFrom > pages.scope.to;

    let body: React.ReactNode;
    if (project.lastEventAt === null) {
        body = (
            <ChartFrame
                title={words.top}
                status={{ kind: "first-run", installHref: projectHref(project.id, "setup") }}
            />
        );
    } else if (noViews) {
        body = (
            <Panel heading={words.top}>
                <Text muted>{tr(subject === "screens" ? "screensNotKept" : "pagesNotKept")}</Text>
            </Panel>
        );
    } else if (pages.rows.length === 0 && scope.filters.length > 0) {
        body = (
            <ChartFrame
                title={words.top}
                status={{
                    kind: "no-match",
                    people: peopleWord(project.kind, td),
                    filters: scope.filters.map((filter) => filterLabel(filter, td, project.kind)),
                    range: rangePhrase(scope, td),
                    clearHref: withScope(path, { ...scope, filters: [] }),
                }}
            />
        );
    } else {
        body = (
            <>
                <MultiLineChart
                    importedHidden={pages.importedHidden}
                    title={words.chart}
                    unit={words.views}
                    series={{
                        bucket: pages.series.bucket,
                        lines: lines.map((line) => ({
                            ...line,
                            label: line.value,
                            points: clipToProject(
                                line.points,
                                pages.series.bucket,
                                historyStart(project),
                            ),
                        })),
                    }}
                />
                <Panel heading={words.top}>
                    <div>
                        {pages.rows.length === 0 ? (
                            <Text muted>
                                {tr(
                                    subject === "screens" ? "screensNothingYet" : "pagesNothingYet",
                                )}
                            </Text>
                        ) : (
                            <ReportTable
                                caption={words.top}
                                nameHeading={words.name}
                                valueHeading={capital(words.views)}
                                secondHeading={People}
                                denominator={total}
                                downloadHref={withScope(`${path}.csv`, scope)}
                                previousTitle={
                                    pages.scope.previous ? previousTitle(scope, td) : null
                                }
                                identifiers
                                rows={pages.rows.map((row) => ({
                                    value: row.path,
                                    label: row.path,
                                    count: row.views,
                                    previous: row.previousViews,
                                    second: row.visitors,
                                    ...(place.has(row.path) ? { series: place.get(row.path) } : {}),
                                }))}
                            />
                        )}
                        {pages.rest.rows > 0 ? (
                            <Text muted className="panel-note">
                                {tr(subject === "screens" ? "screensMore" : "pagesMore", {
                                    count: pages.rest.rows,
                                    views: formatNumber(pages.rest.views, locale),
                                })}
                            </Text>
                        ) : null}
                        {pages.visitorsFrom ? (
                            <Text muted className="panel-note">
                                {tr(
                                    subject === "screens" ? "screensPeopleFrom" : "pagesPeopleFrom",
                                    {
                                        people: People,
                                        day: bucketText(pages.visitorsFrom, "day", td),
                                    },
                                )}
                            </Text>
                        ) : null}
                    </div>
                </Panel>
            </>
        );
    }

    return (
        <Shell context={context} current={{ project, section: words.section, scope }}>
            <ProjectHeader
                project={project}
                now={now}
                timeZone={context.me.account.timeZone}
                demo={context.demo}
                title={words.title}
                scope={scope}
                bounds={bounds}
                path={path}
            />
            <div className="filter-row">
                <Tabs context={context} scope={scope} view="top" subject={subject} />
            </div>
            {pages.viewsFrom && !noViews ? (
                <Text muted className="panel-note">
                    {tr(subject === "screens" ? "screensCountedFrom" : "pagesCountedFrom", {
                        day: bucketText(pages.viewsFrom, "day", td),
                    })}
                </Text>
            ) : null}
            {body}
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
    return viewsLoader("pages", request, params.projectId);
}

export default function PagesRoute() {
    return <PagesView {...useLoaderData<typeof loader>()} />;
}
