import { useId, useMemo, useRef, useState } from "react";
import { formatPercent } from "../i18n/format.ts";
import { useLocale, useT } from "../i18n/react.tsx";
import {
    ofStart,
    ROWS_DEFAULT,
    type FlowView,
    type Journey,
    type JourneyMode,
} from "../lib/journeys.ts";
import { BAR_WIDTH, layoutFlow, type FlowNode } from "./sankey-layout.ts";

// A journey as a flow: Bars or Cards from one layout.
// Selecting a step is a link, so the path narrows with or without script; its
// path stays solid and the rest fades. Pointing at a step previews the same.
// One hue: a journey holds more steps than any palette has colours, and each
// step says what it is in text, so nothing rests on colour.

const WIDTH = 960;
const PAD = 8;
// About this many pixels a character of the 12px name takes, and the room
// the share beside it needs: a name is cut to what its card can hold.
const CHAR = 6.8;
const SHARE_ROOM = 38;

function short(label: string, room: number): string {
    const most = Math.max(4, Math.floor(room / CHAR));
    return label.length > most ? `${label.slice(0, most - 1)}…` : label;
}

export function Sankey({
    journey,
    mode = "entry",
    view = "bars",
    title,
    nodeHref,
    rows,
    headers,
}: {
    journey: Journey;
    mode?: JourneyMode;
    view?: FlowView;
    title: string;
    nodeHref: (column: number, step: string) => string;
    /** How many steps each column names, for what Other's tooltip says it holds. */
    rows?: number;
    /** The step headers, drawn over their own columns, with + and −. */
    headers?: Omit<FlowHeadersProps, "columns">;
}) {
    const locale = useLocale();
    const t = useT("dashboard");
    // An id that is safe inside url(#…): React's own may hold colons.
    const hatch = `flow-hatch-${useId().replace(/[^A-Za-z0-9_-]/g, "")}`;
    const { nodes, bands, height, labelWidth, columnX, nodeWidth } = useMemo(
        () => layoutFlow(journey, { mode, view, width: WIDTH }, t),
        [journey, mode, view, t],
    );
    const [hovered, setHovered] = useState<string | null>(null);
    // React types an <a> as HTML even inside an <svg>; all this needs is focus.
    const links = useRef(new Map<string, { focus(): void }>());
    const start = journey.visits ?? 0;
    // "1,567 visits", in the page's language and its plural.
    const count = (visits: number) => t("flowVisitCount", { count: visits });
    // The share of the step before a step's column: the column before it, or,
    // read backwards, the one after it.
    const previousOf = (column: number) =>
        journey.columns.find((each) => each.index === (mode === "before" ? column + 1 : column - 1))
            ?.total ?? null;
    const ofPrevious = (node: FlowNode) => {
        const previous = previousOf(node.column);
        return previous
            ? `, ${t("ofPreviousStep", { percent: formatPercent(locale, node.visits / previous) })}`
            : "";
    };
    // Each header over its own column: where the column starts, as wide as
    // the space to the next one, or the last column's step and label.
    const span = view === "bars" ? BAR_WIDTH + 4 + labelWidth : nodeWidth;
    const headerColumns = columnX.map((x, index) => ({
        left: ((x + PAD) / (WIDTH + 2 * PAD)) * 100,
        width:
            (((index < columnX.length - 1 ? columnX[index + 1]! - x - 6 : span) as number) /
                (WIDTH + 2 * PAD)) *
            100,
    }));

    // The path: every chosen step, and the one pointed at.
    const active = new Set(nodes.filter((node) => node.chosen).map((node) => node.key));
    if (hovered) active.add(hovered);
    const lit = (band: (typeof bands)[number]) => active.has(band.from) || active.has(band.to);
    const litNodes = new Set([
        ...active,
        ...bands.filter(lit).flatMap((band) => [band.from, band.to]),
    ]);
    const focusing = active.size > 0;

    // Arrow keys move between the steps that are links: up and down within a
    // column, left and right to the nearest step of the next column over.
    const selectable = nodes.filter((node) => node.kind === "step");
    function move(from: FlowNode, key: string): boolean {
        const same = selectable.filter((node) => node.column === from.column);
        let target: FlowNode | undefined;
        if (key === "ArrowDown") target = same[same.indexOf(from) + 1];
        if (key === "ArrowUp") target = same[same.indexOf(from) - 1];
        if (key === "ArrowRight" || key === "ArrowLeft") {
            const columns = [...new Set(selectable.map((node) => node.column))].sort(
                (a, b) => a - b,
            );
            const next = columns[columns.indexOf(from.column) + (key === "ArrowRight" ? 1 : -1)];
            target = selectable
                .filter((node) => node.column === next)
                .sort((a, b) => Math.abs(a.y - from.y) - Math.abs(b.y - from.y))[0];
        }
        if (target) links.current.get(target.key)?.focus();
        return Boolean(target);
    }

    function mark(node: FlowNode) {
        const faded = focusing && !litNodes.has(node.key);
        const state = {
            "data-faded": faded || undefined,
            "data-lit": (focusing && litNodes.has(node.key)) || undefined,
        };
        const fill =
            node.kind === "drop" ? "flow-drop" : node.kind === "other" ? "flow-other" : "flow-step";
        // Other's shape is hatched: its class sets no fill, so the pattern holds.
        const shape = node.kind === "other" ? "flow-hatched" : fill;
        const pattern = node.kind === "other" ? `url(#${hatch})` : undefined;
        const share = ofStart(node.visits, start, t);
        if (view === "bars") {
            const cardX = node.labelX;
            return (
                <g {...state}>
                    <rect
                        className={`flow-bar ${shape}`}
                        x={node.x}
                        y={node.y}
                        width={BAR_WIDTH}
                        height={Math.max(2, node.height)}
                        rx={2}
                        fill={pattern}
                        data-chosen={node.chosen || undefined}
                    />
                    <rect
                        className="flow-label"
                        x={cardX}
                        y={node.y}
                        width={labelWidth}
                        height={22}
                        rx={5}
                    />
                    <text className="flow-name" x={cardX + 8} y={node.y + 15} aria-hidden="true">
                        {short(node.label, labelWidth - 16 - SHARE_ROOM)}
                    </text>
                    <text
                        className="flow-share"
                        x={cardX + labelWidth - 8}
                        y={node.y + 15}
                        textAnchor="end"
                        aria-hidden="true"
                    >
                        {share.replace(" of start", "")}
                    </text>
                </g>
            );
        }
        return (
            <g {...state}>
                <rect
                    className={`flow-card ${shape}`}
                    x={node.x}
                    y={node.y}
                    width={node.width}
                    height={node.slot}
                    rx={8}
                    fill={pattern}
                    data-chosen={node.chosen || undefined}
                />
                <rect
                    className={`flow-edge ${fill}`}
                    x={node.x}
                    y={node.y}
                    width={4}
                    height={node.slot}
                    rx={2}
                />
                <text className="flow-name" x={node.x + 12} y={node.y + 15} aria-hidden="true">
                    {short(node.label, node.width - 20)}
                </text>
                <text className="flow-share" x={node.x + 12} y={node.y + 29} aria-hidden="true">
                    {share}
                </text>
            </g>
        );
    }

    return (
        <div className="flow" data-view={view}>
            {headers ? <FlowHeaders {...headers} columns={headerColumns} /> : null}
            <svg
                viewBox={`${-PAD} ${-PAD} ${WIDTH + 2 * PAD} ${height + 2 * PAD}`}
                role="group"
                aria-label={title}
            >
                <defs>
                    <pattern
                        id={hatch}
                        width="6"
                        height="6"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                    >
                        <rect className="flow-hatch-ground" width="6" height="6" />
                        <line className="flow-hatch-line" x1="0" y1="0" x2="0" y2="6" />
                    </pattern>
                </defs>
                {bands.map((band) => (
                    <path
                        key={band.key}
                        className="flow-band"
                        d={band.path}
                        strokeWidth={Math.max(1, band.width)}
                        data-other={band.other || undefined}
                        data-lit={(focusing && lit(band)) || undefined}
                        data-faded={(focusing && !lit(band)) || undefined}
                    />
                ))}
                {nodes.map((node) => {
                    const share = ofStart(node.visits, start, t);
                    if (node.kind !== "step" || node.step === null) {
                        // What the band holds, which neither name says: Other is the
                        // smaller steps and every step under the privacy floor.
                        const why =
                            node.kind === "other"
                                ? t("flowOtherWhy", { rows: rows ?? ROWS_DEFAULT })
                                : mode === "before"
                                  ? t("flowNoEarlierStepWhy")
                                  : t("flowDropOffWhy");
                        return (
                            <g
                                key={node.key}
                                role="img"
                                aria-label={`${node.label}, ${share}, ${count(node.visits)}`}
                            >
                                <title>{`${node.label}: ${count(node.visits)}, ${share}. ${why}`}</title>
                                {mark(node)}
                            </g>
                        );
                    }
                    return (
                        <a
                            key={node.key}
                            ref={(element) => {
                                if (element) links.current.set(node.key, element);
                                else links.current.delete(node.key);
                            }}
                            href={nodeHref(node.column, node.step)}
                            aria-label={`${node.step}, ${share}, ${count(node.visits)}`}
                            aria-current={node.chosen ? "true" : undefined}
                            onPointerEnter={() => setHovered(node.key)}
                            onPointerLeave={() => setHovered(null)}
                            onFocus={() => setHovered(node.key)}
                            onBlur={() => setHovered(null)}
                            onKeyDown={(event) => {
                                if (event.key.startsWith("Arrow") && move(node, event.key))
                                    event.preventDefault();
                            }}
                        >
                            <title>{`${node.step}: ${count(node.visits)}, ${share}${ofPrevious(node)}`}</title>
                            {mark(node)}
                        </a>
                    );
                })}
            </svg>
        </div>
    );
}

