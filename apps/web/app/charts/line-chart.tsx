import { useLocale, useT, type Translator } from "../i18n/react.tsx";
import { scaleLinear } from "@visx/scale";
import { AreaClosed, LinePath } from "@visx/shape";
import { useState } from "react";
import { ChartFrame, type FrameStatus } from "./chart-frame.tsx";
import {
    compactNumber,
    longestLabel,
    niceTicks,
    PLOT_HEIGHT,
    PLOT_WIDTH,
    xPercent,
    yPercent,
} from "./plot.ts";
import { ImportedBands, ImportedLabels, importedRuns, useImportedName } from "./imported.tsx";
import {
    bucketText,
    chartMode,
    touchesPartial,
    type Bucket,
    type ImportSource,
    type Point,
} from "./states.ts";

// Inline SVG rather than canvas: a canvas exposes no document structure, so
// every accessibility affordance would have to be bolted on beside it. The
// drawing stretches to its box (plot.ts); its labels and dots are HTML.

type Known = { label: string; value: number; partial?: true; imported?: ImportSource };

function known(points: Point[]): Known[] {
    return points.filter((point): point is Known => point.value !== null);
}

/** The shape of the trend, for a screen reader: direction, ends and total. */
export function trendSummary(
    title: string,
    unit: string,
    points: Point[],
    t: Translator<"dashboard">,
    bucket: Bucket = "day",
): string {
    const values = known(points);
    if (values.length === 0) return t("trendNone", { title });
    const first = values[0]!;
    const last = values[values.length - 1]!;
    const total = values.reduce((sum, point) => sum + point.value, 0);
    const direction =
        last.value > first.value
            ? "trendRising"
            : last.value < first.value
              ? "trendFalling"
              : "trendFlat";
    const on = (point: Point) => bucketText(point.label, bucket, t, point.partial);
    const trend = t(direction, {
        title,
        first: first.value,
        firstDay: on(first),
        last: last.value,
        lastDay: on(last),
        total,
        unit,
    });
    // Imported days are said, as the drawing shades them.
    return points.some((point) => point.imported) ? `${trend} ${t("importedSummary")}` : trend;
}

