import { WITHHELD_BELOW } from "../funnels/count.ts";

// Journeys: the columns, the moves between them and the
// narrowing, built from visits already grouped by their five steps. Nothing
// reached by fewer than 5 visits is ever returned, so a small site cannot
// single anyone out (privacy promise 1.12).

export type JourneyMode = "entry" | "after" | "before";
// How deep and how wide a journey is drawn: chosen per
// request, within these limits, defaulting to what the report always showed.
export const DEPTH_DEFAULT = 5;
export const DEPTH_MIN = 3;
export const DEPTH_MAX = 8;
export const ROWS_DEFAULT = 6;
export const ROWS_MIN = 3;
export const ROWS_MAX = 10;
export const DEPTH = DEPTH_DEFAULT;
export const TOP = ROWS_DEFAULT;
export type JourneyShape = { depth?: number; rows?: number };
/** One group of visits: their step in each column (null where the visit had ended), and how many. */
export type VisitGroup = { steps: (string | null)[]; visits: number };
export type Count = { visits: number | null; withheld: boolean };
export type JourneyNode = { step: string; chosen: boolean } & Count;
export type JourneyColumn = {
    index: number;
    total: number | null;
    steps: JourneyNode[];
    other: Count;
    ended: Count;
};
/** step: null is Other. */
export type JourneyMove = {
    from: { column: number; step: string | null };
    to: { column: number; step: string | null };
    visits: number;
};
export type Journey = { visits: number | null; columns: JourneyColumn[]; moves: JourneyMove[] };

const floor = (visits: number): Count =>
    visits > 0 && visits < WITHHELD_BELOW
        ? { visits: null, withheld: true }
        : { visits, withheld: false };

// The columns a choice in column `chosen` narrows: the later ones, or, read
// backwards for "before", the earlier ones.
function narrows(mode: JourneyMode, chosen: number, column: number): boolean {
    return mode === "before" ? column < chosen : column > chosen;
}

function narrowed(
    groups: VisitGroup[],
    mode: JourneyMode,
    through: (string | null)[],
    column: number,
): VisitGroup[] {
    return groups.filter((group) =>
        through.every(
            (step, index) =>
                step === null || !narrows(mode, index, column) || group.steps[index] === step,
        ),
    );
}

type Pair = { from: string | null; to: string | null; visits: number };

function addPair(
    pairs: Map<string, Pair>,
    from: string | null,
    to: string | null,
    visits: number,
): void {
    const key = JSON.stringify([from, to]);
    const pair = pairs.get(key) ?? { from, to, visits: 0 };
    pair.visits += visits;
    pairs.set(key, pair);
}

export function buildJourney(
    groups: VisitGroup[],
    mode: JourneyMode,
    through: (string | null)[],
    shape: JourneyShape = {},
): Journey {
    const depth = shape.depth ?? DEPTH_DEFAULT;
    const rows = shape.rows ?? ROWS_DEFAULT;
    // More choices than columns come from a deeper link: the ones that still
    // fit are those nearest the anchor, the first for a journey read forwards
    // and the last for one read backwards.
    const choices =
        through.length <= depth
            ? through
            : mode === "before"
              ? through.slice(through.length - depth)
              : through.slice(0, depth);
    const shown: Set<string>[] = [];
    const columns: JourneyColumn[] = [];
    for (let column = 0; column < depth; column += 1) {
        const byStep = new Map<string, number>();
        for (const group of narrowed(groups, mode, choices, column)) {
            const step = group.steps[column];
            if (step == null) continue;
            byStep.set(step, (byStep.get(step) ?? 0) + group.visits);
        }
        // A visit ends at a column when it has no step after it; read backwards,
        // when it has none before. The column at the far end has nothing to end
        // into, so says nothing. Counted over the visits the next column is
        // narrowed to, so a choice made here counts only its own drop-off, as the
        // flow draws it beside that column's steps (journey flows final review).
        const edge = mode === "before" ? column === 0 : column === depth - 1;
        let ended = 0;
        if (!edge) {
            for (const group of narrowed(
                groups,
                mode,
                choices,
                mode === "before" ? column - 1 : column + 1,
            )) {
                const beyond =
                    mode === "before" ? group.steps[column - 1] : group.steps[column + 1];
                if (group.steps[column] != null && beyond == null) ended += group.visits;
            }
        }
        const ranked = [...byStep.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
        const listed = ranked.slice(0, rows).filter(([, visits]) => visits >= WITHHELD_BELOW);
        const total = ranked.reduce((sum, [, visits]) => sum + visits, 0);
        const other = total - listed.reduce((sum, [, visits]) => sum + visits, 0);
        shown.push(new Set(listed.map(([step]) => step)));
        columns.push({
            index: column + 1,
            total: floor(total).visits,
            steps: listed.map(([step, visits]) => ({
                step,
                visits,
                withheld: false,
                chosen: choices[column] === step,
            })),
            other: floor(other),
            ended: floor(ended),
        });
    }

    // A move between columns k and k + 1 is counted over the visits the far
    // column is narrowed to, so after a choice only the chosen step's bands
    // continue.
    const moves: JourneyMove[] = [];
    for (let column = 0; column < depth - 1; column += 1) {
        const pairs = new Map<string, Pair>();
        for (const group of narrowed(
            groups,
            mode,
            choices,
            mode === "before" ? column : column + 1,
        )) {
            const a = group.steps[column];
            const b = group.steps[column + 1];
            if (a == null || b == null) continue;
            addPair(
                pairs,
                shown[column]!.has(a) ? a : null,
                shown[column + 1]!.has(b) ? b : null,
                group.visits,
            );
        }
        // A move under the floor joins the move to Other from the same step; if
        // that is still under it, it is not drawn.
        const folded = new Map<string, Pair>();
        for (const pair of pairs.values()) {
            addPair(folded, pair.from, pair.visits < WITHHELD_BELOW ? null : pair.to, pair.visits);
        }
        for (const pair of folded.values()) {
            if (pair.visits < WITHHELD_BELOW) continue;
            moves.push({
                from: { column: column + 1, step: pair.from },
                to: { column: column + 2, step: pair.to },
                visits: pair.visits,
            });
        }
    }

    const anchor = mode === "before" ? depth - 1 : 0;
    return { visits: columns[anchor]!.total, columns, moves };
}
