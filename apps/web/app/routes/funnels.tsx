import {
    AlertDialog,
    EmptyState,
    FormMessage,
    LinkButton,
    MenuItem,
    Panel,
    TabLinks,
    Text,
} from "deasil-components";
import { Icon } from "deasil-components/icons";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { redirect, useActionData, useLoaderData, useSubmit } from "react-router";
import { bucketText } from "../charts/states.ts";
import { DownloadCsv } from "../components/download-csv.tsx";
import { RowMenu } from "../components/item-page.tsx";
import { ProjectHeader } from "../components/page-header.tsx";
import { Shell } from "../components/shell.tsx";
import type { Locale } from "../i18n/locales.ts";
import { pageT } from "../i18n/page-locale.server.ts";
import { useLocale, useT, type MetaArgs, metaT } from "../i18n/react.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { windowWords, withoutParam, type Funnel } from "../lib/funnels.ts";
import { canChangeGoals, type Goal } from "../lib/goals.ts";
import { loadGoals } from "../lib/goals.server.ts";
import {
    apiQuery,
    boundsFor,
    readScope,
    withScope,
    type Filter,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";
// The share bars beside each step are the report tables' (charts.css).
import "../charts/charts.css";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionFunnels"));
}

export type { Funnel } from "../lib/funnels.ts";

/** What GET /api/projects/:id/funnels/report answers with. */
export type FunnelReport = {
    scope: {
        from: string;
        to: string;
        previous: { from: string; to: string } | null;
        filters: Filter[];
    };
    // A step reached by fewer than 5 visitors comes withheld, its count null.
    steps: { goalId: string; name: string; visitors: number | null; withheld: boolean }[];
    window: string;
    // The first day counted: never more than 90 days back.
    from: string;
    // Visitors counted without storing anything: followed within one day only.
    dayOnlyVisitors?: number;
};

const percent = (part: number | null, whole: number | null, locale: Locale) =>
    part === null || whole === null || whole === 0
        ? "—"
        : new Intl.NumberFormat(locale, { style: "percent" }).format(part / whole);

