import { Panel, Text } from "deasil-components";
import { historyStart } from "../lib/dashboard.ts";
import { useLocale, useT, metaT, type MetaArgs } from "../i18n/react.tsx";
import { useEffect, useRef } from "react";
import { useLoaderData, useRevalidator } from "react-router";
import { BarList } from "../charts/bar-list.tsx";
import { ChartFrame } from "../charts/chart-frame.tsx";
import { LineChart } from "../charts/line-chart.tsx";
import { bucketText, clipToProject, type Bucket, type Point } from "../charts/states.ts";
import { StatTile } from "../charts/stat-tile.tsx";
import { durationText, rateText, type VisitSummary } from "../lib/visits.ts";
import { ActivityTable, type ActivityRow } from "../components/activity-table.tsx";
import type { Origins, Warning } from "../components/allowed-origins.tsx";
import { OriginNotice } from "../components/origin-notice.tsx";
import { SetupGuide } from "../components/install-snippet.tsx";
import type { SiteTracker } from "../lib/analytics.ts";
import { useTrackEvent } from "../lib/page-views.ts";
import { ProjectHeader } from "../components/page-header.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import {
    countryName,
    peopleWord,
    projectHref,
    type ProjectContext,
    type ProjectKind,
} from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import {
    addFilter,
    apiQuery,
    boundsFor,
    filterLabel,
    previousTitle,
    rangePhrase,
    rangeTitle,
    readScope,
    valueLabel,
    withScope,
    type Filter,
    type FilterDimension,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";
import type { PageCounts } from "./pages.tsx";
import { VERSIONS_GUIDE, versionLabel, type Versions } from "./versions.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionOverview"));
}

// What GET /api/projects/:id/overview answers with.
export type Overview = {
    // Imported history was left out under a filter.
    importedHidden?: boolean;
    scope: {
        from: string;
        to: string;
        previous: { from: string; to: string } | null;
        filters: Filter[];
    };
    activeUsers: { dau: number; wau: number; mau: number };
    series: { bucket: Bucket; lines: { value: string; points: Point[] }[] };
    topEvents: { name: string; count: number }[];
    // The events and countries beyond the lists sent, by count and sum, which
    // the page folds into "N others" with the rows it shows.
    topEventsRest?: { rows: number; value: number };
    // Under a filter, event figures cover only the days raw events are kept
    // for; this is the first of them when the range starts earlier.
    eventsFrom: string | null;
    installs: number;
    uninstalls: number;
    // dayOnlyVisitors: counted without storing anything, so once for each day
    // they visit.
    totals: { events: number; visitors: number; newVisitors: number; dayOnlyVisitors?: number };
    // The period of equal length just before the range, for each figure's
    // change; null for all time. Visitors only: see the API route for why.
    previousTotals: { visitors: number; newVisitors: number } | null;
    countries: { value: string; visitors: number }[];
    countriesRest?: { rows: number; value: number };
    devices: {
        browsers: DeviceRow[];
        systems: DeviceRow[];
        devices: DeviceRow[];
        // Visitors with a device on at least one day in the range, which is what
        // each share is of, and those with none: older history, or server sends.
        recorded: number;
        unrecorded: number;
    };
    // A website's visits, bounce rate and visit duration;
    // null for an extension or an app.
    visits: VisitSummary | null;
};

export type DeviceRow = { value: string; visitors: number };

// How often the page refreshes itself. Fast while a customer is watching for
// their first event, because that wait is the moment they are most likely to
// give up; slow otherwise, where it only keeps recent activity current.
const REFRESH_WAITING_MS = 10_000;
const REFRESH_LIVE_MS = 60_000;

// A link to the Overview narrowed by one more filter, for a row to carry.
type FilterHref = (dimension: FilterDimension, value: string) => string;

