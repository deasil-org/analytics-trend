import {
    AlertDialog,
    EmptyState,
    FormMessage,
    LinkButton,
    MenuItem,
    Panel,
    Text,
} from "deasil-components";
import { ReportTable } from "deasil-components/charts";
import { Icon } from "deasil-components/icons";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { redirect, useActionData, useLoaderData, useSubmit } from "react-router";
import { MultiLineChart, SERIES_COLOURS } from "../charts/multi-line-chart.tsx";
import { bucketText, clipToProject } from "../charts/states.ts";
import { DownloadCsv } from "../components/download-csv.tsx";
import { RowMenu } from "../components/item-page.tsx";
import { ProjectHeader } from "../components/page-header.tsx";
import { revenueCell } from "../components/report.tsx";
import { Shell } from "../components/shell.tsx";
import { pageT } from "../i18n/page-locale.server.ts";
import { useLocale, useT, type MetaArgs, metaT } from "../i18n/react.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { historyStart, projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { canChangeGoals, formatRate, type Goal, type GoalsReport } from "../lib/goals.ts";
import {
    apiQuery,
    boundsFor,
    previousTitle,
    readScope,
    withScope,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionGoals"));
}

/**
 * The project's goals: how often each converts,
 * over time and in the range. The page shows them and nothing to fill in:
 * for Write and Admin, a new goal is a page of its
 * own, and each goal's menu leads to the page that changes it, or deletes it
 * once the question is answered.
 */