function Steps({ funnel, report }: { funnel: Funnel; report: FunnelReport }) {
    const ta = useT("analyses");
    const td = useT("dashboard");
    const locale = useLocale();
    const first = report.steps[0]?.visitors ?? null;
    const max = Math.max(1, ...report.steps.map((step) => step.visitors ?? 0));
    return (
        <div className="table-wrap">
            <table className="breakdown funnel-steps">
                <caption className="visually-hidden">
                    {ta("stepByStep", { name: funnel.name })}
                </caption>
                <thead>
                    <tr>
                        <th scope="col">{ta("step")}</th>
                        <th scope="col" className="numeric">
                            {td("visitorsTitle")}
                        </th>
                        <th scope="col" className="numeric">
                            {ta("ofFirstStep")}
                        </th>
                        <th scope="col" className="numeric">
                            {ta("fromStepBefore")}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {report.steps.map((step, index) => {
                        const before =
                            index === 0 ? null : (report.steps[index - 1]?.visitors ?? null);
                        return (
                            <tr key={step.goalId}>
                                <th scope="row">
                                    {/* The step's place in a ring; a screen reader hears "1. " as before. */}
                                    <span className="funnel-step">
                                        <span className="funnel-step-number">
                                            {index + 1}
                                            <span className="visually-hidden">. </span>
                                        </span>
                                        {step.name}
                                    </span>
                                </th>
                                <td className="numeric" data-label={td("visitorsTitle")}>
                                    {step.withheld
                                        ? ta("fewerThanFive")
                                        : (step.visitors ?? 0).toLocaleString(locale)}
                                </td>
                                <td className="numeric" data-label={ta("ofFirstStep")}>
                                    <span className="report-share">
                                        {/* Decoration: the number beside it is what is read out. */}
                                        <span className="report-share-track" aria-hidden="true">
                                            <span
                                                className="report-bar"
                                                style={{
                                                    width: `${((step.visitors ?? 0) / max) * 100}%`,
                                                }}
                                            />
                                        </span>
                                        {index === 0 ? "—" : percent(step.visitors, first, locale)}
                                    </span>
                                </td>
                                <td className="numeric" data-label={ta("fromStepBefore")}>
                                    {index === 0 ? "—" : percent(step.visitors, before, locale)}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

/**
 * Where people drop off between a few goals:
 * each step's visitors as totals only, never anyone in particular, with
 * small numbers withheld. The page shows the funnels and nothing to fill in:
 * for Write and Admin, a new funnel is a page of
 * its own, and the chosen funnel's menu leads to the page that changes it, or
 * deletes it once the question is answered.
 */
export function FunnelsView({
    context,
    scope,
    bounds,
    goals,
    funnels,
    chosen,
    report,
    error,
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    goals: Goal[];
    funnels: Funnel[];
    chosen: string | null;
    report: FunnelReport | null;
    error: string | null;
}) {
    const td = useT("dashboard");
    const ta = useT("analyses");
    const submit = useSubmit();
    // The funnel the question before a delete is about, while it is open.
    const [doomed, setDoomed] = useState<Funnel | null>(null);
    const { project, now } = context;
    const path = projectHref(project.id, "funnels");
    const canChange = canChangeGoals(context);
    const current = funnels.find((funnel) => funnel.id === chosen) ?? null;
    const extra: Record<string, string> = current ? { funnel: current.id } : {};
    // The pages a funnel is added and changed on carry the range, so coming back lands on the same days.
    const newFunnel = (
        <LinkButton href={withScope(`${path}/new`, scope)} size="lg">
            <Icon icon={Plus} size="sm" />
            {ta("newFunnel")}
        </LinkButton>
    );

    return (
        <Shell context={context} current={{ project, section: "funnels", scope }}>
            <ProjectHeader
                project={project}
                now={now}
                timeZone={context.me.account.timeZone}
                demo={context.demo}
                title={td("sectionFunnels")}
                scope={scope}
                bounds={bounds}
                path={path}
                extra={extra}
            >
                {/* With no funnels, the empty state's button is the one way in: the
            same action twice on one screen reads as two choices. */}
                {canChange && funnels.length > 0 ? newFunnel : null}
            </ProjectHeader>
            {error ? <FormMessage tone="danger" title={error} /> : null}

            {goals.length === 0 ? (
                <EmptyState
                    title={ta("funnelsFromGoals")}
                    description={ta("funnelLeadNoGoals")}
                    // A funnel is made of goals, so the first step is a goal; only for a role that may add one.
                    action={
                        canChange ? (
                            <LinkButton href={`${projectHref(project.id, "goals")}/new`}>
                                {ta("addAGoal")}
                            </LinkButton>
                        ) : undefined
                    }
                />
            ) : funnels.length === 0 ? (
                <EmptyState
                    title={ta("noFunnelsYet")}
                    description={ta("funnelLead")}
                    action={canChange ? newFunnel : undefined}
                />
            ) : (
                <>
                    <TabLinks
                        label={td("sectionFunnels")}
                        items={funnels.map((funnel) => ({
                            href: withScope(path, scope, { funnel: funnel.id }),
                            label: funnel.name,
                            current: funnel.id === current?.id,
                        }))}
                    />
                    {current && report ? (
                        // What acts on this funnel: its download, and for Write and Admin its menu.
                        <Panel
                            heading={current.name}
                            description={ta("eachStepCounts", {
                                window: windowWords(report.window, ta),
                            })}
                            actions={
                                <>
                                    <DownloadCsv
                                        href={withScope(`${path}.csv`, scope, {
                                            funnel: current.id,
                                        })}
                                    />
                                    {canChange ? (
                                        <RowMenu name={current.name}>
                                            <MenuItem
                                                id="edit"
                                                label={ta("edit")}
                                                icon={Pencil}
                                                href={withScope(
                                                    `${path}/${current.id}/edit`,
                                                    scope,
                                                )}
                                            />
                                            <MenuItem
                                                id="delete"
                                                label={ta("delete")}
                                                icon={Trash2}
                                                tone="danger"
                                                onAction={() => setDoomed(current)}
                                            />
                                        </RowMenu>
                                    ) : null}
                                </>
                            }
                        >
                            <Steps funnel={current} report={report} />
                            {report.from > report.scope.from ? (
                                <Text muted className="panel-note">
                                    {ta("funnelsCover", {
                                        day: bucketText(report.from, "day", td),
                                    })}
                                </Text>
                            ) : null}
                            {(report.dayOnlyVisitors ?? 0) > 0 ? (
                                <Text muted className="panel-note">
                                    {ta("dayOnlyWithinADay")}
                                </Text>
                            ) : null}
                            <Text muted className="panel-note">
                                {ta("stepWithheld")}
                            </Text>
                        </Panel>
                    ) : null}
                </>
            )}

            {/* The question before a delete. It cannot be dismissed by a press
          outside, and focus starts on the answer that keeps the funnel. */}
            <AlertDialog
                isOpen={doomed !== null}
                onOpenChange={(open) => {
                    if (!open) setDoomed(null);
                }}
                title={ta("deleteFunnelTitle")}
                confirmLabel={ta("deleteFunnel")}
                cancelLabel={ta("keepIt")}
                onConfirm={() => {
                    if (doomed)
                        void submit({ intent: "delete", funnelId: doomed.id }, { method: "post" });
                }}
            >
                {doomed ? ta("deleteFunnelConfirm", { name: doomed.name }) : null}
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

    const [funnelsResponse, goals] = await Promise.all([
        apiFetch(`${context.apiBase}/funnels`, {}, request),
        loadGoals(context, request),
    ]);
    ensureOk("Funnels", funnelsResponse);
    const funnels = ((await funnelsResponse.json()) as { funnels: Funnel[] }).funnels;

    const asked = url.searchParams.get("funnel");
    const chosen = funnels.find((funnel) => funnel.id === asked)?.id ?? funnels[0]?.id ?? null;
    let report: FunnelReport | null = null;
    if (chosen) {
        const response = await apiFetch(
            `${context.apiBase}/funnels/report?funnel=${encodeURIComponent(chosen)}&${apiQuery(scope)}`,
            {},
            request,
        );
        ensureOk("FunnelReport", response);
        report = (await response.json()) as FunnelReport;
    }

    return { context, scope, bounds, goals, funnels, chosen, report };
}

// The one thing this page sends: a delete, from a funnel's menu. Adding and
// changing are sent by their own pages (funnel-new.tsx, funnel-edit.tsx).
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
    const funnelId = encodeURIComponent(String(form.get("funnelId") ?? ""));
    // Who may delete a funnel is the API's to say, never the form's.
    const response = await apiFetch(
        `/api/projects/${id}/funnels/${funnelId}`,
        { method: "DELETE" },
        request,
    );
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? (await pageT(request, "analyses"))("couldNotSave") };
    }
    // Back to the range the delete was asked from. The funnel that was chosen
    // is the one just deleted, so the address no longer asks for it.
    return redirect(
        projectHref(id, "funnels") + withoutParam(new URL(request.url).search, "funnel"),
    );
}

export default function FunnelsRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return <FunnelsView {...data} error={result && "error" in result ? result.error : null} />;
}
