import { useLocale, useT, type Translator } from "../i18n/react.tsx";
import { LinePath } from "@visx/shape";
import { useId, useState } from "react";
import { ToggleButton } from "react-aria-components";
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
import { bucketText, chartMode, touchesPartial, type Bucket, type Point } from "./states.ts";

/** The five categorical colours, in their fixed order (tokens.css --chart-1 … --chart-5). */
export const SERIES_COLOURS = 5;

export type MultiLine = { value: string; label: string; points: Point[] };
// Everything beyond the five, as one line.
const OTHER = "\u0000other";
export type MultiSeries = { bucket: Bucket; lines: MultiLine[] };

function figure(value: number | null, t: Translator<"dashboard">): string {
    return value === null ? t("noData") : value.toLocaleString(t.locale);
}

function Table({ title, series }: { title: string; series: MultiSeries }) {
    const t = useT("dashboard");
    const first = series.lines[0]?.points ?? [];
    return (
        <table className="chart-table">
            <caption className="visually-hidden">{title}</caption>
            <thead>
                <tr>
                    <th scope="col">{t("date")}</th>
                    {series.lines.map((line) => (
                        <th scope="col" className="numeric" key={line.value}>
                            {line.label}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {first.map((point, index) => (
                    <tr key={point.label}>
                        <th scope="row">
                            {bucketText(point.label, series.bucket, t, point.partial)}
                        </th>
                        {series.lines.map((line) => (
                            <td className="numeric" data-label={line.label} key={line.value}>
                                {figure(line.points[index]?.value ?? null, t)}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function summary(
    title: string,
    unit: string,
    series: MultiSeries,
    t: Translator<"dashboard">,
): string {
    const totals = series.lines.map(
        (line) =>
            `${line.label} ${line.points.reduce((sum, point) => sum + (point.value ?? 0), 0).toLocaleString(t.locale)}`,
    );
    return t("linesTotal", { title, totals: totals.join(", "), unit });
}

/**
 * Up to five series over time, in the fixed categorical order: each
 * line keeps the colour of its place in the order the caller gives, so a table
 * sorted differently below never repaints one. A legend names them, and each
 * entry hides or shows its line, so one large line need not flatten the rest:
 * the scale follows the lines shown. A crosshair
 * names every shown line's figure at the point under the pointer or the arrow
 * keys, largest first.
 */
export function MultiLineChart({
    title,
    unit,
    series,
    status = { kind: "ready" },
    importedHidden,
    other,
    description,
}: {
    title: string;
    unit: string;
    series: MultiSeries;
    status?: FrameStatus;
    // Imported history was left out under a filter.
    importedHidden?: boolean;
    // Everything beyond the five lines, drawn dashed in the muted text colour
    // rather than a sixth hue.
    other?: { label: string; points: Point[] };
    // What the drawing says to a screen reader, when totals over the range
    // would mislead (shares do not add up over days).
    description?: string;
}) {
    const t = useT("dashboard");
    const locale = useLocale();
    const importedName = useImportedName();
    const note = importedHidden ? t("importedHidden") : undefined;
    const [active, setActive] = useState<number | null>(null);
    // In the page only: a reload shows every line again, and the URL never carries it.
    const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
    const legendId = useId();
    const lines: MultiLine[] = [
        ...series.lines.slice(0, SERIES_COLOURS),
        ...(other ? [{ value: OTHER, label: other.label, points: other.points }] : []),
    ];
    const colourOf = (line: MultiLine) =>
        line.value === OTHER ? "chart-color-other" : `chart-color-${lines.indexOf(line) + 1}`;
    // The chart stays mounted when a custom range or a map click brings new
    // lines, so what was hidden is read against the lines it has now: values no
    // longer drawn are ignored, and if every line now drawn was hidden, they all
    // show again rather than leave an empty chart.
    const everyHidden = lines.length > 0 && lines.every((line) => hidden.has(line.value));
    const isShown = (line: MultiLine) => everyHidden || !hidden.has(line.value);
    const visible = lines.filter(isShown);
    const labels = lines[0]?.points ?? [];
    // A bucket counts as known when any line has a figure for it; the chart's
    // mode (empty, single, few, many) follows from those, as LineChart's does.
    const presence = labels.map((point, index) => ({
        label: point.label,
        value: lines.some((line) => line.points[index]?.value != null) ? 1 : null,
    }));
    const mode = chartMode(presence);
    const allKnown = presence.flatMap((point, index) => (point.value === null ? [] : [index]));
    // The crosshair stops only where a shown line has a figure.
    const shownKnown = allKnown.filter((index) =>
        visible.some((line) => line.points[index]?.value != null),
    );
    const known = shownKnown.length > 0 ? shownKnown : allKnown;
    const shown = { bucket: series.bucket, lines };

    // The last line shown stays: a chart is never emptied from its own legend.
    const toggle = (value: string) =>
        setHidden((current) => {
            const next = new Set(
                everyHidden
                    ? []
                    : [...current].filter((each) => lines.some((line) => line.value === each)),
            );
            if (next.has(value)) next.delete(value);
            else if (visible.length > 1) next.add(value);
            return next;
        });

    if (status.kind !== "ready") return <ChartFrame title={title} note={note} status={status} />;

    if (mode === "empty") {
        return (
            <ChartFrame title={title} note={note}>
                <p className="muted">{t("noDataYet")}</p>
            </ChartFrame>
        );
    }

    if (mode === "single") {
        const index = known[0]!;
        const when = bucketText(labels[index]!.label, series.bucket, t, labels[index]!.partial);
        return (
            <ChartFrame title={title} note={note} table={<Table title={title} series={shown} />}>
                <ul className="chart-single-list">
                    {lines.map((line) => (
                        <li key={line.value}>
                            <span className={`chart-swatch ${colourOf(line)}`} aria-hidden="true" />
                            {t("singleLine", {
                                label: line.label,
                                value: figure(line.points[index]?.value ?? null, t),
                                unit,
                                day: when,
                            })}
                        </li>
                    ))}
                </ul>
            </ChartFrame>
        );
    }

    const ticks = niceTicks(
        Math.max(0, ...visible.flatMap((line) => line.points.map((point) => point.value ?? 0))),
    );
    const top = ticks[2];
    const left = (index: number) => xPercent(index, labels.length);
    const xAt = (index: number) => (left(index) / 100) * PLOT_WIDTH;
    // Every line shares its buckets, so the first line's say which are imported.
    const runs = importedRuns(series.lines[0]?.points ?? []);
    const importedAt = active === null ? undefined : series.lines[0]?.points[active]?.imported;
    const yOf = (point: Point) => (yPercent(point.value ?? 0, top) / 100) * PLOT_HEIGHT;

    function step(direction: 1 | -1) {
        const at = known.indexOf(active ?? known[0]!);
        const next = known[Math.min(known.length - 1, Math.max(0, at + direction))];
        if (next !== undefined) setActive(next);
    }

    function nearest(event: React.PointerEvent<SVGSVGElement>) {
        const box = event.currentTarget.getBoundingClientRect();
        if (!box.width) return;
        const scaled = ((event.clientX - box.left) / box.width) * PLOT_WIDTH;
        let best = known[0]!;
        for (const index of known)
            if (Math.abs(xAt(index) - scaled) < Math.abs(xAt(best) - scaled)) best = index;
        setActive(best);
    }

    const at = active === null ? null : labels[active];
    const rows =
        active === null
            ? []
            : visible
                  .map((line) => ({
                      line,
                      n: lines.indexOf(line),
                      value: line.points[active]?.value ?? null,
                  }))
                  .filter(
                      (row): row is { line: MultiLine; n: number; value: number } =>
                          row.value !== null,
                  )
                  .sort((a, b) => b.value - a.value || a.n - b.n);
    const when = at ? bucketText(at.label, series.bucket, t, at.partial) : "";
    const activeX = active === null ? 0 : xAt(active);

    return (
        <ChartFrame title={title} note={note} table={<Table title={title} series={shown} />}>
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
                        aria-label={`${description ?? summary(title, unit, { bucket: series.bucket, lines: visible }, t)}${runs.length > 0 ? ` ${t("importedSummary")}` : ""}`}
                        aria-describedby={lines.length > 1 ? legendId : undefined}
                        tabIndex={0}
                        onFocus={() => setActive((current) => current ?? known[0] ?? null)}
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
                        <ImportedBands runs={runs} count={labels.length} />
                        {ticks.map((tick) => {
                            const y = (yPercent(tick, top) / 100) * PLOT_HEIGHT;
                            return (
                                <line
                                    key={tick}
                                    className="chart-gridline"
                                    x1={0}
                                    x2={PLOT_WIDTH}
                                    y1={y}
                                    y2={y}
                                />
                            );
                        })}
                        {active !== null ? (
                            <line
                                className="chart-crosshair"
                                x1={activeX}
                                x2={activeX}
                                y1={0}
                                y2={PLOT_HEIGHT}
                            />
                        ) : null}
                        {visible.map((line) => (
                            <g key={line.value}>
                                <LinePath<Point>
                                    className={`chart-series ${colourOf(line)}`}
                                    data={line.points}
                                    x={(_, index) => xAt(index)}
                                    y={yOf}
                                    defined={(point) => point.value !== null && !point.partial}
                                />
                                {/* Dashed into a partial bucket, as LineChart draws it. */}
                                {line.points.some((point) => point.partial) ? (
                                    <LinePath<Point>
                                        className={`chart-series ${colourOf(line)} chart-partial`}
                                        data={line.points}
                                        x={(_, index) => xAt(index)}
                                        y={yOf}
                                        defined={(point, index) =>
                                            point.value !== null &&
                                            touchesPartial(line.points, index)
                                        }
                                    />
                                ) : null}
                            </g>
                        ))}
                    </svg>
                    <ImportedLabels runs={runs} count={labels.length} />
                    {/* Dots in HTML, so they stay round however the drawing stretches. */}
                    {visible.map((line) =>
                        line.points.map((point, index) =>
                            point.value === null || (!point.partial && mode !== "few") ? null : (
                                <span
                                    key={`${line.value}-${point.label}`}
                                    className={`chart-point ${point.partial ? "chart-point-partial" : "chart-point-hollow"} ${colourOf(line)}`}
                                    style={{
                                        left: `${left(index)}%`,
                                        top: `${yPercent(point.value, top)}%`,
                                    }}
                                    aria-hidden="true"
                                />
                            ),
                        ),
                    )}
                    {active !== null
                        ? visible.map((line) =>
                              line.points[active]?.value != null ? (
                                  <span
                                      key={`active-${line.value}`}
                                      className={`chart-point chart-point-active ${colourOf(line)}`}
                                      style={{
                                          left: `${left(active)}%`,
                                          top: `${yPercent(line.points[active]!.value!, top)}%`,
                                      }}
                                      aria-hidden="true"
                                  />
                              ) : null,
                          )
                        : null}
                    <div
                        className="chart-tooltip"
                        role="status"
                        data-open={at ? true : undefined}
                        data-side={activeX > PLOT_WIDTH / 2 ? "left" : "right"}
                        style={at ? { left: `${(activeX / PLOT_WIDTH) * 100}%` } : undefined}
                    >
                        {at ? (
                            <>
                                <p className="chart-tooltip-day" aria-hidden="true">
                                    {when}
                                </p>
                                {importedAt ? (
                                    <p className="chart-tooltip-imported" aria-hidden="true">
                                        {importedName(importedAt)}
                                    </p>
                                ) : null}
                                <ul className="chart-tooltip-rows" aria-hidden="true">
                                    {rows.map(({ line, value }) => (
                                        <li key={line.value}>
                                            <span className={`chart-swatch ${colourOf(line)}`} />
                                            <span>{line.label}</span>
                                            <span className="chart-tooltip-value">
                                                {value.toLocaleString(locale)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                <span className="visually-hidden">
                                    {t("tooltipRows", {
                                        when,
                                        rows: `${rows.map(({ line, value }) => `${line.label} ${value.toLocaleString(locale)}`).join(", ")} ${unit}`,
                                    })}
                                </span>
                            </>
                        ) : null}
                    </div>
                </div>
                <p className="chart-x-labels" aria-hidden="true">
                    <span>{labels[0] ? bucketText(labels[0].label, series.bucket, t) : null}</span>
                    <span>
                        {labels.length > 0
                            ? bucketText(labels[labels.length - 1]!.label, series.bucket, t)
                            : null}
                    </span>
                </p>
            </div>
            {lines.length > 1 ? (
                <ul className="chart-legend" id={legendId} aria-label={t("chartLegend", { title })}>
                    {lines.map((line) => {
                        const on = isShown(line);
                        return (
                            <li key={line.value}>
                                <ToggleButton
                                    className="chart-legend-button"
                                    isSelected={on}
                                    isDisabled={on && visible.length === 1}
                                    onChange={() => toggle(line.value)}
                                >
                                    <span
                                        className={`chart-swatch ${colourOf(line)}`}
                                        aria-hidden="true"
                                    />
                                    {line.label}
                                </ToggleButton>
                            </li>
                        );
                    })}
                </ul>
            ) : null}
        </ChartFrame>
    );
}