function Devices({
    devices,
    kind,
    filterHref,
    seeAll,
}: {
    devices: Overview["devices"];
    kind: ProjectKind;
    filterHref: FilterHref;
    seeAll: string;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const people = peopleWord(kind, td, true);
    const list = (
        title: string,
        dimension: "browser" | "os" | "device",
        word: string,
        rows: DeviceRow[],
    ) => (
        <BarList
            bare
            title={title}
            rows={rows.map((row) => ({
                label: valueLabel({ dimension, value: row.value }, td),
                value: row.visitors,
                href: filterHref(dimension, row.value),
            }))}
            total={devices.recorded}
            labelHeading={title}
            valueHeading={people}
            filterWord={word}
        />
    );

    return (
        <Panel heading={td("sectionDevices")}>
            {devices.recorded === 0 ? (
                <Text muted>{tr("noDeviceData")}</Text>
            ) : (
                <div className="device-tables">
                    {/* A native app runs in no browser: an App project whose users all
              use one has no browser list to show. */}
                    {kind === "app" && devices.browsers.length === 0
                        ? null
                        : list(tr("browser"), "browser", tr("wordBrowser"), devices.browsers)}
                    {list(tr("operatingSystem"), "os", tr("wordSystem"), devices.systems)}
                    {list(tr("device"), "device", tr("wordDeviceType"), devices.devices)}
                </div>
            )}
            {/* Said, rather than left out silently: a range that reaches back before
          devices were recorded would otherwise look like a smaller audience. */}
            {devices.unrecorded > 0 ? (
                <Text muted className="panel-note">
                    {td(kind === "web" ? "unrecordedVisitors" : "unrecordedUsers", {
                        count: devices.unrecorded,
                        what: tr("wordDevice"),
                        why: tr(kind === "app" ? "whyDeviceApp" : "whyDeviceWeb"),
                    })}
                </Text>
            ) : null}
            <p className="panel-note see-all">
                <a href={seeAll}>{tr("seeAllDevices")}</a>
            </p>
        </Panel>
    );
}

/**
 * The top versions with their share of the range's users, the newest marked:
 * which releases people run, at a glance.
 */
function VersionsPanel({
    versions,
    kind,
    filterHref,
    seeAll,
}: {
    versions: Versions;
    kind: ProjectKind;
    filterHref: FilterHref;
    seeAll: string;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    return (
        <Panel heading={td("sectionVersions")}>
            {versions.top.length === 0 ? (
                <Text muted>
                    {tr("noVersionsRecorded")} <a href={VERSIONS_GUIDE}>{tr("howToSendVersion")}</a>
                </Text>
            ) : (
                <BarList
                    bare
                    title={td("sectionVersions")}
                    rows={versions.top.map((row) => ({
                        label: versionLabel(row.value, versions.newest, tr),
                        value: row.users,
                        href: filterHref("version", row.value),
                    }))}
                    total={versions.recorded}
                    labelHeading={tr("version")}
                    valueHeading={peopleWord(kind, td, true)}
                    filterWord={tr("wordVersion")}
                />
            )}
            <p className="panel-note see-all">
                <a href={seeAll}>{tr("seeAllVersions")}</a>
            </p>
        </Panel>
    );
}

export function OverviewView({
    context,
    scope,
    bounds,
    overview,
    activity,
    writeKey,
    originWarning = null,
    topPages = null,
    versions = null,
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    overview: Overview;
    activity: ActivityRow[];
    writeKey: string | null;
    // Events from more than one place, or turned away.
    originWarning?: Warning;
    // A website's five most viewed pages and the range's page views in all.
    // Null for an extension, or when they could not be read.
    topPages?: TopPages | null;
    // The versions report, for a project with versions.
    // Null otherwise, or when it could not be read.
    versions?: Versions | null;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const locale = useLocale();
    const { project, now } = context;
    const people = peopleWord(project.kind, td, true);
    const waiting = project.lastEventAt === null;
    const path = projectHref(project.id);
    const previous = overview.previousTotals;
    // Visitors counted without storing anything, known for one day only.
    const dayOnly = (overview.totals.dayOnlyVisitors ?? 0) > 0;
    // StatTile says "on the previous 30 days"; the scope names that period.
    const period = previousTitle(scope, td) ?? "";
    const note = rangeTitle(scope, td);
    const since = overview.eventsFrom ? bucketText(overview.eventsFrom, "day", td) : null;
    // Under a filter, a range that ends before the raw-event window has no
    // event figures at all: a dash and a sentence, not a zero.
    const noEvents = overview.eventsFrom !== null && overview.eventsFrom > overview.scope.to;
    const filterHref: FilterHref = (dimension, value) =>
        withScope(path, addFilter(scope, { dimension, value }));
    const report = (
        section: "locations" | "devices" | "versions" | "events" | "pages" | "screens",
    ) => withScope(projectHref(project.id, section), scope);
    const line = overview.series.lines[0]?.points ?? [];
    const noMatch = scope.filters.length > 0 && overview.totals.visitors === 0;

    return (
        <Shell context={context} current={{ project, section: "overview", scope }}>
            <ProjectHeader
                project={project}
                now={now}
                timeZone={context.me.account.timeZone}
                demo={context.demo}
                title={td("sectionOverview")}
                {...(waiting ? {} : { scope, bounds, path })}
            />
            <OriginNotice warning={originWarning} projectId={project.id} />

            {waiting && writeKey ? (
                <Panel heading={tr("getFirstEvent")} className="callout">
                    <div>
                        <SetupGuide project={project} writeKey={writeKey} now={now} />
                    </div>
                </Panel>
            ) : null}

            {waiting ? (
                <LineChart
                    title={tr("perDay", { people })}
                    unit={peopleWord(project.kind, td)}
                    points={[]}
                    status={{ kind: "first-run", installHref: projectHref(project.id, "setup") }}
                />
            ) : noMatch ? (
                <ChartFrame
                    title={td("sectionOverview")}
                    status={{
                        kind: "no-match",
                        people: peopleWord(project.kind, td),
                        filters: scope.filters.map((filter) =>
                            filterLabel(filter, td, project.kind),
                        ),
                        range: rangePhrase(scope, td),
                        clearHref: withScope(path, { ...scope, filters: [] }),
                    }}
                />
            ) : (
                <>
                    {noEvents ? (
                        <Text muted className="panel-note">
                            {tr("noEventFigures")}
                        </Text>
                    ) : since ? (
                        <Text muted className="panel-note">
                            {tr("eventFiguresFrom", { day: since })}
                        </Text>
                    ) : null}
                    {overview.visits?.from ? (
                        <Text muted className="panel-note">
                            {td("visitsFrom", { day: bucketText(overview.visits.from, "day", td) })}
                        </Text>
                    ) : null}
                    {dayOnly ? (
                        <Text muted className="panel-note">
                            {tr("dayOnlyOnceADay")}
                        </Text>
                    ) : null}

                    {/* A description list rather than a grid of divs: each number has a
              label, and this is the markup that says which label belongs to
              which figure. */}
                    <dl className="stat-tiles">
                        <StatTile
                            label={people}
                            value={overview.totals.visitors}
                            previous={previous?.visitors}
                            period={period}
                            note={note}
                        />
                        <StatTile
                            label={tr("events")}
                            value={noEvents ? null : overview.totals.events}
                            period={period}
                            note={
                                noEvents
                                    ? tr("notKept")
                                    : since
                                      ? tr("since", { day: since })
                                      : note
                            }
                        />
                        <StatTile
                            label={
                                project.kind === "web"
                                    ? tr("newVisitors")
                                    : project.kind === "app"
                                      ? tr("installsFirstOpens")
                                      : tr("installs")
                            }
                            value={overview.totals.newVisitors}
                            // A visitor known for one day is never new: compared
                            // with a period before Storage was off, the tile
                            // would only show a fall.
                            previous={dayOnly ? undefined : previous?.newVisitors}
                            period={period}
                            note={dayOnly ? tr("newNeedsStoredId") : note}
                        />
                        {/* A range ending today has a last day still under way: said so, or
                a figure from just after midnight reads as a quiet day. */}
                        {overview.scope.to === now.slice(0, 10) ? (
                            <StatTile
                                label={tr("activeToday")}
                                value={overview.activeUsers.dau}
                                period={period}
                                note={tr("soFarUtc", {
                                    day: bucketText(overview.scope.to, "day", td),
                                })}
                            />
                        ) : (
                            <StatTile
                                label={tr("activeLastDay")}
                                value={overview.activeUsers.dau}
                                period={period}
                                note={tr("dayUtc", {
                                    day: bucketText(overview.scope.to, "day", td),
                                })}
                            />
                        )}
                        {project.kind !== "web" ? (
                            <StatTile
                                label={tr("uninstalls")}
                                value={overview.uninstalls}
                                period={period}
                                note={td("allTime")}
                            />
                        ) : null}
                        {overview.visits ? (
                            <>
                                <StatTile
                                    label={td("visits")}
                                    value={overview.visits.current?.visits ?? null}
                                    previous={overview.visits.previous?.visits}
                                    period={period}
                                />
                                <StatTile
                                    label={td("bounceRate")}
                                    value={overview.visits.current?.bounceRate ?? null}
                                    previous={overview.visits.previous?.bounceRate}
                                    format={(value) => rateText(value, locale)}
                                    compare="points"
                                    fallIsGood
                                    missing={
                                        overview.visits.current
                                            ? td("fewerThanFiveVisits")
                                            : undefined
                                    }
                                    period={period}
                                />
                                <StatTile
                                    label={td("visitDuration")}
                                    value={overview.visits.current?.averageSeconds ?? null}
                                    previous={overview.visits.previous?.averageSeconds}
                                    format={(value) => durationText(value, td)}
                                    missing={
                                        overview.visits.current
                                            ? td("fewerThanFiveVisits")
                                            : undefined
                                    }
                                    period={period}
                                    note={tr("average")}
                                />
                            </>
                        ) : null}
                    </dl>

                    <div className="split">
                        <LineChart
                            importedHidden={overview.importedHidden}
                            title={tr(
                                overview.series.bucket === "month"
                                    ? "perMonth"
                                    : overview.series.bucket === "week"
                                      ? "perWeek"
                                      : "perDay",
                                { people },
                            )}
                            unit={peopleWord(project.kind, td)}
                            bucket={overview.series.bucket}
                            points={clipToProject(
                                line,
                                overview.series.bucket,
                                historyStart(project),
                            )}
                        />
                        {noEvents ? (
                            <ChartFrame title={tr("topEvents")}>
                                <Text muted>{tr("eventsKeptRecent")}</Text>
                            </ChartFrame>
                        ) : (
                            <BarList
                                title={tr("topEvents")}
                                rows={overview.topEvents.map((row) => ({
                                    label: row.name,
                                    value: row.count,
                                }))}
                                rest={overview.topEventsRest}
                                total={overview.totals.events}
                                labelHeading={tr("event")}
                                valueHeading={tr("events")}
                                seeAll={{ href: report("events"), label: tr("seeAllEvents") }}
                            />
                        )}
                    </div>

                    <div className="split split-wide">
                        <Panel
                            heading={tr("recentActivity")}
                            actions={<span className="live-label">{tr("live")}</span>}
                        >
                            {/* The live feed is every visitor's, filtered or not: said, so it
                  does not look as if it ignores the chips above. */}
                            {scope.filters.length > 0 ? (
                                <Text muted className="panel-note">
                                    {tr("filtersDoNotApply")}
                                </Text>
                            ) : null}
                            {activity.length === 0 ? (
                                <Text muted>{tr("noEventsYet")}</Text>
                            ) : (
                                <ActivityTable
                                    events={activity}
                                    now={now}
                                    timeZone={context.me.account.timeZone}
                                    caption={tr("latestCaption")}
                                />
                            )}
                            <p className="panel-note see-all">
                                <a href={report("events")}>{tr("seeEveryEvent")}</a>
                            </p>
                        </Panel>

                        <BarList
                            title={tr("topCountries")}
                            rows={overview.countries.map((row) => ({
                                label: countryName(row.value, locale),
                                value: row.visitors,
                                href: filterHref("country", row.value),
                            }))}
                            rest={overview.countriesRest}
                            total={overview.totals.visitors}
                            labelHeading={tr("country")}
                            valueHeading={people}
                            filterWord={tr("wordCountry")}
                            seeAll={{ href: report("locations"), label: tr("seeAllCountries") }}
                        />
                    </div>

                    {topPages ? (
                        // A website's top pages, or an app's top screens.
                        project.kind === "app" ? (
                            <BarList
                                title={tr("topScreens")}
                                rows={topPages.rows.map((row) => ({
                                    label: row.path,
                                    value: row.views,
                                }))}
                                total={topPages.total}
                                labelHeading={tr("screen")}
                                valueHeading={tr("screenViews")}
                                seeAll={{ href: report("screens"), label: tr("seeAllScreens") }}
                            />
                        ) : (
                            <BarList
                                title={tr("topPages")}
                                rows={topPages.rows.map((row) => ({
                                    label: row.path,
                                    value: row.views,
                                }))}
                                total={topPages.total}
                                labelHeading={tr("page")}
                                valueHeading={tr("pageViews")}
                                seeAll={{ href: report("pages"), label: tr("seeAllPages") }}
                            />
                        )
                    ) : null}

                    <Devices
                        devices={overview.devices}
                        kind={project.kind}
                        filterHref={filterHref}
                        seeAll={report("devices")}
                    />

                    {versions ? (
                        <VersionsPanel
                            versions={versions}
                            kind={project.kind}
                            filterHref={filterHref}
                            seeAll={report("versions")}
                        />
                    ) : null}

                    <p className="muted footnote">{tr("liveFootnote")}</p>
                </>
            )}
        </Shell>
    );
}

type TopPages = { rows: { path: string; views: number }[]; total: number };

function topPagesOf(pages: Pick<PageCounts, "rows" | "rest">): TopPages {
    return {
        rows: pages.rows.slice(0, 5).map(({ path, views }) => ({ path, views })),
        total: pages.rows.reduce((sum, row) => sum + row.views, 0) + pages.rest.views,
    };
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
    const scope = readScope(new URL(request.url), bounds);
    const id = context.project.id;

    const [
        overviewResponse,
        activityResponse,
        keysResponse,
        originsResponse,
        pagesResponse,
        versionsResponse,
    ] = await Promise.all([
        apiFetch(`${context.apiBase}/overview?${apiQuery(scope)}`, {}, request),
        apiFetch(`${context.apiBase}/activity?limit=10`, {}, request),
        // The write key is only wanted while the setup guide is on screen. Neither
        // it nor the allowed domains exist in the demo, which has no members.
        context.project.lastEventAt === null && !context.demo
            ? apiFetch("/api/projects", {}, request)
            : null,
        context.demo ? null : apiFetch(`/api/projects/${id}/origins`, {}, request),
        context.project.kind === "web" || context.project.kind === "app"
            ? apiFetch(
                  `${context.apiBase}/${context.project.kind === "app" ? "screens" : "pages"}?${apiQuery(scope)}`,
                  {},
                  request,
              )
            : null,
        context.project.hasVersions
            ? apiFetch(`${context.apiBase}/versions?${apiQuery(scope)}`, {}, request)
            : null,
    ]);
    ensureOk("Overview", overviewResponse, activityResponse);

    const keys = keysResponse?.ok
        ? ((await keysResponse.json()) as { id: string; writeKey: string }[])
        : [];

    return {
        context,
        scope,
        bounds,
        overview: (await overviewResponse.json()) as Overview,
        activity: ((await activityResponse.json()) as { events: ActivityRow[] }).events,
        writeKey: keys.find((row) => row.id === id)?.writeKey ?? null,
        // A notice, never a reason for the overview to fail.
        originWarning: originsResponse?.ok
            ? ((await originsResponse.json()) as Origins).warning
            : null,
        // A panel, never a reason for the overview to fail.
        topPages: pagesResponse?.ok
            ? topPagesOf((await pagesResponse.json()) as Pick<PageCounts, "rows" | "rest">)
            : null,
        // The same: a panel, never a reason for the overview to fail.
        versions: versionsResponse?.ok ? ((await versionsResponse.json()) as Versions) : null,
    };
}

// Sent only when the page sees the change, so a project that already had
// events when the page opened is not counted again.
export function useFirstEvent(
    waiting: boolean,
    kind: "web" | "extension" | "app",
    track: SiteTracker,
): void {
    const wasWaiting = useRef(waiting);
    useEffect(() => {
        if (wasWaiting.current && !waiting) track("first_event_received", { kind });
        wasWaiting.current = waiting;
    }, [waiting, kind, track]);
}

export default function OverviewRoute() {
    const data = useLoaderData<typeof loader>();
    const revalidator = useRevalidator();
    const waiting = data.context.project.lastEventAt === null;
    // The demo never waits, but it is never anyone's first event either.
    useFirstEvent(waiting && !data.context.demo, data.context.project.kind, useTrackEvent());

    useEffect(() => {
        const timer = setInterval(
            () => {
                // A background tab is not being watched; refreshing it only spends
                // the API's time.
                if (document.visibilityState === "visible" && revalidator.state === "idle") {
                    void revalidator.revalidate();
                }
            },
            waiting ? REFRESH_WAITING_MS : REFRESH_LIVE_MS,
        );
        return () => clearInterval(timer);
    }, [waiting, revalidator]);

    return <OverviewView {...data} />;
}
