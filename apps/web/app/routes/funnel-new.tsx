import { redirect, useActionData, useLoaderData } from "react-router";
import { FunnelPageBody } from "../components/funnel-form.tsx";
import { ItemHeader, ItemPage } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { pageT } from "../i18n/page-locale.server.ts";
import { useT, type MetaArgs, metaT } from "../i18n/react.tsx";
import { apiFetch } from "../lib/api.ts";
import { projectHref, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { funnelBody, withParam } from "../lib/funnels.ts";
import type { Goal } from "../lib/goals.ts";
import { loadGoals } from "../lib/goals.server.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "analyses").t("newFunnel"));
}

/**
 * The page that adds a funnel: the way back to
 * Funnels, then the form and nothing else.
 */
export function NewFunnelView({
    context,
    goals,
    back,
    error,
}: {
    context: ProjectContext;
    goals: Goal[];
    back: string;
    error: string | null;
}) {
    const ta = useT("analyses");
    const title = ta("newFunnel");
    return (
        <Shell context={context} current={{ project: context.project, section: "funnels" }}>
            <ItemPage>
                <ItemHeader back={{ href: back, label: ta("backToFunnels") }} title={title} />
                <FunnelPageBody
                    context={context}
                    goals={goals}
                    funnel={null}
                    title={title}
                    back={back}
                    error={error}
                />
            </ItemPage>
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
    return {
        context,
        goals: await loadGoals(context, request),
        back: projectHref(context.project.id, "funnels") + new URL(request.url).search,
        // The root sends the analyses' words to the report screens only.
        messages: loadMessages(context.me.locale, ["analyses"]),
    };
}

export async function action({
    request,
    params,
}: {
    request: Request;
    params: { projectId?: string };
}) {
    const id = params.projectId ?? "";
    // Who may add a funnel is the API's to say, never the form's.
    const response = await apiFetch(
        `/api/projects/${id}/funnels`,
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(funnelBody(await request.formData())),
        },
        request,
    );
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? (await pageT(request, "analyses"))("couldNotSave") };
    }
    // Back to Funnels at the range it came from, with the new funnel the one shown.
    const created = (await response.json().catch(() => ({}))) as { id?: string };
    const search = new URL(request.url).search;
    return redirect(
        projectHref(id, "funnels") +
            (created.id ? withParam(search, "funnel", created.id) : search),
    );
}

export default function NewFunnelRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <NewFunnelView
            context={data.context}
            goals={data.goals}
            back={data.back}
            error={result && "error" in result ? result.error : null}
        />
    );
}
