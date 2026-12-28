import {
    Button,
    EmptyState,
    LinkButton,
    SegmentedLinks,
    Select,
    Table,
    Text,
    TextField,
} from "deasil-components";
import { formatPercent } from "../i18n/format.ts";
import { useLocale, useT, type MetaArgs, metaT, type MessageKey } from "../i18n/react.tsx";
import { Form, useLoaderData } from "react-router";
import { ChartFrame } from "../charts/chart-frame.tsx";
import { Sankey } from "../charts/sankey.tsx";
import { bucketText } from "../charts/states.ts";
import { ProjectHeader } from "../components/page-header.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { formatNumber, projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { readGoal, type Goal } from "../lib/goals.ts";
import { loadGoals } from "../lib/goals.server.ts";
import {
    DEPTH_DEFAULT,
    DEPTH_MAX,
    DEPTH_MIN,
    ofStart,
    ROWS_DEFAULT,
    ROWS_MAX,
    ROWS_MIN,
    type FlowView,
    type Journey,
    type JourneyColumn,
    type JourneyMode,
    sharePercent,
} from "../lib/journeys.ts";
import {
    apiQuery,
    boundsFor,
    readScope,
    scopeParams,
    type Filter,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";
import { DownloadCsv } from "../components/download-csv.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionJourneys"));
}

/** What GET /api/projects/:id/journeys answers with. */
export type JourneyReport = Journey & {
    // Visitors counted without storing anything: followed within one day only.
    dayOnlyVisitors?: number;
    scope: {
        from: string;
        to: string;
        previous: { from: string; to: string } | null;
        filters: Filter[];
    };
    mode: JourneyMode;
    depth: number;
    rows: number;
    // The first day counted: never more than 90 days back.
    from: string;
};

/** Everything the page's address says beyond the range and filters. */
export type JourneyState = {
    mode: JourneyMode;
    step: string | null;
    goal: string | null;
    through: (string | null)[];
    pagesOnly: boolean;
    depth: number;
    rows: number;
    hide: string[];
    layout: FlowView;
};

const MODES: [mode: JourneyMode, label: MessageKey<"analyses">][] = [
    ["entry", "modeEntry"],
    ["after", "modeAfter"],
    ["before", "modeBefore"],
];
const MAX_HIDDEN = 20;
const MAX_STEP = 200;

function bounded(value: string | null, fallback: number, min: number, max: number): number {
    const number = Number(value);
    return value !== null &&
        value !== "" &&
        Number.isInteger(number) &&
        number >= min &&
        number <= max
        ? number
        : fallback;
}

export function readState(url: URL, kind: string): JourneyState {
    const asked = url.searchParams.get("mode");
    const mode: JourneyMode = asked === "after" || asked === "before" ? asked : "entry";
    const step = mode === "entry" ? null : url.searchParams.get("step")?.trim() || null;
    const depth = bounded(url.searchParams.get("depth"), DEPTH_DEFAULT, DEPTH_MIN, DEPTH_MAX);
    // The anchor is never hidden, and an address can name each step only once.
    const hide = [...new Set(url.searchParams.getAll("hide"))]
        .filter((value) => value.trim() !== "" && value.length <= MAX_STEP && value !== step)
        .slice(0, MAX_HIDDEN);
    // A choice past the depth, or naming a hidden step, is from an older link.
    // The choices that still fit are those nearest the anchor: the first for a
    // journey read forwards, the last for one read backwards.
    const chosen = url.searchParams.getAll("through");
    const through = (
        chosen.length <= depth
            ? chosen
            : mode === "before"
              ? chosen.slice(chosen.length - depth)
              : chosen.slice(0, depth)
    ).map((value) => (value === "" || hide.includes(value) ? null : value));
    while (through.length > 0 && through.at(-1) === null) through.pop();
    return {
        mode,
        step,
        goal: mode === "entry" ? null : readGoal(url),
        through,
        // Views only: a website's pages, or an app's screens.
        // An extension has neither.
        pagesOnly: url.searchParams.get("pages") === "1" && (kind === "web" || kind === "app"),
        depth,
        rows: bounded(url.searchParams.get("rows"), ROWS_DEFAULT, ROWS_MIN, ROWS_MAX),
        hide,
        layout: url.searchParams.get("layout") === "cards" ? "cards" : "bars",
    };
}

