import { Panel, Text } from "deasil-components";
import { historyStart } from "../lib/dashboard.ts";
import { useLocale, useT, metaT, type MetaArgs } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { ChartFrame } from "../charts/chart-frame.tsx";
import { MultiLineChart, SERIES_COLOURS } from "../charts/multi-line-chart.tsx";
import { ReportTable } from "../charts/report-table.tsx";
import { bucketText, clipToProject, type Bucket, type Point } from "../charts/states.ts";
import { ActivityTable, type ActivityRow } from "../components/activity-table.tsx";
import { ProjectHeader } from "../components/page-header.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { formatNumber, peopleWord, projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import {
    apiQuery,
    boundsFor,
    filterLabel,
    previousTitle,
    rangePhrase,
    readScope,
    withScope,
    type Filter,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionEvents"));
}

// What GET /api/projects/:id/events answers with.
export type EventCounts = {
    // Imported history was left out under a filter.
    importedHidden?: boolean;
    scope: {
        from: string;
        to: string;
        previous: { from: string; to: string } | null;
        filters: Filter[];
    };
    rows: { name: string; count: number; previous: number | null }[];
    rest: { rows: number; count: number };
    total: number;
    series: { bucket: Bucket; lines: { value: string; points: Point[] }[] };
    // Under a filter, the first day raw events cover, when later than the range's.
    eventsFrom: string | null;
};

/**
 * Every event name in the scope: the five busiest over time, then
 * a table of all of them with their share and change, then the latest raw
 * events. Event names do not filter: a filter is a visitor dimension.
 */
export function EventsView({
    context,
    scope,
    bounds,
    events,
    activity,
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    events: EventCounts;
    // The latest 50, shown 15 a page.
    activity: ActivityRow[];
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const locale = useLocale();
    const { project, now } = context;
    const path = projectHref(project.id, "events");
    const lines = events.series.lines.slice(0, SERIES_COLOURS);
    const place = new Map(lines.map((line, index) => [line.value, index + 1]));

    // Under a filter, a range that ends before the raw-event window has no
    // event counts at all.
    const noEvents = events.eventsFrom !== null && events.eventsFrom > events.scope.to;

    let body: React.ReactNode;
    if (events.rows.length === 0 && project.lastEventAt === null) {
        body = (
            <Panel heading={tr("everyEvent")}>
                <Text muted>
                    {tr.rich(
                        "noEventsSetup",
                        {},
                        {
                            setup: (chunks) => (
                                <a href={projectHref(project.id, "setup")}>{chunks}</a>
                            ),
                        },
                    )}
                </Text>
            </Panel>
        );
    } else if (noEvents) {
        body = (
            <Panel heading={tr("everyEvent")}>
                <Text muted>{tr("noneCounted")}</Text>
            </Panel>
        );
    } else if (events.rows.length === 0 && scope.filters.length > 0 && !events.eventsFrom) {
        body = (
            <ChartFrame
                title={tr("everyEvent")}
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
                    importedHidden={events.importedHidden}
                    title={tr("busiestEvents")}
                    unit={tr("wordEvents")}
                    series={{
                        bucket: events.series.bucket,
                        lines: lines.map((line) => ({
                            ...line,
                            label: line.value,
                            points: clipToProject(
                                line.points,
                                events.series.bucket,
                                historyStart(project),
                            ),
                        })),
                    }}
                />
                <Panel heading={tr("everyEvent")}>
                    <div>
                        {events.rows.length === 0 ? (
                            <Text muted>
                                {scope.filters.length > 0
                                    ? td("nothingYet")
                                    : tr("nothingYetHourly")}
                            </Text>
                        ) : (
                            <ReportTable
                                caption={tr("everyEvent")}
                                nameHeading={tr("event")}
                                valueHeading={tr("events")}
                                denominator={events.total}
                                previousTitle={
                                    events.scope.previous ? previousTitle(scope, td) : null
                                }
                                identifiers
                                downloadHref={withScope(`${path}.csv`, scope)}
                                rows={events.rows.map((row) => ({
                                    value: row.name,
                                    label: row.name,
                                    count: row.count,
                                    previous: row.previous,
                                    ...(place.has(row.name) ? { series: place.get(row.name) } : {}),
                                }))}
                            />
                        )}
                        {events.rest.rows > 0 ? (
                            <Text muted className="panel-note">
                                {tr("moreNames", {
                                    count: events.rest.rows,
                                    events: formatNumber(events.rest.count, locale),
                                })}
                            </Text>
                        ) : null}
                    </div>
                </Panel>
            </>
        );
    }

    return (
        <Shell context={context} current={{ project, section: "events", scope }}>
            <ProjectHeader
                project={project}
                now={now}
                timeZone={context.me.account.timeZone}
                demo={context.demo}
                title={td("sectionEvents")}
                scope={scope}
                bounds={bounds}
                path={path}
            />

            {events.eventsFrom && !noEvents ? (
                <Text muted className="panel-note">
                    {tr("eventsCountedFrom", { day: bucketText(events.eventsFrom, "day", td) })}
                </Text>
            ) : null}

            {body}

            <Panel
                heading={tr("latestEvents")}
                actions={<span className="live-label">{tr("live")}</span>}
            >
                {scope.filters.length > 0 ? (
                    <Text muted className="panel-note">
                        {tr("filtersDoNotApply")}
                    </Text>
                ) : null}
                {activity.length === 0 ? (
                    <Text muted>{tr("nothingReceived")}</Text>
                ) : (
                    <ActivityTable
                        events={activity}
                        now={now}
                        timeZone={context.me.account.timeZone}
                        caption={tr("latestCaptionCount", { count: activity.length })}
                        paged
                    />
                )}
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
    const bounds = boundsFor(context.project, context.now);
    const url = new URL(request.url);
    const scope = readScope(url, bounds);

    const [eventsResponse, activityResponse] = await Promise.all([
        apiFetch(`${context.apiBase}/events?${apiQuery(scope)}`, {}, request),
        apiFetch(`${context.apiBase}/activity?limit=50`, {}, request),
    ]);
    ensureOk("Events", eventsResponse, activityResponse);

    return {
        context,
        scope,
        bounds,
        events: (await eventsResponse.json()) as EventCounts,
        activity: ((await activityResponse.json()) as { events: ActivityRow[] }).events,
    };
}

export default function EventsRoute() {
    return <EventsView {...useLoaderData<typeof loader>()} />;
}
