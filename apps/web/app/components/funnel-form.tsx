import {
    Button,
    EmptyState,
    Fieldset,
    FormActions,
    FormMessage,
    LinkButton,
    Select,
    Text,
    TextField,
} from "deasil-components";
import { MAX_FUNNEL_STEPS } from "../../../api/src/product-limits.ts";
import { useT } from "../i18n/react.tsx";
import { projectHref, roleLabel, type ProjectContext } from "../lib/dashboard.ts";
import { WINDOWS, type Funnel } from "../lib/funnels.ts";
import { canChangeGoals, type Goal } from "../lib/goals.ts";
import { RouteForm } from "./item-page.tsx";

/**
 * The form that makes a funnel or changes one,
 * on a page of its own: a name, up to eight steps in order, each one of the
 * project's goals, and how long after the first step the others still count.
 * A step left at "None" is left out when the form is sent (`funnelBody`).
 */
export function FunnelForm({
    goals,
    funnel,
    title,
    cancelHref,
}: {
    goals: Goal[];
    funnel: Funnel | null;
    title: string;
    cancelHref: string;
}) {
    const ta = useT("analyses");
    const td = useT("dashboard");
    const choices = goals.map((goal) => ({ id: goal.id, label: goal.name }));
    return (
        <RouteForm aria-label={title}>
            <TextField
                label={ta("name")}
                name="name"
                isRequired
                maxLength={60}
                defaultValue={funnel?.name ?? ""}
                autoComplete="off"
            />
            <Fieldset legend={ta("steps")} description={ta("funnelStepsHint")}>
                {/* Two across where there is room: eight dropdowns one under another
            made the form longer than the report it describes. They read in
            order, left to right and then down. */}
                <div className="funnel-steps-fields">
                    {Array.from({ length: MAX_FUNNEL_STEPS }, (_, index) => (
                        <Select
                            key={index}
                            label={ta("stepNumber", { number: index + 1 })}
                            name="step"
                            emptyOption={ta("none")}
                            defaultSelectedKey={funnel?.goalIds[index] ?? null}
                            items={choices}
                        />
                    ))}
                </div>
            </Fieldset>
            <Select
                label={ta("within")}
                name="window"
                defaultSelectedKey={funnel?.window ?? "1d"}
                description={ta("windowHint")}
                items={WINDOWS.map(([value, words]) => ({ id: value, label: ta(words) }))}
            />
            <FormActions>
                <Button type="submit">{funnel ? ta("saveFunnel") : ta("addFunnel")}</Button>
                <LinkButton variant="outlined" href={cancelHref}>
                    {td("cancel")}
                </LinkButton>
            </FormActions>
        </RouteForm>
    );
}

/**
 * What a funnel's page holds under its header: the form, or why there is none.
 * A role that may not change funnels is told so, and a project with no goals
 * is told a funnel is built from them, each in place of a form the API would
 * refuse.
 */
export function FunnelPageBody({
    context,
    goals,
    funnel,
    title,
    back,
    error,
}: {
    context: ProjectContext;
    goals: Goal[];
    funnel: Funnel | null;
    title: string;
    back: string;
    error: string | null;
}) {
    const ta = useT("analyses");
    const td = useT("dashboard");
    if (!canChangeGoals(context)) {
        return (
            <Text>
                {ta("roleCannotChange", {
                    account: context.me.account.name,
                    role: roleLabel(context.me.account.role, td),
                })}
            </Text>
        );
    }
    if (goals.length === 0) {
        return (
            <EmptyState
                title={ta("funnelsFromGoals")}
                description={ta("funnelLeadNoGoals")}
                action={
                    <LinkButton href={`${projectHref(context.project.id, "goals")}/new`}>
                        {ta("addAGoal")}
                    </LinkButton>
                }
            />
        );
    }
    return (
        <>
            {error ? <FormMessage tone="danger" title={error} /> : null}
            <FunnelForm
                key={funnel?.id ?? "new"}
                goals={goals}
                funnel={funnel}
                title={title}
                cancelHref={back}
            />
        </>
    );
}
