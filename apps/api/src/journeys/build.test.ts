import { describe, expect, it } from "vitest";
import { buildJourney, type Journey, type VisitGroup } from "./build.ts";

// Journeys from visits already grouped by their five steps: what each column shows, what moves between columns, and what is
// withheld below 5 visits.

function group(steps: (string | null)[], visits: number, depth = 5): VisitGroup {
    return { steps: [...steps, ...Array<null>(8).fill(null)].slice(0, depth), visits };
}

const sortMoves = (journey: Journey) =>
    journey.moves
        .map((move) => [
            move.from.column,
            move.from.step,
            move.to.column,
            move.to.step,
            move.visits,
        ])
        .sort();

describe("buildJourney", () => {
    it("shows each column's six most common steps, and the rest as Other", () => {
        const visits = [20, 18, 16, 14, 12, 10, 9, 8];
        const journey = buildJourney(
            visits.map((count, index) => group([`/p${index}`], count)),
            "entry",
            [],
        );
        const [first] = journey.columns;
        expect(first!.steps.map((node) => [node.step, node.visits])).toEqual([
            ["/p0", 20],
            ["/p1", 18],
            ["/p2", 16],
            ["/p3", 14],
            ["/p4", 12],
            ["/p5", 10],
        ]);
        expect(first!.other).toEqual({ visits: 17, withheld: false });
        expect(first!.ended).toEqual({ visits: 107, withheld: false });
        expect(journey.visits).toBe(107);
    });

    it("counts the visits that ended at each column", () => {
        const journey = buildJourney([group(["/", "/pricing"], 10), group(["/"], 7)], "entry", []);
        expect(journey.columns[0]!.ended).toEqual({ visits: 7, withheld: false });
        expect(journey.columns[1]!.steps).toEqual([
            { step: "/pricing", visits: 10, withheld: false, chosen: false },
        ]);
        expect(journey.columns[1]!.ended).toEqual({ visits: 10, withheld: false });
    });

    it("folds a step under 5 visits into Other, and withholds Other and ended under 5", () => {
        const small = buildJourney([group(["/a"], 10), group(["/b"], 4)], "entry", []);
        expect(small.columns[0]!.steps.map((node) => node.step)).toEqual(["/a"]);
        expect(small.columns[0]!.other).toEqual({ visits: null, withheld: true });

        const fewEnded = buildJourney([group(["/a", "/x"], 10), group(["/a"], 3)], "entry", []);
        expect(fewEnded.columns[0]!.ended).toEqual({ visits: null, withheld: true });
    });

    it("draws the moves between columns, folding small ones into Other and dropping what stays small", () => {
        const journey = buildJourney(
            [
                group(["/", "/pricing"], 10),
                group(["/", "/docs"], 6),
                group(["/", "/a"], 4),
                group(["/b", "/a"], 6),
            ],
            "entry",
            [],
        );
        // / → /a has 4 visits: folded into / → Other, which is still 4, so not drawn.
        expect(sortMoves(journey)).toEqual(
            [
                [1, "/", 2, "/docs", 6],
                [1, "/", 2, "/pricing", 10],
                [1, "/b", 2, "/a", 6],
            ].sort(),
        );
    });

    it("has every step's moves out add up to its visits less those that ended there", () => {
        const steps = ["/a", "/b", "/c", "/d"];
        const groups: VisitGroup[] = [];
        let seed = 7;
        const next = () => (seed = (seed * 48271) % 2147483647);
        for (let index = 0; index < 200; index += 1) {
            const length = 1 + (next() % 5);
            groups.push(
                group(
                    Array.from({ length }, () => steps[next() % steps.length]!),
                    5 + (next() % 16),
                ),
            );
        }
        const journey = buildJourney(groups, "entry", []);
        for (const column of journey.columns.slice(0, 4)) {
            for (const node of column.steps) {
                const out = journey.moves
                    .filter(
                        (move) => move.from.column === column.index && move.from.step === node.step,
                    )
                    .reduce((sum, move) => sum + move.visits, 0);
                expect(out).toBe(node.visits! - endedAt(groups, column.index - 1, node.step));
            }
        }
    });

    it("narrows the later columns to the steps chosen", () => {
        const groups = [
            group(["/", "/pricing", "/signup"], 10),
            group(["/", "/docs"], 8),
            group(["/blog", "/pricing"], 7),
        ];
        const journey = buildJourney(groups, "entry", ["/", "/pricing"]);
        expect(
            journey.columns[0]!.steps.map((node) => [node.step, node.visits, node.chosen]),
        ).toEqual([
            ["/", 18, true],
            ["/blog", 7, false],
        ]);
        expect(
            journey.columns[1]!.steps.map((node) => [node.step, node.visits, node.chosen]),
        ).toEqual([
            ["/pricing", 10, true],
            ["/docs", 8, false],
        ]);
        expect(journey.columns[2]!.steps.map((node) => [node.step, node.visits])).toEqual([
            ["/signup", 10],
        ]);
        expect(sortMoves(journey)).toEqual(
            [
                [1, "/", 2, "/docs", 8],
                [1, "/", 2, "/pricing", 10],
                [2, "/pricing", 3, "/signup", 10],
            ].sort(),
        );
    });

    it("narrows the earlier columns, reading a journey backwards from its last step", () => {
        const groups = [
            group([null, null, "/", "/pricing", "signup"], 10),
            group([null, null, "/blog", "/docs", "signup"], 6),
            group([null, null, null, "/pricing", "signup"], 5),
        ];
        const journey = buildJourney(groups, "before", [null, null, null, "/pricing", null]);
        expect(journey.visits).toBe(21);
        expect(journey.columns[2]!.steps.map((node) => [node.step, node.visits])).toEqual([
            ["/", 10],
        ]);
        expect(journey.columns[3]!.steps.map((node) => [node.step, node.visits])).toEqual([
            ["/pricing", 15],
            ["/docs", 6],
        ]);
        // Read backwards, "ended here" is where those visits started.
        expect(journey.columns[3]!.ended).toEqual({ visits: 5, withheld: false });
    });

    it("says nothing about a chosen step that is under 5 visits", () => {
        const journey = buildJourney(
            [group(["/rare", "/x"], 3), group(["/a", "/x"], 10)],
            "entry",
            ["/rare"],
        );
        const second = journey.columns[1]!;
        expect(second.steps).toEqual([]);
        expect(second.total).toBeNull();
        expect(JSON.stringify(journey)).not.toMatch(/"visits":3\b/);
    });

    it("answers in its own fields only, never anything about a visitor", () => {
        const allowed = new Set([
            "visits",
            "columns",
            "moves",
            "index",
            "total",
            "steps",
            "other",
            "ended",
            "step",
            "chosen",
            "withheld",
            "from",
            "to",
            "column",
        ]);
        const keys = new Set<string>();
        JSON.stringify(buildJourney([group(["/", "/pricing"], 10)], "entry", []), (key, value) => {
            if (key !== "" && Number.isNaN(Number(key))) keys.add(key);
            return value;
        });
        expect([...keys].filter((key) => !allowed.has(key))).toEqual([]);
    });
});

