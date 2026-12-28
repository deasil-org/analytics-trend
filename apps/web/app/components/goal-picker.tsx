import { Button, Select } from "deasil-components";
import { useEffect, useRef, useState } from "react";
import type { Goal } from "../lib/goals.ts";
import { scopeParams, type Scope } from "../lib/scope.ts";
import { useT } from "../i18n/react.tsx";

/**
 * The goal a report converts on. A plain GET
 * form, so the choice works before the page hydrates and lands in the URL,
 * where it survives a reload and can be shared. `extra` is the page's own
 * choices (its tab, its grouping), kept as they are.
 */
export function GoalPicker({
    goals,
    goal,
    scope,
    extra,
    createHref,
}: {
    goals: Goal[];
    goal: string | null;
    scope: Scope;
    extra: Record<string, string>;
    // Where to make one, for those who may; null for those who may not.
    createHref: string | null;
}) {
    // The choice applies on change once the script runs; Apply is only for a
    // page whose script has not loaded, and the server always renders it.
    const [interactive, setInteractive] = useState(false);
    const ta = useT("analyses");
    const form = useRef<HTMLFormElement>(null);
    useEffect(() => setInteractive(true), []);

    if (goals.length === 0) {
        return (
            <p className="event-picker muted">
                {ta("noGoalsYet")}
                {createHref ? (
                    <>
                        {" · "}
                        <a href={createHref}>{ta("createOne")}</a>
                    </>
                ) : null}
            </p>
        );
    }
    return (
        <form method="get" className="event-picker" ref={form}>
            {[...scopeParams(scope)].map(([name, value], index) => (
                <input key={`${name}-${index}`} type="hidden" name={name} value={value} />
            ))}
            {Object.entries(extra)
                .filter(([name]) => name !== "goal")
                .map(([name, value]) => (
                    <input key={name} type="hidden" name={name} value={value} />
                ))}
            <Select
                label={ta("goal")}
                name="goal"
                emptyOption={ta("noGoal")}
                defaultSelectedKey={goal ?? null}
                items={goals.map((each) => ({ id: each.id, label: each.name }))}
                // Sent once the select behind the list holds the choice.
                onSelectionChange={() => setTimeout(() => form.current?.requestSubmit(), 0)}
            />
            {interactive ? null : (
                <Button type="submit" variant="outlined" size="sm">
                    {ta("apply")}
                </Button>
            )}
        </form>
    );
}
