import { Text } from "deasil-components";
import { formatPercent } from "../i18n/format.ts";
import { useT, type MetaArgs, metaT } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import {
    cohortGrid,
    RetentionChart,
    type Cohort,
    type CohortGrid,
} from "../charts/retention-chart.tsx";
import { ProjectHeader } from "../components/page-header.tsx";
import { Shell } from "../components/shell.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { peopleWord, projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import {
    boundsFor,
    DEFAULT_SCOPE,
    readScope,
    scopeParams,
    withScope,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";
import { DownloadCsv } from "../components/download-csv.tsx";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionRetention"));
}

export type { Cohort };

// The cohort grid as a table: the Retention chart's Table view, and the only
// place week 0 and every cohort beyond the five drawn are printed.
function CohortTable({ grid }: { grid: CohortGrid }) {
    const ta = useT("analyses");
    return (
        // Wider than its card on a laptop, so it scrolls: a labelled region that
        // takes focus, so the arrow keys can scroll it too.
        <div
            className="table-wrap cohorts-wrap"
            role="region"
            tabIndex={0}
            aria-labelledby="cohorts-caption"
        >
            <table className="cohorts">
                <caption id="cohorts-caption" className="visually-hidden">
                    {ta("cohortsCaption")}
                </caption>
                <thead>
                    <tr>
                        <th scope="col">{ta("cohortWeek")}</th>
                        {grid.offsets.map((offset) => (
                            <th key={offset} scope="col" className="numeric">
                                {ta("weekNumber", { number: offset })}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {grid.weeks.map((week) => (
                        <tr key={week}>
                            <th scope="row" className="identifier">
                                {week}
                            </th>
                            {grid.offsets.map((offset) => {
                                const cell = grid.cell(week, offset);
                                return (
                                    <td
                                        key={offset}
                                        className="numeric"
                                        data-label={ta("weekNumber", { number: offset })}
                                    >
                                        {/* The percentage is printed rather than encoded as heat
                        shading. Colour is never the only signal, and a shaded grid is the usual place that
                        rule gets broken. */}
                                        {cell === null ? (
                                            <span aria-label={ta("notReachedYet")}>—</span>
                                        ) : (
                                            ta("cohortCell", {
                                                percent: formatPercent(ta.locale, cell.share),
                                                users: cell.users,
                                            })
                                        )}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function RetentionView({
    context,
    cohorts,
    scope,
    bounds,
}: {
    context: ProjectContext;
    cohorts: Cohort[];
    scope: Scope;
    bounds: ScopeBounds;
}) {
    const td = useT("dashboard");
    const ta = useT("analyses");
    const { project, now } = context;

    return (
        <Shell context={context} current={{ project, section: "retention", scope }}>
            {/* The filters apply here; the range does not, so it is carried in
          links but not offered. */}
            <ProjectHeader
                project={project}
                now={now}
                timeZone={context.me.account.timeZone}
                demo={context.demo}
                title={td("sectionRetention")}
                scope={scope}
                bounds={bounds}
                path={projectHref(project.id, "retention")}
                hideRange
            />

            <p className="lede">{ta("retentionLead", { people: peopleWord(project.kind, td) })}</p>

            {cohorts.length === 0 ? (
                <p>{ta("noCohorts")}</p>
            ) : (
                <>
                    {/* Today, so a week a cohort has reached with nobody back reads 0%
              rather than "not reached yet" (retention-chart.tsx). */}
                    <RetentionChart
                        title={ta("weeklyCohorts")}
                        cohorts={cohorts}
                        now={new Date(now)}
                        table={<CohortTable grid={cohortGrid(cohorts, new Date(now))} />}
                    />
                    <div className="stack">
                        <p className="row">
                            <DownloadCsv
                                href={withScope(
                                    `${projectHref(project.id, "retention")}.csv`,
                                    scope,
                                )}
                            />
                        </p>
                        <Text muted>{ta("dashMeaning")}</Text>
                    </div>
                </>
            )}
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
    const scope = readScope(new URL(request.url), bounds);
    // The filters only: retention has no range.
    const filters = scopeParams({ ...DEFAULT_SCOPE, filters: scope.filters }).toString();

    const response = await apiFetch(
        `${context.apiBase}/retention${filters ? `?${filters}` : ""}`,
        {},
        request,
    );
    ensureOk("Retention", response);

    const body = (await response.json()) as { cohorts: Cohort[] };
    return { context, cohorts: body.cohorts, scope, bounds };
}

export default function RetentionRoute() {
    const data = useLoaderData<typeof loader>();
    return <RetentionView {...data} />;
}
