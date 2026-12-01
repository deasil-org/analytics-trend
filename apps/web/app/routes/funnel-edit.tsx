import { redirect, useActionData, useLoaderData } from "react-router";
import { FunnelPageBody } from "../components/funnel-form.tsx";
import { ItemHeader, ItemPage } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { pageT } from "../i18n/page-locale.server.ts";
import { useT, type MetaArgs, metaT } from "../i18n/react.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { funnelBody, withParam, type Funnel } from "../lib/funnels.ts";
import type { Goal } from "../lib/goals.ts";
import { loadGoals } from "../lib/goals.server.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    // The page, not the funnel: a title is no place for a customer's own names.
    return privateMeta(metaT(matches, "analyses").t("editFunnel"));
}

/**
 * The page that changes a funnel: the way back to
 * it on Funnels, its name, then the form filled in.
 */
export function EditFunnelView({
    context,
    goals,
    funnel,
    back,
    error,
}: {
    context: ProjectContext;
    goals: Goal[];
    funnel: Funnel;
    back: string;
    error: string | null;
}) {
    const ta = useT("analyses");
    const title = ta("changeNamed", { name: funnel.name });
    return (
        <Shell context={context} current={{ project: context.project, section: "funnels" }}>
            <ItemPage>
                <ItemHeader back={{ href: back, label: ta("backToFunnels") }} title={title} />
                <FunnelPageBody
                    context={context}
                    goals={goals}
                    funnel={funnel}
                    title={title}
                    back={back}
                    error={error}
                />
            </ItemPage>
        </Shell>
    );
}

// Funnels at the range the person came from, with this funnel the one shown.
const backTo = (projectId: string, funnelId: string, request: Request) =>
    projectHref(projectId, "funnels") + withParam(new URL(request.url).search, "funnel", funnelId);

export async function loader({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string; funnelId?: string };
}) {
    const context = await loadProjectContext(request, params.projectId);
    const [response, goals] = await Promise.all([
        apiFetch(`${context.apiBase}/funnels`, {}, request),
        loadGoals(context, request),
    ]);
    ensureOk("Funnels", response);
    const funnel = ((await response.json()) as { funnels: Funnel[] }).funnels.find(
        (each) => each.id === params.funnelId,
    );
    // A funnel deleted since, or one of another project's: there is no page for it.
    if (!funnel) throw new Response(null, { status: 404 });
    return {
        context,
        goals,
        funnel,
        back: backTo(context.project.id, funnel.id, request),
        // The root sends the analyses' words to the report screens only.
        messages: loadMessages(context.me.locale, ["analyses"]),
    };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string; funnelId?: string };
}) {
    const id = params.projectId ?? "";
    const funnelId = params.funnelId ?? "";
    // Who may change a funnel is the API's to say, never the form's.
    const response = await apiFetch(
        `/api/projects/${id}/funnels/${encodeURIComponent(funnelId)}`,
        {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(funnelBody(await request.formData())),
        },
        request,
    );
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? (await pageT(request, "analyses"))("couldNotSave") };
    }
    return redirect(backTo(id, funnelId, request));
}

export default function EditFunnelRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <EditFunnelView
            context={data.context}
            goals={data.goals}
            funnel={data.funnel}
            back={data.back}
            error={result && "error" in result ? result.error : null}
        />
    );
}
