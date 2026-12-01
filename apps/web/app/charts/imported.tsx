import { useT } from "../i18n/react.tsx";
import { PLOT_HEIGHT, PLOT_WIDTH, xPercent } from "./plot.ts";
import type { ImportSource, Point } from "./states.ts";

// Imported history on a time chart: the days imported from
// another tool are shaded behind the line, and labelled with where they came
// from, so they are never read as the project's own counting.

// startShare and endShare: the imported share of the run's first and last
// bucket, when only part of it is imported.
export type ImportedRun = {
    source: ImportSource;
    start: number;
    end: number;
    startShare?: number;
    endShare?: number;
};

const LABEL = {
    ga4: "importedGa4",
    plausible: "importedPlausible",
    fathom: "importedFathom",
} as const;

/** Each stretch of points imported from one source, by index. */
export function importedRuns(points: Point[]): ImportedRun[] {
    const runs: ImportedRun[] = [];
    points.forEach((point, index) => {
        const last = runs[runs.length - 1];
        if (!point.imported) return;
        if (last && last.source === point.imported && last.end === index - 1) last.end = index;
        else runs.push({ source: point.imported, start: index, end: index });
    });
    for (const run of runs) {
        const first = points[run.start]!.importedShare;
        const final = points[run.end]!.importedShare;
        // A single bucket partly imported is the end of the history: imports come
        // before the project's own days.
        if (run.start !== run.end && first !== undefined) run.startShare = first;
        if (final !== undefined) run.endShare = final;
    }
    return runs;
}

// A run covers its points and half a step either side, within the drawing.
// A partly imported last bucket is covered from its start for its imported
// share, and a partly imported first bucket up to its end for that share.
function span(run: ImportedRun, count: number): { from: number; to: number } {
    const half = count > 1 ? 50 / (count - 1) : 50;
    const step = 2 * half;
    const from =
        xPercent(run.start, count) +
        (run.startShare === undefined ? -half : half - run.startShare * step);
    const to =
        xPercent(run.end, count) + (run.endShare === undefined ? half : run.endShare * step - half);
    return { from: Math.max(0, from), to: Math.min(100, to) };
}

/** The shaded rectangles, drawn first inside the chart's svg. */
export function ImportedBands({ runs, count }: { runs: ImportedRun[]; count: number }) {
    return (
        <>
            {runs.map((run) => {
                const { from, to } = span(run, count);
                return (
                    <rect
                        key={`${run.source}-${run.start}`}
                        className="chart-imported"
                        x={(from / 100) * PLOT_WIDTH}
                        width={((to - from) / 100) * PLOT_WIDTH}
                        y={0}
                        height={PLOT_HEIGHT}
                    />
                );
            })}
        </>
    );
}

/** The bands' labels, in HTML so they stay legible however the drawing stretches. */
export function ImportedLabels({ runs, count }: { runs: ImportedRun[]; count: number }) {
    const t = useT("dashboard");
    return (
        <>
            {runs.map((run) => {
                const { from, to } = span(run, count);
                return (
                    <span
                        key={`${run.source}-${run.start}`}
                        className="chart-imported-label"
                        style={{ left: `${from}%`, width: `${to - from}%` }}
                    >
                        {t(LABEL[run.source])}
                    </span>
                );
            })}
        </>
    );
}

/** "Imported from Google Analytics", for a tooltip. */
export function useImportedName(): (source: ImportSource) => string {
    const t = useT("dashboard");
    return (source) => t(LABEL[source]);
}