type FlowHeadersProps = {
    labels: string[];
    add?: { side: "start" | "end"; href: string };
    remove?: { side: "start" | "end"; href: string };
    /** Each header's place, in percent of the chart's width, from the layout. */
    columns?: { left: number; width: number }[];
};

// The step headers above the columns, with + to grow the journey at its far
// end and − to take the far step away. The far
// header holds both, so they sit over the column they change.
export function FlowHeaders({ labels, add, remove, columns }: FlowHeadersProps) {
    const t = useT("dashboard");
    const far = (add?.side ?? remove?.side) === "start" ? 0 : labels.length - 1;
    const controls = (
        <span className="flow-header-controls">
            {remove ? (
                <a
                    className="flow-remove"
                    href={remove.href}
                    aria-label={t("removeStep", { number: far + 1 })}
                >
                    −
                </a>
            ) : null}
            {add ? (
                <a
                    className="flow-add"
                    href={add.href}
                    aria-label={t(add.side === "end" ? "addStepAfter" : "addStepBefore")}
                >
                    +
                </a>
            ) : null}
        </span>
    );
    return (
        <div className="flow-headers" data-placed={columns ? "" : undefined}>
            <ol>
                {labels.map((label, index) => (
                    <li
                        key={label}
                        style={
                            columns?.[index]
                                ? {
                                      left: `${columns[index]!.left}%`,
                                      width: `${columns[index]!.width}%`,
                                  }
                                : undefined
                        }
                    >
                        <span className="flow-header-label">{label}</span>
                        {index === far && (add || remove) ? controls : null}
                    </li>
                ))}
            </ol>
        </div>
    );
}
