import type { FastifyInstance } from "fastify";
import { authorizeCurrent, authorizeProject, visibleProjects } from "../accounts/access.ts";
import { requireSession } from "../accounts/routes.ts";
import { prisma } from "../db.ts";
import {
    requestLocale,
    translateError,
    type Locale,
    type Params,
    type Refused,
} from "../i18n/locale.ts";
import type { ErrorKey } from "../i18n/messages.ts";
import {
    countDayOnlyVisitors,
    distinctUsersBetween,
    getActiveUsers,
    getRetentionCohorts,
    getSourcesReport,
    SOURCES_DIMENSIONS,
    type SourcesDimension,
} from "./queries.ts";
import { getDevices, getProjectSummaries, getRecentActivity, getVisitorTotals } from "./live.ts";
import { getBreakdown, getBreakdownRows, getVisitorSeries } from "./breakdown.ts";
import { getEventCounts } from "./event-counts.ts";
import { importDimensionOf, importEcho, importedPart } from "../imports/read.ts";
import { getPageCounts } from "./page-counts.ts";
import { countFunnel } from "../funnels/count.ts";
import {
    DEPTH_DEFAULT,
    DEPTH_MAX,
    DEPTH_MIN,
    ROWS_DEFAULT,
    ROWS_MAX,
    ROWS_MIN,
} from "../journeys/build.ts";
import { countJourney, type JourneyOptions } from "../journeys/count.ts";
import { funnelView } from "../funnels/routes.ts";
import { goalColumns, goalSeries } from "../goals/conversions.ts";
import { findGoal, getGoalsReport } from "../goals/report.ts";
import { goalView } from "../goals/routes.ts";
import { getVersions, newestOf } from "../versions/report.ts";
import { isVisitDimension, visitColumns, visitSummary } from "../visits/figures.ts";
import {
    echoScope,
    FILTER_DIMENSIONS,
    parseFilters,
    parseScope,
    type Filter,
    type FilterDimension,
    type Scope,
    type ScopeQuery,
} from "./scope.ts";

// How many of the Sources report's rows the chart draws as their own line.
const SOURCES_SERIES_LINES = 5;
// How long the Overview's lists are; the page folds the rest into "N others".
const TOP_EVENTS = 20;
const TOP_COUNTRIES = 10;
const MAX_ACTIVITY = 100;

export type ReportProject = {
    id: string;
    kind: string;
    createdAt: Date;
    visitsFrom: Date | null;
    historyFrom?: Date | null;
};
export type ReportResult = { status: number; body: unknown } | ({ status: number } & Refused);
type Query = Record<string, unknown>;

// A whole number within limits, or its default when not given.
function within(value: unknown, fallback: number, min: number, max: number): number | null {
    if (value === undefined || value === "") return fallback;
    const number = Number(value);
    return Number.isInteger(number) && number >= min && number <= max ? number : null;
}
// At most this many steps hidden, each a step's length.
const MAX_HIDDEN = 20;
const MAX_HIDDEN_LENGTH = 200;

// Visitors counted without storing anything in the scope's days, under its
// filters: known for one day only, so a report that follows visitors across
// days notes them.
function dayOnlyIn(projectId: string, scope: Scope): Promise<number> {
    return countDayOnlyVisitors(projectId, scope.from, scope.to, scope.filters);
}

// Retention's weeks end today: the visitors in them, and those among them
// known for one day only, whom the cohorts cannot follow.
async function retentionVisitors(
    projectId: string,
    weeks: number,
    filters: Filter[],
): Promise<{ visitors: number; dayOnlyVisitors: number }> {
    const now = new Date();
    const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const from = new Date(to.getTime() - (weeks * 7 - 1) * 86_400_000);
    const [visitors, dayOnlyVisitors] = await Promise.all([
        distinctUsersBetween(projectId, filters, from, to),
        countDayOnlyVisitors(projectId, from, to, filters),
    ]);
    return { visitors, dayOnlyVisitors };
}

const ok = (body: unknown): ReportResult => ({ status: 200, body });
const bad = (error: ErrorKey, params?: Params): ReportResult => ({ status: 400, error, params });

/** What a report's route sends: its body, or its refusal in the reader's language. */
export function reportBody(locale: Locale, result: ReportResult): unknown {
    return "error" in result ? { error: translateError(locale, result) } : result.body;
}