// The visits that ended at a step in a column: the step there and nothing after.
function endedAt(groups: VisitGroup[], column: number, step: string): number {
    return groups
        .filter((each) => each.steps[column] === step && each.steps[column + 1] == null)
        .reduce((sum, each) => sum + each.visits, 0);
}

describe("buildJourney at another depth and rows", () => {
    it("lays out as many columns as asked, and as many rows", () => {
        const visits = [20, 18, 16, 14, 12];
        const journey = buildJourney(
            visits.map((count, index) =>
                group([`/p${index}`, "/a", "/b", "/c", "/d", "/e", "/f", "/g"], count, 8),
            ),
            "entry",
            [],
            { depth: 8, rows: 3 },
        );
        expect(journey.columns).toHaveLength(8);
        expect(journey.columns[0]!.steps.map((node) => node.step)).toEqual(["/p0", "/p1", "/p2"]);
        expect(journey.columns[0]!.other).toEqual({ visits: 26, withheld: false });
        expect(journey.columns[7]!.steps.map((node) => node.step)).toEqual(["/g"]);
    });

    it("reads a shallow journey backwards to its last column", () => {
        const journey = buildJourney([group(["/a", "/b", "/signup"], 9, 3)], "before", [], {
            depth: 3,
        });
        expect(journey.columns).toHaveLength(3);
        expect(journey.visits).toBe(9);
        expect(journey.columns[2]!.steps[0]!.step).toBe("/signup");
    });

    it("keeps the floor at every depth: a step under 5 folds into Other, and ended under 5 is withheld", () => {
        const journey = buildJourney(
            [group(["/", "/a"], 20, 3), group(["/", "/b"], 4, 3), group(["/"], 3, 3)],
            "entry",
            [],
            { depth: 3, rows: 3 },
        );
        expect(journey.columns[1]!.steps.map((node) => node.step)).toEqual(["/a"]);
        expect(journey.columns[1]!.other).toEqual({ visits: null, withheld: true });
        expect(journey.columns[0]!.ended).toEqual({ visits: null, withheld: true });
    });

    it("drops choices beyond the depth rather than failing", () => {
        const journey = buildJourney(
            [group(["/", "/a", "/b"], 10, 3)],
            "entry",
            ["/", null, null, "/x"],
            { depth: 3 },
        );
        expect(journey.columns).toHaveLength(3);
        expect(journey.columns[1]!.steps[0]!.visits).toBe(10);
    });
});

describe("buildJourney after the final review", () => {
    it("counts the visits that ended at a column over the selection made there, as the next column is", () => {
        const groups = [group(["/", "/a"], 7), group(["/", "/a", "/x"], 8), group(["/", "/b"], 9)];
        const journey = buildJourney(groups, "entry", [null, "/a"]);
        // Of the visits through /a, 7 ended there; the 9 that ended at /b are not
        // on the chosen path.
        expect(journey.columns[1]!.ended).toEqual({ visits: 7, withheld: false });
    });

    it("keeps the choices nearest the anchor when a journey read backwards is shallower than its choices", () => {
        // Two columns, the anchor /c last; the link was made three deep.
        const groups = [group(["/b", "/c"], 10, 2)];
        const journey = buildJourney(groups, "before", ["/x", "/b", null], { depth: 2 });
        expect(journey.columns).toHaveLength(2);
        // Read backwards, the last choices are the ones next to the anchor.
        expect(journey.columns[0]!.steps.find((node) => node.step === "/b")?.chosen).toBe(true);
    });
});
