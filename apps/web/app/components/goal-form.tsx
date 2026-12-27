import {
    Button,
    Fieldset,
    FormActions,
    LinkButton,
    Radio,
    RadioGroup,
    Select,
    Text,
    TextField,
} from "deasil-components";
import { REVENUE_CURRENCIES } from "../../../api/src/product-limits.ts";
import { useT } from "../i18n/react.tsx";
import type { ProjectContext } from "../lib/dashboard.ts";
import type { Goal } from "../lib/goals.ts";
import { RouteForm } from "./item-page.tsx";

/**
 * The form that makes a goal or changes one, on
 * a page of its own. A website's goal is an event or a page, an app's an event
 * or a screen, and an extension's an event.
 *
 * Every kind's fields are in the markup, and a stylesheet rule on the checked
 * radio shows only the chosen kind's (`.goal-fields`, app.css), so the switch
 * happens the instant the radio does and needs no script of ours. The action
 * sends only the chosen kind's fields (`goalRuleBody`).
 */
export function GoalForm({
    context,
    goal,
    title,
    cancelHref,
}: {
    context: ProjectContext;
    goal: Goal | null;
    title: string;
    cancelHref: string;
}) {
    const ta = useT("analyses");
    const td = useT("dashboard");
    const web = context.project.kind === "web";
    const app = context.project.kind === "app";
    const kind =
        goal?.kind === "page" && web ? "page" : goal?.kind === "screen" && app ? "screen" : "event";
    return (
        <RouteForm className="goal-fields" aria-label={title}>
            <TextField
                label={ta("name")}
                name="name"
                isRequired
                maxLength={60}
                defaultValue={goal?.name ?? ""}
                autoComplete="off"
            />
            <RadioGroup label={ta("counts")} name="kind" defaultValue={kind}>
                <Radio value="event">{ta("anEvent")}</Radio>
                {web ? <Radio value="page">{ta("aPage")}</Radio> : null}
                {app ? <Radio value="screen">{ta("aScreen")}</Radio> : null}
            </RadioGroup>
            <div className="goal-event-fields">
                <TextField
                    className="identifier-field"
                    label={ta("eventName")}
                    name="eventName"
                    defaultValue={goal?.eventName ?? ""}
                    description={ta("eventHint")}
                    autoComplete="off"
                />
                <div className="goal-pair">
                    <TextField
                        className="identifier-field"
                        label={ta("property")}
                        name="propertyKey"
                        defaultValue={goal?.propertyKey ?? ""}
                        autoComplete="off"
                    />
                    <TextField
                        label={ta("value")}
                        name="propertyValue"
                        defaultValue={goal?.propertyValue ?? ""}
                        autoComplete="off"
                    />
                </div>
                {/* Revenue: optional, one currency. */}
                <Fieldset legend={td("revenue")} description={ta("revenueHint")}>
                    <div className="goal-pair">
                        <TextField
                            className="identifier-field"
                            label={ta("revenueProperty")}
                            name="revenueKey"
                            defaultValue={goal?.revenueKey ?? ""}
                            autoComplete="off"
                        />
                        <Select
                            label={ta("currency")}
                            name="revenueCurrency"
                            emptyOption={ta("none")}
                            defaultSelectedKey={goal?.revenueCurrency ?? null}
                            items={REVENUE_CURRENCIES.map((currency) => ({
                                id: currency,
                                label: currency,
                            }))}
                        />
                    </div>
                </Fieldset>
            </div>
            {web ? (
                <div className="goal-page-fields">
                    <TextField
                        className="identifier-field"
                        label={ta("page")}
                        name="path"
                        defaultValue={goal?.path ?? ""}
                        description={ta("pageHint")}
                        autoComplete="off"
                    />
                </div>
            ) : null}
            {app ? (
                <div className="goal-screen-fields">
                    <TextField
                        className="identifier-field"
                        label={ta("screen")}
                        name="screen"
                        defaultValue={goal?.screen ?? ""}
                        description={ta("screenHint")}
                        autoComplete="off"
                    />
                </div>
            ) : null}
            <Text muted size="sm">
                {goal ? ta("restartsHistory") : ta("countedFromLast90")}
            </Text>
            <FormActions>
                <Button type="submit">{goal ? ta("saveGoal") : ta("addGoal")}</Button>
                <LinkButton variant="outlined" href={cancelHref}>
                    {td("cancel")}
                </LinkButton>
            </FormActions>
        </RouteForm>
    );
}
