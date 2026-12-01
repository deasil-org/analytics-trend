import { FormMessage, Text } from "deasil-components";
import { redirect, useActionData, useLoaderData } from "react-router";
import { GoalForm } from "../components/goal-form.tsx";
import { ItemHeader, ItemPage } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { pageT } from "../i18n/page-locale.server.ts";
import { useT, type MetaArgs, metaT } from "../i18n/react.tsx";
import { apiFetch } from "../lib/api.ts";
import { projectHref, roleLabel, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { canChangeGoals, goalRuleBody } from "../lib/goals.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    return privateMeta(metaT(matches, "analyses").t("newGoal"));
}

/**
 * The page that adds a goal: the way back to Goals,
 * then the form and nothing else. `back` is Goals at the range and filters the
 * person came from, which Cancel and the save both return to.
 */
export function NewGoalView({
    context,
    back,
    error,
}: {
    context: ProjectContext;
    back: string;
    error: string | null;
}) {
    const ta = useT("analyses");
    const td = useT("dashboard");
    const title = ta("newGoal");
    return (
        <Shell context={context} current={{ project: context.project, section: "goals" }}>
            <ItemPage>
                <ItemHeader back={{ href: back, label: ta("backToGoals") }} title={title} />
                {canChangeGoals(context) ? (
                    <>
                        {error ? <FormMessage tone="danger" title={error} /> : null}
                        <GoalForm context={context} goal={null} title={title} cancelHref={back} />
                    </>
                ) : (
                    // Said plainly rather than offering a form the API would refuse.
                    <Text>
                        {ta("roleCannotChange", {
                            account: context.me.account.name,
                            role: roleLabel(context.me.account.role, td),
                        })}
                    </Text>
                )}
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
        back: projectHref(context.project.id, "goals") + new URL(request.url).search,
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
    // Who may add a goal is the API's to say, never the form's.
    const response = await apiFetch(
        `/api/projects/${id}/goals`,
        {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(goalRuleBody(await request.formData())),
        },
        request,
    );
    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        return { error: body.error ?? (await pageT(request, "analyses"))("couldNotSave") };
    }
    return redirect(projectHref(id, "goals") + new URL(request.url).search);
}

export default function NewGoalRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <NewGoalView
            context={data.context}
            back={data.back}
            error={result && "error" in result ? result.error : null}
        />
    );
}
