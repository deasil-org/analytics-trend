import type { Translator } from "../i18n/react.tsx";
import type { FlowView, Journey, JourneyMode } from "../lib/journeys.ts";

// Where a journey's steps and bands go: one engine for
// both views. Steps are as tall as their visits on one scale shared by every
// column, so a band is as wide as the visits it carries. Each step is given
// at least its label's room, and a column that needs more makes the chart
// taller: labels never overlap. Pure, so it is tested without a browser.

export const BAR_WIDTH = 14;
export const LABEL_ROOM = { bars: 24, cards: 36 } as const;
// A Bars label card: at most this wide, and always to the right of its bar,
// narrowing at depth so it never reaches the next column.
export const LABEL_MAX_WIDTH = 150;
const LABEL_GAP = 4;
const GAP = 8;
// Cards give a name more room than a Bars label: 60% of the pitch.
const CARD_SHARE = 0.6;
const DEFAULT_HEIGHT = 360;

export type FlowKind = "step" | "other" | "drop";
export type FlowNode = {
    key: string;
    column: number;
    /** null for Other and Drop-off. */
    step: string | null;
    kind: FlowKind;
    label: string;
    visits: number;
    /** Of the start: the anchor column's visits. */
    share: number;
    chosen: boolean;
    x: number;
    y: number;
    /** Where its Bars label card starts. */
    labelX: number;
    /** As tall as its visits. */
    height: number;
    /** The room it takes in its column: at least its label's. */
    slot: number;
    width: number;
};
export type FlowBand = {
    key: string;
    from: string;
    to: string;
    visits: number;
    width: number;
    path: string;
    other: boolean;
};

export function nodeKey(
    column: number,
    step: string | null,
    kind: FlowKind = step === null ? "other" : "step",
): string {
    return `${column}:${kind === "drop" ? "(drop)" : (step ?? "(other)")}`;
}

type Item = { step: string | null; kind: FlowKind; label: string; visits: number; chosen: boolean };