// The state as query parameters, in one order for links and the API alike.
// The view is the page's own: the API draws nothing.
function stateParams(
    state: JourneyState,
    params: URLSearchParams,
    forApi = false,
): URLSearchParams {
    if (forApi || state.mode !== "entry") params.append("mode", state.mode);
    if (state.step) params.append("step", state.step);
    if (state.goal) params.append("goal", state.goal);
    for (const step of state.through) params.append("through", step ?? "");
    if (state.pagesOnly) params.append("pages", "1");
    if (state.depth !== DEPTH_DEFAULT) params.append("depth", String(state.depth));
    if (state.rows !== ROWS_DEFAULT) params.append("rows", String(state.rows));
    for (const step of state.hide) params.append("hide", step);
    if (!forApi && state.layout === "cards") params.append("layout", "cards");
    return params;
}

function journeyHref(path: string, scope: Scope, state: JourneyState): string {
    const query = stateParams(state, scopeParams(scope)).toString();
    return query ? `${path}?${query}` : path;
}

// Choosing a step at a column keeps the choices it follows from and drops
// the ones it would contradict: later ones, or for "before" earlier ones.
function choose(state: JourneyState, column: number, step: string): JourneyState {
    const through = Array.from({ length: state.depth }, (_, index) => state.through[index] ?? null);
    through[column - 1] = step;
    for (let index = 0; index < state.depth; index += 1) {
        if (state.mode === "before" ? index < column - 1 : index > column - 1)
            through[index] = null;
    }
    while (through.length > 0 && through.at(-1) === null) through.pop();
    return { ...state, through };
}

// Whether a step is one a goal counts, by the goal's own rule.
function goalMatches(goal: Goal, step: string): boolean {
    if (goal.kind === "event") return step === goal.eventName;
    const path = goal.path ?? "";
    return path.endsWith("*") ? step.startsWith(path.slice(0, -1)) : step === path;
}

// Growing or shrinking a journey keeps each choice beside its step. Read
// forwards, the choices start at the anchor and keep their places; read
// backwards, they count back from the anchor, so a new far column comes
// first and the far column removed is the first.
function resized(state: JourneyState, depth: number): JourneyState {
    if (state.mode !== "before") return { ...state, depth, through: state.through.slice(0, depth) };
    const grow = depth - state.depth;
    const through =
        grow > 0 ? [...Array<null>(grow).fill(null), ...state.through] : state.through.slice(-grow);
    while (through.length > 0 && through.at(-1) === null) through.pop();
    return { ...state, depth, through: state.through.length === 0 ? [] : through };
}

