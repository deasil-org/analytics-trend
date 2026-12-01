import { describe, expect, it } from "vitest";
import { renderRoute } from "../lib/render.tsx";
import { PLOT_WIDTH } from "./plot.ts";
import { ImportedBands, importedRuns } from "./imported.tsx";
import type { Point } from "./states.ts";

// A week partly imported: the band covers only that share of
// the week, so the project's own days in it are not shaded as imported.

const week = (label: string, extra: Partial<Point> = {}): Point => ({ label, value: 10, ...extra });

function bandRight(points: Point[]): number {
    const { unmount } = renderRoute(
        <svg>
            <ImportedBands runs={importedRuns(points)} count={points.length} />
        </svg>,
    );
    const rect = document.querySelector("rect.chart-imported")!;
    const right = Number(rect.getAttribute("x")) + Number(rect.getAttribute("width"));
    unmount();
    return right;
}

function bandLeft(points: Point[]): number {
    const { unmount } = renderRoute(
        <svg>
            <ImportedBands runs={importedRuns(points)} count={points.length} />
        </svg>,
    );
    const left = Number(document.querySelector("rect.chart-imported")!.getAttribute("x"));
    unmount();
    return left;
}

describe("a partly imported bucket", () => {
    it("ends the band at the imported share of the run's last bucket", () => {
        const whole = [
            week("a", { imported: "ga4" }),
            week("b", { imported: "ga4" }),
            week("c"),
            week("d"),
        ];
        const partial = [
            week("a", { imported: "ga4" }),
            week("b", { imported: "ga4", importedShare: 3 / 7 }),
            week("c"),
            week("d"),
        ];
        const full = bandRight(whole);
        const cut = bandRight(partial);
        const step = (100 / 3 / 100) * PLOT_WIDTH;
        expect(cut).toBeLessThan(full);
        expect(full - cut).toBeCloseTo(step * (4 / 7), 1);
    });

    it("starts the band at the imported share of the run's first bucket, from its later side", () => {
        const whole = [
            week("a"),
            week("b", { imported: "ga4" }),
            week("c", { imported: "ga4" }),
            week("d"),
        ];
        const partial = [
            week("a"),
            week("b", { imported: "ga4", importedShare: 0.5 }),
            week("c", { imported: "ga4" }),
            week("d"),
        ];
        const step = (100 / 3 / 100) * PLOT_WIDTH;
        expect(bandLeft(partial) - bandLeft(whole)).toBeCloseTo(step * 0.5, 1);
    });

    it("keeps a run of whole buckets as it was", () => {
        const points = [week("a", { imported: "ga4" }), week("b", { imported: "ga4" }), week("c")];
        expect(importedRuns(points)).toEqual([{ source: "ga4", start: 0, end: 1 }]);
    });
});