export function layoutFlow(
    journey: Journey,
    options: { mode: JourneyMode; view: FlowView; width: number; minHeight?: number },
    t: Translator<"dashboard">,
): {
    nodes: FlowNode[];
    bands: FlowBand[];
    height: number;
    nodeWidth: number;
    columnX: number[];
    labelWidth: number;
} {
    const start = journey.visits ?? 0;
    const count = journey.columns.length;
    if (start <= 0 || count === 0) {
        return {
            nodes: [],
            bands: [],
            height: options.minHeight ?? DEFAULT_HEIGHT,
            nodeWidth: BAR_WIDTH,
            columnX: [],
            labelWidth: LABEL_MAX_WIDTH,
        };
    }

    const before = options.mode === "before";
    // Drop-off for a column: the visits that ended at the column before it, or,
    // read backwards, the visits the column after it began, which had no step
    // here: "No earlier step".
    const dropFor = (index: number) => {
        const source = journey.columns.find(
            (column) => column.index === (before ? index + 1 : index - 1),
        );
        return source?.ended.visits ?? 0;
    };
    const columns: Item[][] = journey.columns.map((column) => {
        const items: Item[] = column.steps
            .filter((node) => node.visits)
            .map((node) => ({
                step: node.step,
                kind: "step" as const,
                label: node.step,
                visits: node.visits!,
                chosen: node.chosen,
            }));
        if (column.other.visits)
            items.push({
                step: null,
                kind: "other",
                label: t("flowOther"),
                visits: column.other.visits,
                chosen: false,
            });
        const drop = dropFor(column.index);
        if (drop)
            items.push({
                step: null,
                kind: "drop",
                label: before ? t("flowNoEarlierStep") : t("flowDropOff"),
                visits: drop,
                chosen: false,
            });
        return items;
    });

    const room = LABEL_ROOM[options.view];
    const target = options.minHeight ?? DEFAULT_HEIGHT;
    // One scale for every column: the fullest column fills the target height.
    const scale = Math.min(
        ...columns
            .filter((items) => items.length > 0)
            .map(
                (items) =>
                    Math.max(0.01, target - (items.length - 1) * GAP) /
                    items.reduce((sum, item) => sum + item.visits, 0),
            ),
    );

    // Bars: every label card sits right of its bar, so the last column keeps
    // room for one at the right edge, and a card is as wide as the space to
    // the next bar allows (labelWidth <= pitch - bar - two gaps). Cards: a card
    // is 60% of the pitch, and the last card ends at the right edge.
    const reach = options.width - BAR_WIDTH - LABEL_GAP;
    const labelWidth =
        options.view === "bars"
            ? Math.min(LABEL_MAX_WIDTH, (reach - (count - 1) * (BAR_WIDTH + 2 * LABEL_GAP)) / count)
            : LABEL_MAX_WIDTH;
    const pitch =
        options.view === "cards"
            ? options.width / (count - 1 + CARD_SHARE)
            : (reach - labelWidth) / Math.max(1, count - 1);
    const nodeWidth = options.view === "cards" ? pitch * CARD_SHARE : BAR_WIDTH;
    const columnX = journey.columns.map((_, index) => index * pitch);

    const nodes: FlowNode[] = [];
    let height = target;
    columns.forEach((items, index) => {
        const column = journey.columns[index]!;
        let y = 0;
        for (const item of items) {
            const bar = item.visits * scale;
            const slot = Math.max(bar, room);
            nodes.push({
                key: nodeKey(column.index, item.step, item.kind),
                column: column.index,
                step: item.step,
                kind: item.kind,
                label: item.label,
                visits: item.visits,
                share: item.visits / start,
                chosen: item.chosen,
                x: columnX[index]!,
                y,
                labelX: columnX[index]! + BAR_WIDTH + LABEL_GAP,
                height: bar,
                slot,
                width: nodeWidth,
            });
            y += slot + GAP;
        }
        height = Math.max(height, y - GAP);
    });

    const byKey = new Map(nodes.map((node) => [node.key, node]));
    const moves = journey.moves
        .map((move) => ({
            move,
            from: byKey.get(nodeKey(move.from.column, move.from.step)),
            to: byKey.get(nodeKey(move.to.column, move.to.step)),
        }))
        .filter(
            (
                each,
            ): each is { move: (typeof journey.moves)[number]; from: FlowNode; to: FlowNode } =>
                Boolean(each.from && each.to),
        );

    // Bands leave a step in the order of what they reach and arrive in the
    // order of where they came from, so none cross where they meet a step.
    const outStart = new Map<(typeof moves)[number], number>();
    const inStart = new Map<(typeof moves)[number], number>();
    const outOffset = new Map<string, number>();
    const inOffset = new Map<string, number>();
    for (const each of [...moves].sort((a, b) => a.from.y - b.from.y || a.to.y - b.to.y)) {
        const offset = outOffset.get(each.from.key) ?? 0;
        outStart.set(each, offset);
        outOffset.set(each.from.key, offset + each.move.visits * scale);
    }
    for (const each of [...moves].sort((a, b) => a.to.y - b.to.y || a.from.y - b.from.y)) {
        const offset = inOffset.get(each.to.key) ?? 0;
        inStart.set(each, offset);
        inOffset.set(each.to.key, offset + each.move.visits * scale);
    }

    const bands: FlowBand[] = moves.map((each) => {
        const width = each.move.visits * scale;
        const x0 = each.from.x + nodeWidth;
        const x1 = each.to.x;
        const y0 = each.from.y + outStart.get(each)! + width / 2;
        const y1 = each.to.y + inStart.get(each)! + width / 2;
        const middle = (x0 + x1) / 2;
        return {
            key: `${each.from.key}>${each.to.key}`,
            from: each.from.key,
            to: each.to.key,
            visits: each.move.visits,
            width,
            path: `M${x0},${y0} C${middle},${y0} ${middle},${y1} ${x1},${y1}`,
            other: each.from.step === null || each.to.step === null,
        };
    });

    return { nodes, bands, height, nodeWidth, columnX, labelWidth };
}