function JourneyTable({ report }: { report: JourneyReport }) {
    const td = useT("dashboard");
    const ta = useT("analyses");
    const locale = useLocale();
    const start = report.visits ?? 0;
    const share = (visits: number | null) =>
        start && visits ? sharePercent(visits, start, locale) : "—";
    const backwards = report.mode === "before";
    // The step before a column's: the column before it, or, read backwards,
    // the one after it.
    const previousTotal = (index: number) =>
        report.columns.find((each) => each.index === (backwards ? index + 1 : index - 1))?.total ??
        null;
    const ofPrevious = (index: number, visits: number | null) => {
        const previous = previousTotal(index);
        return previous && visits ? formatPercent(locale, visits / previous) : "—";
    };
    return (
        <div className="table-wrap">
            <table className="breakdown">
                <caption className="visually-hidden">{ta("journeysStepByStep")}</caption>
                <thead>
                    <tr>
                        <th scope="col">{ta("step")}</th>
                        <th scope="col">{ta("pageOrEvent")}</th>
                        <th scope="col" className="numeric">
                            {td("visits")}
                        </th>
                        <th scope="col" className="numeric">
                            {ta("shareOfStart")}
                        </th>
                        <th scope="col" className="numeric">
                            {ta("shareOfPrevious")}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {report.columns.flatMap((column) => [
                        ...column.steps.map((node) => (
                            <tr key={`${column.index}-${node.step}`}>
                                <td>{column.index}</td>
                                <th scope="row">{node.step}</th>
                                <td className="numeric">
                                    {formatNumber(node.visits ?? 0, locale)}
                                </td>
                                <td className="numeric">{share(node.visits)}</td>
                                <td className="numeric">{ofPrevious(column.index, node.visits)}</td>
                            </tr>
                        )),
                        ...(column.other.visits || column.other.withheld
                            ? [
                                  <tr key={`${column.index}-other`}>
                                      <td>{column.index}</td>
                                      <th scope="row">{td("flowOther")}</th>
                                      <td className="numeric">
                                          {column.other.withheld
                                              ? ta("fewerThanFive")
                                              : formatNumber(column.other.visits ?? 0, locale)}
                                      </td>
                                      <td className="numeric">{share(column.other.visits)}</td>
                                      <td className="numeric">
                                          {ofPrevious(column.index, column.other.visits)}
                                      </td>
                                  </tr>,
                              ]
                            : []),
                        // The visits that went no further than this column (read
                        // backwards, that had no step before it): once per column.
                        ...(column.ended.visits || column.ended.withheld
                            ? [
                                  <tr key={`${column.index}-ended`}>
                                      <td>{column.index}</td>
                                      <th scope="row">
                                          {backwards ? td("flowNoEarlierStep") : td("flowDropOff")}
                                      </th>
                                      <td className="numeric">
                                          {column.ended.withheld
                                              ? ta("fewerThanFive")
                                              : formatNumber(column.ended.visits ?? 0, locale)}
                                      </td>
                                      <td className="numeric">{share(column.ended.visits)}</td>
                                      <td className="numeric">—</td>
                                  </tr>,
                              ]
                            : []),
                    ])}
                </tbody>
            </table>
            {report.moves.length > 0 ? (
                <Table
                    caption={ta("journeysMoves")}
                    captionHidden
                    columns={[
                        { id: "c0", label: ta("from") },
                        { id: "c1", label: ta("to") },
                        { id: "c2", label: td("visits"), numeric: true },
                    ]}
                    rows={report.moves}
                    rowKey={(move) => `${move.from.column}-${move.from.step}-${move.to.step}`}
                    narrowLayout="cards"
                    cell={(move, column) => {
                        switch (column) {
                            case "c0":
                                return `${move.from.column}. ${move.from.step ?? td("flowOther")}`;
                            case "c1":
                                return `${move.to.column}. ${move.to.step ?? td("flowOther")}`;
                            default:
                                return formatNumber(move.visits, locale);
                        }
                    }}
                />
            ) : null}
        </div>
    );
}

// The phone's view: the same columns, one under another.
function JourneyLists({
    report,
    hrefOf,
}: {
    report: JourneyReport;
    hrefOf: (column: number, step: string) => string;
}) {
    const td = useT("dashboard");
    const ta = useT("analyses");
    const locale = useLocale();
    const start = report.visits ?? 0;
    const shown = report.columns.filter(
        (column: JourneyColumn) => column.steps.length > 0 || column.other.visits,
    );
    return (
        <div className="journey-lists stack">
            {shown.map((column) => (
                <section key={column.index} aria-labelledby={`journey-step-${column.index}`}>
                    <h3 id={`journey-step-${column.index}`}>
                        {ta("stepNumber", { number: column.index })}
                    </h3>
                    <ul>
                        {column.steps.map((node) => (
                            <li key={node.step}>
                                <a
                                    href={hrefOf(column.index, node.step)}
                                    aria-current={node.chosen ? "true" : undefined}
                                >
                                    {node.step}
                                </a>{" "}
                                <span className="muted">{`${formatNumber(node.visits ?? 0, locale)} · ${ofStart(node.visits ?? 0, start, td)}`}</span>
                            </li>
                        ))}
                        {column.other.visits ? (
                            <li>
                                {td("flowOther")}{" "}
                                <span className="muted">{`${formatNumber(column.other.visits, locale)} · ${ofStart(column.other.visits, start, td)}`}</span>
                            </li>
                        ) : null}
                        {column.ended.visits ? (
                            <li className="muted">
                                {ta("dropOffCount", {
                                    count: formatNumber(column.ended.visits, locale),
                                })}
                            </li>
                        ) : null}
                    </ul>
                </section>
            ))}
        </div>
    );
}