export function GoalsView({
    context,
    scope,
    bounds,
    report,
    goals,
    error,
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    report: GoalsReport;
    goals: Goal[];
    error: string | null;
}) {
    const td = useT("dashboard");
    const ta = useT("analyses");
    const locale = useLocale();
    const submit = useSubmit();
    // The goal the question before a delete is about, while it is open.
    const [doomed, setDoomed] = useState<Goal | null>(null);
    const { project, now } = context;
    const path = projectHref(project.id, "goals");
    const canChange = canChangeGoals(context);
    // Where a goal's traffic is: an extension has no Sources, so its Locations.
    const into = project.kind === "web" ? "sources" : "locations";
    const lines = report.series.lines.slice(0, SERIES_COLOURS);
    const place = new Map(lines.map((line, index) => [line.value, index + 1]));
    // A Revenue column once any goal has revenue.
    const withRevenue = report.goals.some((goal) => goal.currency);
    const names = new Map(report.goals.map((goal) => [goal.id, goal.name]));
    const defined = new Map(goals.map((goal) => [goal.id, goal]));
    // The pages a goal is added and changed on carry the range, so coming back lands on the same days.
    const newGoal = (
        <LinkButton href={withScope(`${path}/new`, scope)} size="lg">
            <Icon icon={Plus} size="sm" />
            {ta("newGoal")}
        </LinkButton>
    );
    const empty = report.goals.length === 0;

    return (
        <Shell context={context} current={{ project, section: "goals", scope }}>
            <ProjectHeader
                project={project}
                now={now}
                timeZone={context.me.account.timeZone}
                demo={context.demo}
                title={td("sectionGoals")}
                scope={scope}
                bounds={bounds}
                path={path}
            >
                {/* With no goals, the empty state's button is the one way in: the
            same action twice on one screen reads as two choices. */}
                {canChange && !empty ? newGoal : null}
            </ProjectHeader>
            {error ? <FormMessage tone="danger" title={error} /> : null}

            {empty ? (
                <EmptyState
                    title={ta("noGoalsYet")}
                    description={ta("goalLead")}
                    action={canChange ? newGoal : undefined}
                />
            ) : (
                <>
                    {lines.length > 0 ? (
                        <MultiLineChart
                            importedHidden={report.importedHidden}
                            title={ta("conversionsOverTime")}
                            unit={ta("wordConversions")}
                            series={{
                                bucket: report.series.bucket,
                                lines: lines.map((line) => ({
                                    ...line,
                                    label: names.get(line.value) ?? line.value,
                                    points: clipToProject(
                                        line.points,
                                        report.series.bucket,
                                        historyStart(project),
                                    ),
                                })),
                            }}
                        />
                    ) : null}
                    <Panel heading={td("sectionGoals")}>
                        <div>
                            <ReportTable
                                caption={td("sectionGoals")}
                                nameHeading={ta("goal")}
                                valueHeading={td("conversions")}
                                secondHeading={ta("completions")}
                                denominator={report.goals.reduce(
                                    (sum, goal) => sum + goal.conversions,
                                    0,
                                )}
                                previousTitle={
                                    report.scope.previous ? previousTitle(scope, td) : null
                                }
                                extraColumns={[
                                    { id: "rate", label: td("conversionRate") },
                                    ...(withRevenue
                                        ? [{ id: "revenue", label: td("revenue") }]
                                        : []),
                                ]}
                                // A card for each goal on a phone, as the app's other tables are.
                                narrowLayout="cards"
                                toolbar={<DownloadCsv href={withScope(`${path}.csv`, scope)} />}
                                rows={report.goals.map((goal) => ({
                                    value: goal.id,
                                    label: goal.name,
                                    count: goal.conversions,
                                    previous: goal.previousConversions,
                                    second: goal.completions,
                                    extras: {
                                        rate: goal.filling
                                            ? ta("countingLast90")
                                            : formatRate(goal.conversionRate, locale),
                                        ...(withRevenue
                                            ? {
                                                  revenue: goal.currency
                                                      ? revenueCell(goal.revenue, goal.currency, td)
                                                      : "—",
                                              }
                                            : {}),
                                    },
                                    href: withScope(projectHref(project.id, into), scope, {
                                        goal: goal.id,
                                    }),
                                    ...(place.has(goal.id) ? { series: place.get(goal.id) } : {}),
                                }))}
                                actions={
                                    canChange
                                        ? (row) => {
                                              const goal = defined.get(row.value);
                                              return goal ? (
                                                  <RowMenu name={goal.name}>
                                                      <MenuItem
                                                          id="edit"
                                                          label={ta("edit")}
                                                          icon={Pencil}
                                                          href={withScope(
                                                              `${path}/${goal.id}/edit`,
                                                              scope,
                                                          )}
                                                      />
                                                      <MenuItem
                                                          id="delete"
                                                          label={ta("delete")}
                                                          icon={Trash2}
                                                          tone="danger"
                                                          onAction={() => setDoomed(goal)}
                                                      />
                                                  </RowMenu>
                                              ) : null;
                                          }
                                        : undefined
                                }
                            />
                            <Text muted className="panel-note">
                                {project.kind === "web"
                                    ? ta("conversionNoteWeb")
                                    : ta("conversionNoteOther")}
                            </Text>
                            {report.goalFrom ? (
                                <Text muted className="panel-note">
                                    {ta("eventsCountedFrom", {
                                        day: bucketText(report.goalFrom, "day", td),
                                    })}
                                </Text>
                            ) : null}
                        </div>
                    </Panel>
                </>
            )}

            {/* The question before a delete. It cannot be dismissed by a press
          outside, and focus starts on the answer that keeps the goal. */}
            <AlertDialog
                isOpen={doomed !== null}
                onOpenChange={(open) => {
                    if (!open) setDoomed(null);
                }}
                title={ta("deleteGoalTitle")}
                confirmLabel={ta("deleteGoal")}
                cancelLabel={ta("keepIt")}
                onConfirm={() => {
                    if (doomed)
                        void submit({ intent: "delete", goalId: doomed.id }, { method: "post" });
                }}
            >
                {doomed ? ta("deleteGoalConfirm", { name: doomed.name }) : null}
            </AlertDialog>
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

    const [reportResponse, goalsResponse] = await Promise.all([
        apiFetch(`${context.apiBase}/goals/report?${apiQuery(scope)}`, {}, request),
        apiFetch(`${context.apiBase}/goals`, {}, request),
    ]);
    ensureOk("Goals", reportResponse, goalsResponse);

    return {
        context,
        scope,
        bounds,
        report: (await reportResponse.json()) as GoalsReport,
        goals: ((await goalsResponse.json()) as { goals: Goal[] }).goals,
    };
}

// The one thing this page sends: a delete, from a goal's menu. Adding and
// changing are sent by their own pages (goal-new.tsx, goal-edit.tsx).
export async function action({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    const form = await request.formData();
    if (form.get("intent") !== "delete") return { error: null };
    const id = params.projectId ?? "";
    const goalId = encodeURIComponent(String(form.get("goalId") ?? ""));
    // Who may delete a goal is the API's to say, never the form's.
    const response = await apiFetch(
        `/api/projects/${id}/goals/${goalId}`,
        { method: "DELETE" },
        request,
    );
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? (await pageT(request, "analyses"))("couldNotSave") };
    }
    // Back to the range and filters the delete was asked from.
    return redirect(projectHref(id, "goals") + new URL(request.url).search);
}

export default function GoalsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <GoalsView {...data} error={result && "error" in result ? result.error : null} />;
}