// Each report a project page reads, without the question of who may read it.
// The member routes below wrap them in membership; the public demo wraps them
// in "demo projects only". One copy of each, so the demo
// can never show something a member would not see.
export const PROJECT_REPORTS: {
    path: string;
    build: (project: ReportProject, query: Query) => Promise<ReportResult>;
}[] = [
    {
        path: "activity",
        async build(project, query) {
            const limit = query.limit === undefined ? 25 : Number(query.limit);
            if (!Number.isInteger(limit) || limit < 1 || limit > MAX_ACTIVITY)
                return bad("limitRange", { max: MAX_ACTIVITY });
            return ok({ events: await getRecentActivity(project.id, limit) });
        },
    },
    {
        path: "overview",
        async build(project, query) {
            const now = new Date();
            const parsed = parseScope(query as ScopeQuery, project, now);
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            const { scope } = parsed;

            const [
                activeUsers,
                series,
                events,
                installs,
                uninstalls,
                totals,
                previous,
                countries,
                devices,
                visits,
                imported,
            ] = await Promise.all([
                // Measured back from the range's last day, so a range in the past
                // shows who was active then.
                getActiveUsers(project.id, scope.to, scope.filters),
                getVisitorSeries(project.id, scope),
                getEventCounts(project.id, scope, now, TOP_EVENTS),
                // "Installs" is UserDay rows flagged firstSeen. It is
                // derived here rather than in the query module because it is a
                // dashboard concept rather than an analytics primitive.
                prisma.userDay.count({ where: { projectId: project.id, firstSeen: true } }),
                prisma.event.count({ where: { projectId: project.id, name: "uninstall" } }),
                getVisitorTotals(project.id, scope.filters, scope),
                // The period of equal length just before this one, for each
                // figure's change. Only visitors and new visitors: they come from
                // UserDay, which is never pruned.
                scope.previous ? getVisitorTotals(project.id, scope.filters, scope.previous) : null,
                getBreakdownRows(project.id, scope, "country", TOP_COUNTRIES),
                getDevices(project.id, scope.filters, scope),
                // A website's visits, bounce rate and visit duration.
                project.kind === "web" ? visitSummary(project, scope, now) : null,
                // Which days are imported history, or that a filter left them out.
                importedPart(project.id, scope),
            ]);

            return ok({
                scope: echoScope(scope),
                ...importEcho(imported),
                activeUsers,
                series,
                topEvents: events.rows.map(({ name, count }) => ({ name, count })),
                topEventsRest: { rows: events.rest.rows, value: events.rest.count },
                // Under a filter, event figures cover only the raw-event window.
                eventsFrom: events.eventsFrom,
                installs,
                uninstalls,
                totals: { events: events.total, ...totals },
                previousTotals: previous,
                countries: countries.rows.map(({ value, visitors }) => ({ value, visitors })),
                countriesRest: { rows: countries.rest.rows, value: countries.rest.visitors },
                devices,
                visits,
            });
        },
    },
    {
        // Versions: each bucket's users split by version, and
        // the newest version. The table beside it is the breakdown by version.
        path: "versions",
        async build(project, query) {
            const now = new Date();
            const parsed = parseScope(query as ScopeQuery, project, now);
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            const goal = await findGoal(project.id, query.goal);
            if (goal === null) return { status: 404, error: "noSuchGoal" };
            return ok({
                scope: echoScope(parsed.scope),
                ...(await getVersions(project.id, parsed.scope, goal ? { goal, now } : {})),
            });
        },
    },
    {
        // Every report page's numbers: one dimension's rows, their previous
        // period and the first five over time, for the scope.
        path: "breakdown",
        async build(project, query) {
            const dimension = query.dimension;
            if (
                typeof dimension !== "string" ||
                !(FILTER_DIMENSIONS as readonly string[]).includes(dimension)
            ) {
                return bad("dimensionOneOf", { dimensions: FILTER_DIMENSIONS.join(", ") });
            }
            const parsed = parseScope(query as ScopeQuery, project, new Date());
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            const { scope } = parsed;
            if (
                dimension === "region" &&
                !scope.filters.some((filter) => filter.dimension === "country")
            ) {
                return bad("dimensionRegion");
            }
            const breakdown = await getBreakdown(project.id, scope, dimension as FilterDimension);
            // By version, the newest is named, as the Versions report names it, so
            // the table and an AI client mark the same one.
            const newest =
                dimension === "version"
                    ? {
                          newest: (
                              await newestOf(
                                  project.id,
                                  new Map(breakdown.rows.map((row) => [row.value, row.visitors])),
                              )
                          ).newest,
                      }
                    : {};
            // Visits beside each row, for a website's traffic
            // dimensions only: a visit has one channel, source, campaign, referring
            // site and landing page, and no single country or browser it counts under.
            const visits =
                project.kind === "web" && isVisitDimension(dimension)
                    ? await visitColumns(
                          project,
                          scope,
                          new Date(),
                          dimension,
                          breakdown.rows.map((row) => row.value),
                      )
                    : null;
            const withVisits = <Row extends { value: string }>(row: Row) =>
                visits ? { ...row, visits: visits.byValue.get(row.value) ?? null } : row;
            const visitsFrom = visits ? { visitsFrom: visits.visitsFrom } : {};
            // A version is never imported, so its breakdown names no imported days.
            const imported = importEcho(
                importDimensionOf(dimension as FilterDimension)
                    ? await importedPart(project.id, scope)
                    : { spans: [], hidden: false },
            );
            const goal = await findGoal(project.id, query.goal);
            if (goal === null) return { status: 404, error: "noSuchGoal" };
            if (!goal)
                return ok({
                    scope: echoScope(scope),
                    ...imported,
                    dimension,
                    ...breakdown,
                    rows: breakdown.rows.map(withVisits),
                    ...newest,
                    ...visitsFrom,
                    goal: null,
                });
            // A goal's figures beside each row.
            const [{ byValue, goalFrom }, charted] = await Promise.all([
                goalColumns(
                    project.id,
                    goal,
                    scope,
                    new Date(),
                    dimension as FilterDimension,
                    breakdown.rows.map((row) => row.value),
                ),
                // What the trend above the table draws with a goal chosen: each of
                // its lines' conversions and rate per bucket.
                goalSeries(
                    project.id,
                    goal,
                    scope,
                    new Date(),
                    dimension as FilterDimension,
                    breakdown.series.lines.map((line) => line.value),
                ),
            ]);
            return ok({
                scope: echoScope(scope),
                ...imported,
                dimension,
                ...breakdown,
                goalSeries: charted,
                rows: breakdown.rows.map((row) =>
                    withVisits({ ...row, ...byValue.get(row.value) }),
                ),
                ...newest,
                ...visitsFrom,
                goal: goal.id,
                goalFrom,
            });
        },
    },
    {
        // The project's funnels, for every member.
        path: "funnels",
        async build(project) {
            const funnels = await prisma.funnel.findMany({
                where: { projectId: project.id },
                orderBy: { name: "asc" },
            });
            return ok({ funnels: funnels.map(funnelView) });
        },
    },
    {
        // One funnel's steps, totals only (§4.2). The funnel is a query parameter
        // because a report's path takes none; the demo serves the same.
        path: "funnels/report",
        async build(project, query) {
            const now = new Date();
            const parsed = parseScope(query as ScopeQuery, project, now);
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            // Missing is a malformed request; unknown is a funnel that is not here.
            if (typeof query.funnel !== "string" || query.funnel === "")
                return bad("funnelRequired");
            const funnel = await prisma.funnel.findFirst({
                where: { id: query.funnel, projectId: project.id },
            });
            if (!funnel) return { status: 404, error: "noSuchFunnel" };
            return ok({
                scope: echoScope(parsed.scope),
                ...(await countFunnel(project.id, funnel, parsed.scope, now)),
                // Followed within one day only: the page says so when there are any.
                dayOnlyVisitors: await dayOnlyIn(project.id, parsed.scope),
            });
        },
    },
    {
        // Journeys: totals only, from the raw events
        // held. The anchor is a step or a goal; through narrows column by column.
        path: "journeys",
        async build(project, query) {
            const now = new Date();
            const parsed = parseScope(query as ScopeQuery, project, now);
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            const mode = query.mode ?? "entry";
            if (mode !== "entry" && mode !== "after" && mode !== "before") return bad("modeChoice");
            // How deep, how many rows, and which steps to leave out.
            const depth = within(query.depth, DEPTH_DEFAULT, DEPTH_MIN, DEPTH_MAX);
            if (depth === null) return bad("depthRange", { min: DEPTH_MIN, max: DEPTH_MAX });
            const rows = within(query.rows, ROWS_DEFAULT, ROWS_MIN, ROWS_MAX);
            if (rows === null) return bad("rowsRange", { min: ROWS_MIN, max: ROWS_MAX });
            const hide = (
                query.hide === undefined
                    ? []
                    : Array.isArray(query.hide)
                      ? query.hide
                      : [query.hide]
            ).map(String);
            if (hide.length > MAX_HIDDEN) return bad("hideAtMost", { max: MAX_HIDDEN });
            if (hide.some((step) => step.trim() === "" || step.length > MAX_HIDDEN_LENGTH)) {
                return bad("hiddenStepLength", { max: MAX_HIDDEN_LENGTH });
            }
            const raw =
                query.through === undefined
                    ? []
                    : Array.isArray(query.through)
                      ? query.through
                      : [query.through];
            if (raw.length > DEPTH_MAX) return bad("throughAtMost", { max: DEPTH_MAX });
            // More choices than columns come from a deeper link: buildJourney keeps
            // the ones nearest the anchor rather than refusing them.
            const through = raw.map((value) => (value === "" ? null : String(value)));
            let anchor: JourneyOptions["anchor"];
            if (mode !== "entry") {
                if (typeof query.goal === "string" && query.goal !== "") {
                    const goal = await prisma.goal.findFirst({
                        where: { id: query.goal, projectId: project.id },
                    });
                    if (!goal) return { status: 404, error: "noSuchGoal" };
                    anchor = { goal };
                } else if (typeof query.step === "string" && query.step.trim() !== "") {
                    anchor = { step: query.step };
                } else {
                    return bad("modeNeedsAnchor", { mode });
                }
            }
            if (anchor && "step" in anchor && hide.includes(anchor.step))
                return bad("anchorHidden");
            // Pages only is a website's choice: an extension has no page views.
            // Views only: a website's pages, or an app's screens.
            // An extension has neither, so the choice is ignored for it.
            const pagesOnly =
                query.pages === "1" && (project.kind === "web" || project.kind === "app");
            const viewKind = project.kind === "app" ? ("screen" as const) : ("page" as const);
            return ok({
                scope: echoScope(parsed.scope),
                mode,
                depth,
                rows,
                ...(await countJourney(
                    project.id,
                    parsed.scope,
                    {
                        mode,
                        ...(anchor ? { anchor } : {}),
                        through,
                        pagesOnly,
                        viewKind,
                        depth,
                        rows,
                        hide,
                    },
                    now,
                )),
                dayOnlyVisitors: await dayOnlyIn(project.id, parsed.scope),
            });
        },
    },
    {
        // The Goals page.
        path: "goals/report",
        async build(project, query) {
            const now = new Date();
            const parsed = parseScope(query as ScopeQuery, project, now);
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            const [report, imported] = await Promise.all([
                getGoalsReport(project.id, parsed.scope, now),
                importedPart(project.id, parsed.scope),
            ]);
            return ok({ scope: echoScope(parsed.scope), ...importEcho(imported), ...report });
        },
    },
    {
        path: "events",
        async build(project, query) {
            const now = new Date();
            const parsed = parseScope(query as ScopeQuery, project, now);
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            const [counts, imported] = await Promise.all([
                getEventCounts(project.id, parsed.scope, now),
                importedPart(project.id, parsed.scope),
            ]);
            return ok({ scope: echoScope(parsed.scope), ...importEcho(imported), ...counts });
        },
    },
    {
        // Top pages: views for any range, visitors for the
        // raw-event window.
        path: "screens",
        // An app's screens, counted as a website's pages are.
        // Only an app has them, so for any other project the report does not exist.
        async build(project, query) {
            if (project.kind !== "app") return { status: 404, error: "noSuchProject" };
            const now = new Date();
            const parsed = parseScope(query as ScopeQuery, project, now);
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            return ok({
                scope: echoScope(parsed.scope),
                ...(await getPageCounts(project.id, parsed.scope, now, undefined, "screen")),
            });
        },
    },
    {
        path: "pages",
        async build(project, query) {
            // Only a website has pages; an app has screens.
            if (project.kind !== "web") return { status: 404, error: "noSuchProject" };
            const now = new Date();
            const parsed = parseScope(query as ScopeQuery, project, now);
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            const [counts, imported] = await Promise.all([
                getPageCounts(project.id, parsed.scope, now),
                importedPart(project.id, parsed.scope),
            ]);
            return ok({ scope: echoScope(parsed.scope), ...importEcho(imported), ...counts });
        },
    },
    {
        // The project's goals, for every member.
        path: "goals",
        async build(project) {
            const goals = await prisma.goal.findMany({
                where: { projectId: project.id },
                orderBy: { name: "asc" },
            });
            return ok({ goals: goals.map(goalView) });
        },
    },
    {
        // Retention takes the filters but not the range: its cohorts are counted
        // by each visitor's first week, over the weeks asked for.
        path: "retention",
        async build(project, query) {
            const weeks = query.weeks === undefined ? 12 : Number(query.weeks);
            if (!Number.isInteger(weeks) || weeks < 1) return bad("weeksPositive");
            const filters = parseFilters(query.filter as string | string[] | undefined);
            if (!filters.ok) return bad(filters.error, filters.params);
            return ok({
                filters: filters.filters,
                cohorts: await getRetentionCohorts(project.id, weeks, filters.filters),
                // Over the same weeks, so the page can say what share of the
                // visitors the cohorts leave out: those known for one day only.
                ...(await retentionVisitors(project.id, weeks, filters.filters)),
            });
        },
    },
    {
        path: "sources",
        async build(project, query) {
            // An extension has no referrer and no landing page, so for it the
            // section does not exist — the same answer as a project that is not
            // yours, which confirms nothing about either.
            if (project.kind !== "web") return { status: 404, error: "noSuchProject" };

            const now = new Date();
            const parsed = parseScope(query as ScopeQuery, project, now);
            if (!parsed.ok) return bad(parsed.error, parsed.params);
            const { scope } = parsed;

            const dimension = (query.dimension ?? "channel") as SourcesDimension;
            if (!SOURCES_DIMENSIONS.includes(dimension))
                return bad("dimensionOneOf", { dimensions: SOURCES_DIMENSIONS.join(", ") });

            // A goal, never an event, is what converts: the retired event parameter is ignored.
            const goal = await findGoal(project.id, query.goal);
            if (goal === null) return { status: 404, error: "noSuchGoal" };

            const { rows: visitorRows, total } = await getSourcesReport(project.id, {
                from: scope.from,
                to: scope.to,
                dimension,
                filters: scope.filters,
                previous: scope.previous,
            });
            const figures = goal
                ? await goalColumns(
                      project.id,
                      goal,
                      scope,
                      now,
                      dimension,
                      visitorRows.map((row) => row.value),
                  )
                : null;
            const visits = await visitColumns(
                project,
                scope,
                now,
                dimension,
                visitorRows.map((row) => row.value),
            );
            const rows = visitorRows.map((row) => ({
                ...row,
                ...(figures?.byValue.get(row.value) ?? {
                    completions: null,
                    conversions: null,
                    conversionRate: null,
                }),
                visits: visits.byValue.get(row.value) ?? null,
            }));
            const series = await getVisitorSeries(project.id, scope, {
                dimension,
                values: rows.slice(0, SOURCES_SERIES_LINES).map((row) => row.value),
            });

            const charted = goal
                ? await goalSeries(
                      project.id,
                      goal,
                      scope,
                      now,
                      dimension,
                      series.lines.map((line) => line.value),
                  )
                : null;

            return ok({
                scope: echoScope(scope),
                ...importEcho(await importedPart(project.id, scope)),
                dimension,
                goal: goal?.id ?? null,
                rows,
                total,
                series,
                ...(charted ? { goalSeries: charted } : {}),
                goalFrom: figures?.goalFrom ?? null,
                visitsFrom: visits.visitsFrom,
            });
        },
    },
];