function DataTable({
    title,
    unit,
    points,
    bucket,
}: {
    title: string;
    unit: string;
    points: Point[];
    bucket: Bucket;
}) {
    const t = useT("dashboard");
    const locale = useLocale();
    return (
        <table className="chart-table">
            <caption className="visually-hidden">{title}</caption>
            <thead>
                <tr>
                    <th scope="col">{t("date")}</th>
                    <th scope="col" className="numeric">
                        {unit}
                    </th>
                </tr>
            </thead>
            <tbody>
                {points.map((point) => (
                    <tr key={point.label}>
                        <th scope="row">{bucketText(point.label, bucket, t, point.partial)}</th>
                        <td className="numeric" data-label={unit}>
                            {point.value === null
                                ? t("noData")
                                : point.value.toLocaleString(locale)}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

/**
 * One series over time, following the chart rules: the figure alone
 * for a single day, a dot on every point when there are few, and a line that
 * breaks at a missing day rather than guessing across it. Three round
 * gridlines from zero give it a scale.
 */
export function LineChart({
    title,
    unit,
    points,
    bucket = "day",
    status = { kind: "ready" },
    importedHidden,
}: {
    title: string;
    unit: string;
    points: Point[];
    /** What each point counts: a day, a week (by its Monday) or a month. */
    bucket?: Bucket;
    status?: FrameStatus;
    // Imported history was left out under a filter.
    importedHidden?: boolean;
}) {
    const t = useT("dashboard");
    const locale = useLocale();
    const importedName = useImportedName();
    const note = importedHidden ? t("importedHidden") : undefined;
    const [active, setActive] = useState<number | null>(null);
    const mode = chartMode(points);
    const values = known(points);

    if (status.kind !== "ready") return <ChartFrame title={title} note={note} status={status} />;

    if (mode === "empty") {
        return (
            <ChartFrame title={title} note={note}>
                <p className="muted">{t("noDataYet")}</p>
            </ChartFrame>
        );
    }

    if (mode === "single") {
        const only = values[0]!;
        return (
            <ChartFrame
                title={title}
                note={note}
                table={<DataTable title={title} unit={unit} points={points} bucket={bucket} />}
            >
                <p className="chart-single">
                    {t.rich(
                        "singleValue",
                        {
                            value: only.value.toLocaleString(locale),
                            unit,
                            day: bucketText(only.label, bucket, t),
                        },
                        { value: (chunks) => <span className="chart-single-value">{chunks}</span> },
                    )}
                </p>
            </ChartFrame>
        );
    }

    const ticks = niceTicks(Math.max(0, ...values.map((point) => point.value)));
    const top = ticks[2];
    const indexOf = new Map(points.map((point, index) => [point.label, index]));
    const left = (point: Point) => xPercent(indexOf.get(point.label)!, points.length);
    const xOf = (point: Point) => (left(point) / 100) * PLOT_WIDTH;
    const yOf = (point: Point) => (yPercent(point.value ?? 0, top) / 100) * PLOT_HEIGHT;
    const yScale = scaleLinear({ domain: [0, top], range: [PLOT_HEIGHT, 0] });
    const knownIndexes = points.flatMap((point, index) => (point.value === null ? [] : [index]));
    const activePoint = active === null ? null : points[active];

    function step(direction: 1 | -1) {
        const at = knownIndexes.indexOf(active ?? knownIndexes[0]!);
        const next = knownIndexes[Math.min(knownIndexes.length - 1, Math.max(0, at + direction))];
        if (next !== undefined) setActive(next);
    }

    // Measured against the svg's own box on screen, whichever child is under the
    // pointer, then scaled into the drawing's space: it is drawn at any width.
    function nearest(event: React.PointerEvent<SVGSVGElement>) {
        const box = event.currentTarget.getBoundingClientRect();
        if (!box.width) return;
        const scaled = ((event.clientX - box.left) / box.width) * PLOT_WIDTH;
        let best = knownIndexes[0]!;
        for (const index of knownIndexes) {
            if (Math.abs(xOf(points[index]!) - scaled) < Math.abs(xOf(points[best]!) - scaled))
                best = index;
        }
        setActive(best);
    }

    const shown = activePoint && activePoint.value !== null ? (activePoint as Known) : null;
    const activeX = shown ? xOf(shown) : 0;
    const runs = importedRuns(points);
    const shownFrom = shown?.imported ? ` · ${importedName(shown.imported)}` : "";

    return (
        <ChartFrame
            title={title}
            note={note}
            table={<DataTable title={title} unit={unit} points={points} bucket={bucket} />}
        >
            <div className="chart-plot">
                <ul
                    className="chart-y-labels"
                    aria-hidden="true"
                    data-longest={longestLabel(ticks.map(compactNumber))}
                >
                    {[...ticks].reverse().map((tick) => (
                        <li key={tick} style={{ top: `${yPercent(tick, top)}%` }}>
                            {compactNumber(tick)}
                        </li>
                    ))}
                </ul>
                <div className="chart-canvas">
                    <svg
                        className="chart-svg"
                        viewBox={`0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}`}
                        preserveAspectRatio="none"
                        role="img"
                        aria-label={trendSummary(title, unit, points, t, bucket)}
                        tabIndex={0}
                        onFocus={() => setActive((current) => current ?? knownIndexes[0] ?? null)}
                        onBlur={() => setActive(null)}
                        onKeyDown={(event) => {
                            if (event.key === "ArrowRight") {
                                event.preventDefault();
                                step(1);
                            } else if (event.key === "ArrowLeft") {
                                event.preventDefault();
                                step(-1);
                            }
                        }}
                        onPointerMove={nearest}
                        onPointerLeave={() => setActive(null)}
                    >
                        <ImportedBands runs={runs} count={points.length} />
                        {ticks.map((tick) => (
                            <line
                                key={tick}
                                className="chart-gridline"
                                x1={0}
                                x2={PLOT_WIDTH}
                                y1={yScale(tick)}
                                y2={yScale(tick)}
                            />
                        ))}
                        <AreaClosed<Point>
                            className="chart-area"
                            data={points}
                            x={xOf}
                            y={yOf}
                            yScale={yScale}
                            defined={(point) => point.value !== null}
                        />
                        {/* Solid through whole buckets, dashed into a partial one (a week the
                range cuts, or today), so a bucket still filling never reads as a drop. */}
                        <LinePath<Point>
                            className="chart-line"
                            data={points}
                            x={xOf}
                            y={yOf}
                            defined={(point) => point.value !== null && !point.partial}
                        />
                        {points.some((point) => point.partial) ? (
                            <LinePath<Point>
                                className="chart-line chart-partial"
                                data={points}
                                x={xOf}
                                y={yOf}
                                defined={(point, index) =>
                                    point.value !== null && touchesPartial(points, index)
                                }
                            />
                        ) : null}
                        {shown ? (
                            <line
                                className="chart-crosshair"
                                x1={activeX}
                                x2={activeX}
                                y1={0}
                                y2={PLOT_HEIGHT}
                            />
                        ) : null}
                    </svg>
                    <ImportedLabels runs={runs} count={points.length} />
                    {/* Dots in HTML, so they stay round however the drawing stretches. */}
                    {values.map((point) =>
                        point.partial || mode === "few" ? (
                            <span
                                key={point.label}
                                className={`chart-point ${point.partial ? "chart-point-partial" : "chart-point-hollow"}`}
                                style={{
                                    left: `${left(point)}%`,
                                    top: `${yPercent(point.value, top)}%`,
                                }}
                                aria-hidden="true"
                            />
                        ) : null,
                    )}
                    {shown ? (
                        <span
                            className="chart-point chart-point-active"
                            style={{
                                left: `${left(shown)}%`,
                                top: `${yPercent(shown.value, top)}%`,
                            }}
                            aria-hidden="true"
                        />
                    ) : null}
                    {/* The active point's figure beside the crosshair, on whichever side has
              room, as the Sources chart does. Its visible parts are hidden from
              assistive technology, which hears the one sentence instead. */}
                    <div
                        className="chart-tooltip"
                        role="status"
                        data-open={shown ? true : undefined}
                        data-side={activeX > PLOT_WIDTH / 2 ? "left" : "right"}
                        style={shown ? { left: `${(activeX / PLOT_WIDTH) * 100}%` } : undefined}
                    >
                        {shown ? (
                            <>
                                <p className="chart-tooltip-day" aria-hidden="true">
                                    {bucketText(shown.label, bucket, t, shown.partial)}
                                </p>
                                <p className="chart-tooltip-value" aria-hidden="true">
                                    {shown.value.toLocaleString(locale)} {unit}
                                </p>
                                {shown.imported ? (
                                    <p className="chart-tooltip-imported" aria-hidden="true">
                                        {importedName(shown.imported)}
                                    </p>
                                ) : null}
                                <span className="visually-hidden">{`${bucketText(shown.label, bucket, t, shown.partial)}: ${shown.value.toLocaleString(locale)} ${unit}${shownFrom}`}</span>
                            </>
                        ) : null}
                    </div>
                </div>
                <p className="chart-x-labels" aria-hidden="true">
                    <span>{bucketText(points[0]!.label, bucket, t)}</span>
                    <span>{bucketText(points[points.length - 1]!.label, bucket, t)}</span>
                </p>
            </div>
        </ChartFrame>
    );
}
