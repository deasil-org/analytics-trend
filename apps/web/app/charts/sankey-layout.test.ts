import { describe, expect, it } from "vitest";
import type { Journey, JourneyColumn } from "../lib/journeys.ts";
import { BAR_WIDTH, LABEL_ROOM, layoutFlow, nodeKey } from "./sankey-layout.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";

const EN = createTranslator("en", allMessages("en"), "dashboard");

// Where a journey's steps and bands go: shares of the
// start, Drop-off, both views from one engine, and labels that never collide.

function column(
    index: number,
    steps: [string, number, boolean?][],
    other = 0,
    ended = 0,
): JourneyColumn {
    return {
        index,
        total: steps.reduce((sum, [, visits]) => sum + visits, 0) + other,
        steps: steps.map(([step, visits, chosen]) => ({
            step,
            visits,
            withheld: false,
            chosen: chosen ?? false,
        })),
        other: { visits: other, withheld: false },
        ended: { visits: ended, withheld: false },
    };
}

const JOURNEY: Journey = {
    visits: 100,
    columns: [
        column(1, [["/", 100]], 0, 20),
        column(
            2,
            [
                ["/pricing", 50],
                ["/docs", 20],
            ],
            10,
            30,
        ),
        column(3, [["/signup", 30]], 0, 0),
    ],
    moves: [
        { from: { column: 1, step: "/" }, to: { column: 2, step: "/pricing" }, visits: 50 },
        { from: { column: 1, step: "/" }, to: { column: 2, step: "/docs" }, visits: 20 },
        { from: { column: 1, step: "/" }, to: { column: 2, step: null }, visits: 10 },
        { from: { column: 2, step: "/pricing" }, to: { column: 3, step: "/signup" }, visits: 30 },
    ],
};

const lay = (
    view: "bars" | "cards",
    journey = JOURNEY,
    mode: "entry" | "after" | "before" = "entry",
) => layoutFlow(journey, { mode, view, width: 900 }, EN);