export function JourneysView({
    context,
    scope,
    bounds,
    goals,
    state,
    report,
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    goals: Goal[];
    state: JourneyState;
    report: JourneyReport | null;
}) {
    const td = useT("dashboard");
    const ta = useT("analyses");
    const { project, now } = context;
    const path = projectHref(project.id, "journeys");
    // Everything the address holds but the selection.
    const fresh: JourneyState = { ...state, through: [] };
    const hrefOf = (column: number, step: string) =>
        journeyHref(path, scope, choose(state, column, step));
    // The range bar keeps the mode and its anchor; a new range starts the
    // selection afresh, since the steps it named may not be in it.
    const extra = [...stateParams(fresh, new URLSearchParams())];
    const chosen = state.through.some((step) => step !== null);
    const anchorless = state.mode !== "entry" && !report;

    const backwards = state.mode === "before";
    // Every step the report shows but the anchor and what is already hidden.
    const anchorGoal = state.goal ? goals.find((goal) => goal.id === state.goal) : undefined;
    const hideable = report
        ? [
              ...new Set(report.columns.flatMap((column) => column.steps.map((node) => node.step))),
          ].filter(
              (step) =>
                  step !== state.step &&
                  !(anchorGoal && goalMatches(anchorGoal, step)) &&
                  !state.hide.includes(step),
          )
        : [];
    // The step headers: "Step 1 · /" at the anchor, counting on from it, or
    // back to it for Before ("Step −3" … "/signup").
    const anchorName = state.step ?? (state.goal ? ta("theGoal") : null);
    const headerLabels = Array.from({ length: state.depth }, (_, index) => {
        if (backwards) {
            const back = state.depth - 1 - index;
            return back === 0
                ? (anchorName ?? ta("stepNumber", { number: state.depth }))
                : ta("stepBack", { number: back });
        }
        return index === 0 && anchorName
            ? ta("stepOneAt", { name: anchorName })
            : ta("stepNumber", { number: index + 1 });
    });
    const far = backwards ? ("start" as const) : ("end" as const);
    const addStep =
        state.depth < DEPTH_MAX
            ? { side: far, href: journeyHref(path, scope, resized(state, state.depth + 1)) }
            : undefined;
    const removeStep =
        state.depth > DEPTH_MIN
            ? { side: far, href: journeyHref(path, scope, resized(state, state.depth - 1)) }
            : undefined;

    const tools = (
        <div className="filter-row journey-tools">
            {/* Rows per step, in a form that carries the rest of the address. */}
            <Form method="get" action={path} aria-label={ta("rowsPerStep")} className="row">
                {[...stateParams({ ...state, rows: ROWS_DEFAULT }, scopeParams(scope))].map(
                    ([name, value], index) => (
                        <input key={`${name}-${index}`} type="hidden" name={name} value={value} />
                    ),
                )}
                <Select
                    label={ta("rowsPerStep")}
                    name="rows"
                    defaultSelectedKey={String(state.rows)}
                    items={Array.from({ length: ROWS_MAX - ROWS_MIN + 1 }, (_, index) =>
                        String(ROWS_MIN + index),
                    ).map((rows) => ({ id: rows, label: rows }))}
                />
                <Button type="submit" variant="outlined">
                    {ta("apply")}
                </Button>
            </Form>
            {hideable.length > 0 ? (
                <details className="journey-hide">
                    <summary>{ta("hideEvents")}</summary>
                    <div role="group" aria-label={ta("hideEvents")}>
                        <ul>
                            {hideable.map((step) => (
                                <li key={step}>
                                    <a
                                        href={journeyHref(path, scope, {
                                            ...fresh,
                                            hide: [...state.hide, step],
                                        })}
                                    >
                                        {step}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>
                </details>
            ) : null}
            {state.hide.map((step) => (
                <a
                    key={step}
                    className="chip"
                    href={journeyHref(path, scope, {
                        ...fresh,
                        hide: state.hide.filter((each) => each !== step),
                    })}
                    aria-label={ta("showAgain", { step })}
                >
                    {step} <span aria-hidden="true">×</span>
                </a>
            ))}
        </div>
    );

    return (
        <Shell context={context} current={{ project, section: "journeys", scope }}>
            <ProjectHeader
                project={project}
                now={now}
                timeZone={context.me.account.timeZone}
                demo={context.demo}
                title={td("sectionJourneys")}
                scope={scope}
                bounds={bounds}
                path={path}
                extra={extra}
            />

            <div className="filter-row">
                <SegmentedLinks
                    aria-label={ta("journeyModes")}
                    items={MODES.map(([mode, label]) => ({
                        href: journeyHref(path, scope, { ...fresh, mode, step: null, goal: null }),
                        label: ta(label),
                        current: mode === state.mode,
                    }))}
                />
                {project.kind === "web" || project.kind === "app" ? (
                    <LinkButton
                        variant="outlined"
                        size="sm"
                        href={journeyHref(path, scope, { ...fresh, pagesOnly: !state.pagesOnly })}
                    >
                        {state.pagesOnly
                            ? ta("allSteps")
                            : project.kind === "app"
                              ? ta("screensOnly")
                              : ta("pagesOnly")}
                    </LinkButton>
                ) : null}
            </div>

            {state.mode !== "entry" ? (
                <Form
                    method="get"
                    action={path}
                    className="journey-anchor row"
                    aria-label={ta("chooseAnchor")}
                >
                    {[...stateParams({ ...fresh, step: null, goal: null }, scopeParams(scope))]
                        .filter(([name]) => name !== "mode")
                        .map(([name, value], index) => (
                            <input
                                key={`${name}-${index}`}
                                type="hidden"
                                name={name}
                                value={value}
                            />
                        ))}
                    <input type="hidden" name="mode" value={state.mode} />
                    <TextField
                        label={ta("step")}
                        name="step"
                        placeholder={ta("stepPlaceholder")}
                        defaultValue={state.step ?? ""}
                    />
                    <Select
                        label={ta("orAGoal")}
                        name="goal"
                        emptyOption={ta("none")}
                        defaultSelectedKey={state.goal ?? null}
                        items={goals.map((goal) => ({ id: goal.id, label: goal.name }))}
                    />
                    <Button type="submit">{ta("show")}</Button>
                </Form>
            ) : null}

            {anchorless ? (
                <Text muted>{state.mode === "after" ? ta("chooseAfter") : ta("chooseBefore")}</Text>
            ) : null}

            {report ? tools : null}

            {anchorless ? null : report && !report.visits ? (
                <EmptyState
                    title={ta("noJourneys")}
                    description={
                        state.mode === "entry" ? ta("noVisitsCounted") : ta("noVisitReached")
                    }
                />
            ) : report ? (
                <>
                    <ChartFrame
                        title={td("sectionJourneys")}
                        actions={
                            <SegmentedLinks
                                aria-label={ta("journeyView")}
                                items={(["bars", "cards"] as const).map((layout) => ({
                                    href: journeyHref(path, scope, { ...state, layout }),
                                    label: layout === "bars" ? ta("bars") : ta("cards"),
                                    current: state.layout === layout,
                                }))}
                            />
                        }
                        table={<JourneyTable report={report} />}
                    >
                        <Sankey
                            journey={report}
                            mode={state.mode}
                            view={state.layout}
                            title={td("sectionJourneys")}
                            nodeHref={hrefOf}
                            rows={state.rows}
                            headers={{ labels: headerLabels, add: addStep, remove: removeStep }}
                        />
                        <JourneyLists report={report} hrefOf={hrefOf} />
                    </ChartFrame>
                    <div className="stack">
                        <p className="row">
                            {chosen ? (
                                <a href={journeyHref(path, scope, fresh)}>{ta("clearSelection")}</a>
                            ) : null}
                            <DownloadCsv href={journeyHref(`${path}.csv`, scope, state)} />
                        </p>
                        {report.from > report.scope.from ? (
                            <Text muted>
                                {ta("journeysCover", { day: bucketText(report.from, "day", td) })}
                            </Text>
                        ) : null}
                        {(report.dayOnlyVisitors ?? 0) > 0 ? (
                            <Text muted>{ta("dayOnlyWithinADay")}</Text>
                        ) : null}
                        <Text muted>{ta("journeysPrivacy")}</Text>
                    </div>
                </>
            ) : null}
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
    const url = new URL(request.url);
    const bounds = boundsFor(context.project, context.now);
    const scope = readScope(url, bounds);
    const state = readState(url, context.project.kind);
    const goals = await loadGoals(context, request);

    let report: JourneyReport | null = null;
    // After or before needs something to be after or before.
    if (state.mode === "entry" || state.step || state.goal) {
        const query = stateParams(state, new URLSearchParams(), true).toString();
        const response = await apiFetch(
            `${context.apiBase}/journeys?${query}&${apiQuery(scope)}`,
            {},
            request,
        );
        // A goal deleted since the link was made: ask again rather than fail.
        if (response.status !== 404) {
            ensureOk("Journeys", response);
            report = (await response.json()) as JourneyReport;
        }
    }
    return { context, scope, bounds, goals, state, report };
}

export default function JourneysRoute() {
    return <JourneysView {...useLoaderData<typeof loader>()} />;
}
