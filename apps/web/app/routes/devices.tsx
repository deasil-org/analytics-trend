import { TabLinks } from "deasil-components";
import { useT, metaT, type MetaArgs, type MessageKey } from "../i18n/react.tsx";
import { useLoaderData } from "react-router";
import { ReportView, UnrecordedNote, type Breakdown } from "../components/report.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { projectHref, type ProjectContext, type ProjectKind } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import {
    goalParams,
    goalQuery,
    chosenGoal,
    readGoalChart,
    type Goal,
    type GoalChart,
} from "../lib/goals.ts";
import { loadGoals } from "../lib/goals.server.ts";
import {
    apiQuery,
    boundsFor,
    readScope,
    valueLabel,
    withScope,
    type Scope,
    type ScopeBounds,
} from "../lib/scope.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "dashboard").t("sectionDevices"));
}

export type DeviceView = "browser" | "os" | "device";

const VIEWS: {
    view: DeviceView;
    label: MessageKey<"reports">;
    heading: MessageKey<"reports">;
    word: MessageKey<"reports">;
}[] = [
    { view: "browser", label: "browser", heading: "browsers", word: "wordBrowser" },
    { view: "os", label: "operatingSystem", heading: "operatingSystems", word: "wordSystem" },
    { view: "device", label: "deviceType", heading: "deviceTypes", word: "wordDeviceType" },
];

// A native app runs in no browser, so an App project opens on its systems.
const defaultView = (kind: ProjectKind): DeviceView => (kind === "app" ? "os" : "browser");

function readView(url: URL, kind: ProjectKind): DeviceView {
    const value = url.searchParams.get("view");
    return VIEWS.some((each) => each.view === value) ? (value as DeviceView) : defaultView(kind);
}

// The default view leaves `view` out of its links.
function viewParams(view: DeviceView, kind: ProjectKind): Record<string, string> {
    return view === defaultView(kind) ? {} : { view };
}

// Why a user has nothing recorded. For an app, a missing browser is the
// normal case, and a missing system is one its app did not declare.
function unrecorded(kind: ProjectKind, view: DeviceView): { what: string; why: string } {
    if (kind !== "app")
        return { what: "device", why: "they came before it was, or were sent from a server" };
    if (view === "browser")
        return { what: "browser", why: "a native app runs in no browser, and a server sends none" };
    return {
        what: "device",
        why: "their app declared none, they came before it was, or were sent from a server",
    };
}

/**
 * Browsers, operating systems and device types, each a full report. Families only, as they are stored: no versions, models or screens.
 */
export function DevicesView({
    context,
    scope,
    bounds,
    view,
    breakdown,
    goals = [],
    goal = null,
    browsers = true,
    goalChart = "rate",
}: {
    context: ProjectContext;
    scope: Scope;
    bounds: ScopeBounds;
    view: DeviceView;
    breakdown: Breakdown;
    goals?: Goal[];
    goal?: string | null;
    // Whether anyone in the range used a browser. False only for an App project
    // whose users all run a native app, which then gets no Browser tab.
    browsers?: boolean;
    goalChart?: GoalChart;
}) {
    const td = useT("dashboard");
    const tr = useT("reports");
    const tabs = VIEWS.filter((each) => each.view !== "browser" || browsers || view === "browser");
    const current = VIEWS.find((each) => each.view === view)!;
    const path = projectHref(context.project.id, "devices");
    const kind = context.project.kind;
    const own = (each: DeviceView) => ({
        ...viewParams(each, kind),
        ...goalParams(goal, goalChart),
    });

    return (
        <ReportView
            context={context}
            scope={scope}
            bounds={bounds}
            section="devices"
            title={td("sectionDevices")}
            extra={own(view)}
            breakdown={breakdown}
            goals={goals}
            goalChart={goalChart}
            table={{
                heading: tr(current.heading),
                nameHeading: tr(current.label),
                labelOf: (value) => valueLabel({ dimension: view, value }, td),
                filter: view,
                filterWord: tr(current.word),
            }}
            tabs={
                <TabLinks
                    label={tr("deviceReports")}
                    items={tabs.map((each) => ({
                        href: withScope(path, scope, own(each.view)),
                        label: tr(each.label),
                        current: each.view === view,
                    }))}
                />
            }
            notes={
                <UnrecordedNote
                    count={breakdown.unrecorded}
                    kind={kind}
                    {...unrecorded(kind, view)}
                />
            }
        />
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
    const view = readView(url, context.project.kind);
    const goals = await loadGoals(context, request);
    const goal = chosenGoal(url, goals);

    const response = await apiFetch(
        `${context.apiBase}/breakdown?dimension=${view}&${apiQuery(scope)}${goalQuery(goal)}`,
        {},
        request,
    );
    ensureOk("Devices", response);

    const breakdown = (await response.json()) as Breakdown;

    // An App project's users may all run a native app, with no browser: asked
    // once, without the goal, so the Browser tab is offered only when it has
    // something in it. A failed answer keeps the tab rather than the page.
    let browsers = true;
    if (context.project.kind === "app" && view !== "browser") {
        const answer = await apiFetch(
            `${context.apiBase}/breakdown?dimension=browser&${apiQuery(scope)}`,
            {},
            request,
        ).catch(() => null);
        if (answer?.ok) browsers = ((await answer.json()) as Breakdown).rows.length > 0;
    }

    return {
        context,
        scope,
        bounds,
        view,
        breakdown,
        goals,
        goal,
        browsers,
        goalChart: readGoalChart(url),
    };
}

export default function DevicesRoute() {
    return <DevicesView {...useLoaderData<typeof loader>()} />;
}