/** A report's builder by its path, for a caller other than its route (the MCP tools). */
export function reportBuilder(
    path: string,
): (project: ReportProject, query: Query) => Promise<ReportResult> {
    const report = PROJECT_REPORTS.find((each) => each.path === path);
    if (!report) throw new Error(`No report at ${path}`);
    return report.build;
}

export async function analyticsRoutes(app: FastifyInstance) {
    app.register(async (guarded) => {
        requireSession(guarded);

        guarded.get("/api/projects/summary", async (request, reply) => {
            const access = await authorizeCurrent(
                request.session.get("userId") as string,
                request.session.get("accountId"),
                "read",
            );
            if (!access.ok)
                return reply
                    .code(access.status)
                    .send({ error: translateError(requestLocale(request), access) });
            const userId = request.session.get("userId") as string;
            return {
                projects: await getProjectSummaries(visibleProjects(access.account, userId)),
            };
        });

        // Every report, for a member of the project's account.
        for (const report of PROJECT_REPORTS) {
            guarded.get<{ Params: { id: string }; Querystring: Query }>(
                `/api/projects/:id/${report.path}`,
                async (request, reply) => {
                    const access = await authorizeProject(
                        request.session.get("userId") as string,
                        request.params.id,
                        "read",
                    );
                    if (!access.ok)
                        return reply
                            .code(access.status)
                            .send({ error: translateError(requestLocale(request), access) });
                    const result = await report.build(access.project, request.query);
                    return reply
                        .code(result.status)
                        .send(reportBody(requestLocale(request), result));
                },
            );
        }
    });
}
