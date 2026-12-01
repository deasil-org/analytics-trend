import { FormMessage, Text } from "deasil-components";
import { redirect, useActionData, useLoaderData } from "react-router";
import { GoalForm } from "../components/goal-form.tsx";
import { ItemHeader, ItemPage } from "../components/item-page.tsx";
import { Shell } from "../components/shell.tsx";
import { loadMessages } from "../i18n/messages.server.ts";
import { pageT } from "../i18n/page-locale.server.ts";
import { useT, type MetaArgs, metaT } from "../i18n/react.tsx";
import { apiFetch, ensureOk } from "../lib/api.ts";
import { projectHref, roleLabel, type ProjectContext } from "../lib/dashboard.ts";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { canChangeGoals, goalRuleBody, goalRuleText, type Goal } from "../lib/goals.ts";
import { privateMeta } from "../lib/seo.ts";

export function meta({ matches = [] }: MetaArgs = {}) {
    // The page, not the goal: a title is no place for a customer's own names.
    return privateMeta(metaT(matches, "analyses").t("editGoal"));
}

/**
 * The page that changes a goal: the way back to
 * Goals, the goal's name and what it counts now, then the form filled in.
 */
export function EditGoalView({
    context,
    goal,
    back,
    error,
}: {
    context: ProjectContext;
    goal: Goal;
    back: string;
    error: string | null;
}) {
    const ta = useT("analyses");
    const td = useT("dashboard");
    const title = ta("changeNamed", { name: goal.name });
    return (
        <Shell context={context} current={{ project: context.project, section: "goals" }}>
            <ItemPage>
                <ItemHeader
                    back={{ href: back, label: ta("backToGoals") }}
                    title={title}
                    description={goalRuleText(goal, ta)}
                />
                {canChangeGoals(context) ? (
                    <>
                        {error ? <FormMessage tone="danger" title={error} /> : null}
                        <GoalForm
                            key={goal.id}
                            context={context}
                            goal={goal}
                            title={title}
                            cancelHref={back}
                        />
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
    params: { projectId?: string; goalId?: string };
}) {
    const context = await loadProjectContext(request, params.projectId);
    const response = await apiFetch(`${context.apiBase}/goals`, {}, request);
    ensureOk("Goals", response);
    const goal = ((await response.json()) as { goals: Goal[] }).goals.find(
        (each) => each.id === params.goalId,
    );
    // A goal deleted since, or one of another project's: there is no page for it.
    if (!goal) throw new Response(null, { status: 404 });
    return {
        context,
        goal,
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
    params: { projectId?: string; goalId?: string };
}) {
    const id = params.projectId ?? "";
    // Who may change a goal is the API's to say, never the form's.
    const response = await apiFetch(
        `/api/projects/${id}/goals/${encodeURIComponent(params.goalId ?? "")}`,
        {
            method: "PATCH",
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

export default function EditGoalRoute() {
    const data = useLoaderData<typeof loader>();
    const result = useActionData<typeof action>();
    return (
        <EditGoalView
            context={data.context}
            goal={data.goal}
            back={data.back}
            error={result && "error" in result ? result.error : null}
        />
    );
}