describe("layoutFlow", () => {
    it("gives each step its share of the start", () => {
        const { nodes } = lay("bars");
        expect(nodes.find((node) => node.key === nodeKey(2, "/pricing"))!.share).toBeCloseTo(0.5);
        expect(nodes.find((node) => node.key === nodeKey(1, "/"))!.share).toBe(1);
    });

    it("puts a Drop-off in the column after a step, for the visits that ended there, never as a step", () => {
        const { nodes } = lay("bars");
        const drops = nodes.filter((node) => node.kind === "drop");
        expect(drops.map((node) => [node.column, node.visits])).toEqual([
            [2, 20],
            [3, 30],
        ]);
        expect(drops.every((node) => node.label === "Drop-off" && node.step === null)).toBe(true);
        // Drop-off sits last in its column, under Other.
        const second = nodes.filter((node) => node.column === 2);
        expect(second.map((node) => node.kind)).toEqual(["step", "step", "other", "drop"]);
    });

    it("reads Before backwards: the visits with no earlier step show in the column before them", () => {
        const before: Journey = {
            visits: 40,
            columns: [
                column(1, [["/", 30]], 0, 30),
                column(2, [["/pricing", 40]], 0, 10),
                column(3, [["signup", 40]], 0, 0),
            ],
            moves: [
                { from: { column: 1, step: "/" }, to: { column: 2, step: "/pricing" }, visits: 30 },
            ],
        };
        const { nodes } = lay("bars", before, "before");
        const drops = nodes.filter((node) => node.kind === "drop");
        expect(drops.map((node) => [node.column, node.visits, node.label])).toEqual([
            [1, 10, "No earlier step"],
        ]);
        expect(nodes.find((node) => node.key === nodeKey(3, "signup"))!.share).toBe(1);
    });

    it("makes steps as tall as their visits on one scale, and bands as wide as theirs", () => {
        const { nodes, bands } = lay("bars");
        const root = nodes.find((node) => node.key === nodeKey(1, "/"))!;
        const pricing = nodes.find((node) => node.key === nodeKey(2, "/pricing"))!;
        expect(pricing.height / root.height).toBeCloseTo(0.5);
        const band = bands.find((each) => each.to === pricing.key)!;
        expect(band.width).toBeCloseTo(pricing.height);
    });

    for (const view of ["bars", "cards"] as const) {
        it(`never lets two labels in a column overlap, growing taller instead (${view})`, () => {
            const rows: [string, number][] = Array.from({ length: 10 }, (_, index) => [
                `/p${index}`,
                100 - index * 9,
            ]);
            const crowded: Journey = {
                visits: 600,
                columns: Array.from({ length: 8 }, (_, index) => column(index + 1, rows, 0, 0)),
                moves: [],
            };
            const { nodes, height } = layoutFlow(
                crowded,
                { mode: "entry", view, width: 1200, minHeight: 200 },
                EN,
            );
            for (let index = 1; index <= 8; index += 1) {
                const inColumn = nodes
                    .filter((node) => node.column === index)
                    .sort((a, b) => a.y - b.y);
                for (let at = 1; at < inColumn.length; at += 1) {
                    expect(inColumn[at]!.y).toBeGreaterThanOrEqual(
                        inColumn[at - 1]!.y + inColumn[at - 1]!.slot,
                    );
                }
                for (const node of inColumn)
                    expect(node.slot).toBeGreaterThanOrEqual(LABEL_ROOM[view]);
            }
            expect(height).toBeGreaterThan(200);
            expect(Math.max(...nodes.map((node) => node.y + node.slot))).toBeLessThanOrEqual(
                height,
            );
        });
    }

    // Found in a browser: the last column's label cards, drawn to the left of
    // their bars, sat over the column before. No label may overlap another,
    // in any column, at any depth.
    for (const view of ["bars", "cards"] as const) {
        it(`never lets any two labels overlap anywhere, at depth 3 to 8 (${view})`, () => {
            for (let depth = 3; depth <= 8; depth += 1) {
                const rows: [string, number][] = [
                    ["/a", 60],
                    ["/b", 30],
                    ["/c", 10],
                ];
                const journey: Journey = {
                    visits: 100,
                    columns: Array.from({ length: depth }, (_, index) => column(index + 1, rows)),
                    moves: [],
                };
                const { nodes, labelWidth } = layoutFlow(
                    journey,
                    { mode: "entry", view, width: 960 },
                    EN,
                );
                const boxes = nodes.map((node) =>
                    view === "bars"
                        ? {
                              left: node.labelX,
                              right: node.labelX + labelWidth,
                              top: node.y,
                              bottom: node.y + 22,
                          }
                        : {
                              left: node.x,
                              right: node.x + node.width,
                              top: node.y,
                              bottom: node.y + node.slot,
                          },
                );
                for (let i = 0; i < boxes.length; i += 1) {
                    expect(boxes[i]!.right, `depth ${depth}`).toBeLessThanOrEqual(960 + 0.001);
                    for (let j = i + 1; j < boxes.length; j += 1) {
                        const a = boxes[i]!;
                        const b = boxes[j]!;
                        const overlap =
                            a.left < b.right &&
                            b.left < a.right &&
                            a.top < b.bottom &&
                            b.top < a.bottom;
                        expect(
                            overlap,
                            `depth ${depth}: ${nodes[i]!.key} and ${nodes[j]!.key}`,
                        ).toBe(false);
                    }
                }
            }
        });
    }

    // Cards exist to give a name more room than a Bars label: at 40% of the
    // pitch they gave less, so they take 60%.
    it("draws Bars as slim bars and Cards as cards about 60% of the column pitch", () => {
        expect(lay("bars").nodeWidth).toBe(BAR_WIDTH);
        const cards = lay("cards");
        const pitch = cards.columnX[1]! - cards.columnX[0]!;
        expect(cards.nodeWidth / pitch).toBeCloseTo(0.6, 1);
        expect(cards.nodeWidth).toBeGreaterThan(120);
    });

    it("keeps every step inside the width", () => {
        for (const view of ["bars", "cards"] as const) {
            const { nodes, nodeWidth } = lay(view);
            expect(Math.max(...nodes.map((node) => node.x + nodeWidth))).toBeLessThanOrEqual(
                900 + 0.001,
            );
        }
    });

    it("draws a journey with only drop-off after the start, with no NaN", () => {
        const thin: Journey = {
            visits: 50,
            columns: [column(1, [["/", 50]], 0, 50), column(2, []), column(3, [])],
            moves: [],
        };
        const { nodes, bands } = lay("cards", thin);
        expect(nodes.map((node) => node.kind)).toEqual(["step", "drop"]);
        expect(bands).toEqual([]);
        expect(
            nodes.every((node) => [node.x, node.y, node.height, node.slot].every(Number.isFinite)),
        ).toBe(true);
    });

    it("draws nothing for an empty journey", () => {
        expect(
            layoutFlow(
                { visits: null, columns: [], moves: [] },
                { mode: "entry", view: "bars", width: 900 },
                EN,
            ).nodes,
        ).toEqual([]);
    });
});
