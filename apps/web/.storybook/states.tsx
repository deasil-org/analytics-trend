import { useLayoutEffect, useRef } from "react";

// React Aria reports interaction as data attributes (data-hovered,
// data-focus-visible, data-pressed …) and the stylesheets key on them, so a
// state can be shown without anyone hovering or tabbing: the real component is
// rendered, then the attribute is set on its element, as React Aria would.
// React leaves an attribute it did not render alone, so it stays until the
// pointer actually passes over the element.

export type State =
    | "hovered"
    | "focus-visible"
    | "focused"
    | "pressed"
    | "disabled"
    | "invalid"
    | "selected"
    | "current"
    | "indeterminate";

export type StateCase = {
    /** What the cell is called, such as `data-hovered`. */
    name: string;
    /** The attributes to set, without the data- prefix. */
    force?: State[];
    /** The element to set them on, inside the cell; its first element by default. */
    target?: string;
    children: React.ReactNode;
};

function Forced({ force = [], target, children }: Omit<StateCase, "name">) {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const root = ref.current;
        if (!root) return;
        const elements = target
            ? [...root.querySelectorAll(target)]
            : [root.firstElementChild].filter(Boolean);
        for (const element of elements) {
            for (const state of force) element!.setAttribute(`data-${state}`, "true");
        }
    });
    return <div ref={ref}>{children}</div>;
}

/** A row of the same component, one cell per state, each named. */
export function States({ cases }: { cases: StateCase[] }) {
    return (
        <div className="sb-states">
            {cases.map(({ name, ...rest }) => (
                <div key={name} className="sb-state">
                    <p className="sb-state-name">{name}</p>
                    <Forced {...rest} />
                </div>
            ))}
        </div>
    );
}

/** Stacked sections, each with a heading, for a story that shows several groups. */
export function Stack({ children }: { children: React.ReactNode }) {
    return <div className="sb-stack">{children}</div>;
}
