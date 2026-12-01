import { formatPercent } from "../i18n/format.ts";
import { useT } from "../i18n/react.tsx";
import type { Translator } from "../i18n/react.tsx";
import { LinePath } from "@visx/shape";
import { useId, useState } from "react";
import { ToggleButton } from "react-aria-components";
import { ChartFrame } from "./chart-frame.tsx";
import { SERIES_COLOURS } from "./multi-line-chart.tsx";
import { longestLabel, niceTicks, PLOT_HEIGHT, PLOT_WIDTH, xPercent, yPercent } from "./plot.ts";
import { bucketText } from "./states.ts";

export type Cohort = { cohortWeek: string; weekOffset: number; users: number };

export type CohortCell = { users: number; size: number; share: number; percent: number };

export type CohortGrid = {
    weeks: string[];
    offsets: number[];
    cell: (week: string, offset: number) => CohortCell | null;
};

const WEEK_MS = 7 * 86_400_000;

/**
 * The cohorts as the API sends them, read as a grid of week × weeks later.
 *
 * The API sends no row for a week nobody came back in, so a missing cell is
 * one of two different facts: "nobody came back" or "this cohort is not that
 * old yet", and printing 0% for the second is simply wrong. Given today, the
 * grid tells them apart: a week that has begun (cohorts are weeks starting on
 * the date they are named by, in UTC) reads 0%, and one still to come stays
 * missing. Without today it cannot, and every missing cell stays missing.
 */
export function cohortGrid(cohorts: Cohort[], now?: Date): CohortGrid {
    const weeks = [...new Set(cohorts.map((row) => row.cohortWeek))].sort();
    // Every week from 0 to the latest anyone reached, so a week nobody came back
    // in still has its column.
    const latest = Math.max(0, ...cohorts.map((row) => row.weekOffset));
    const offsets = Array.from({ length: latest + 1 }, (_, i) => i);

    const byKey = new Map(cohorts.map((row) => [`${row.cohortWeek}:${row.weekOffset}`, row]));
    const sizeOf = new Map(weeks.map((week) => [week, byKey.get(`${week}:0`)?.users ?? 0]));
    const reached = (week: string, offset: number) =>
        now !== undefined && Date.parse(`${week}T00:00:00Z`) + offset * WEEK_MS <= now.getTime();

    return {
        weeks,
        offsets,
        cell(week, offset) {
            const row = byKey.get(`${week}:${offset}`);
            if (!row && !reached(week, offset)) return null;

            const users = row?.users ?? 0;
            const size = sizeOf.get(week) ?? 0;
            const share = size === 0 ? 0 : users / size;
            return { users, size, share, percent: Math.round(share * 100) };
        },
    };
}

export type RetentionLine = {
    value: string;
    label: string;
    // One per offset in `offsets`, null where the cohort has no figure.
    points: (CohortCell | null)[];
};

/**
 * The cohorts the chart draws: the five most recent that have any week after
 * their first, each over weeks 1 onwards. Week 0 is left out of the drawing
 * because it is 100% for every cohort by definition: it says nothing, and it
 * would stretch the scale so far that the weeks people actually compare are
 * squeezed against the floor. The table keeps it.
 */
export function retentionLines(
    cohorts: Cohort[],
    t: Translator<"dashboard">,
    now?: Date,
): { lines: RetentionLine[]; offsets: number[]; total: number } {
    const grid = cohortGrid(cohorts, now);
    const later = grid.offsets.filter((offset) => offset > 0);
    const drawn = grid.weeks
        .filter((week) => later.some((offset) => grid.cell(week, offset) !== null))
        .slice(-SERIES_COLOURS);
    const last = Math.max(
        0,
        ...drawn.flatMap((week) => later.filter((offset) => grid.cell(week, offset) !== null)),
    );
    // Every week from 1 to the last one drawn, so a week nobody has a row for
    // still takes its place on the axis rather than closing the gap.
    const offsets = Array.from({ length: last }, (_, i) => i + 1);
    return {
        lines: drawn.map((week) => ({
            value: week,
            label: bucketText(week, "week", t),
            points: offsets.map((offset) => grid.cell(week, offset)),
        })),
        offsets,
        total: grid.weeks.length,
    };
}

function cellText(cell: CohortCell, t: Translator<"dashboard">): string {
    return t("retentionCell", {
        percent: formatPercent(t.locale, cell.share),
        users: cell.users,
        size: cell.size,
    });
}

function summary(lines: RetentionLine[], offsets: number[], t: Translator<"dashboard">): string {
    const share = (cell: CohortCell) => formatPercent(t.locale, cell.share);
    const parts = [...lines].reverse().map((line) => {
        const known = line.points.flatMap((cell, i) =>
            cell ? [{ cell, offset: offsets[i]! }] : [],
        );
        const first = known[0]!;
        const latest = known[known.length - 1]!;
        const head = { cohort: line.label, percent: share(first.cell), week: first.offset };
        return latest === first
            ? t("retentionCohortFirst", head)
            : t("retentionCohortLatest", {
                  ...head,
                  latest: share(latest.cell),
                  latestWeek: latest.offset,
              });
    });
    return t("retentionSummary", { cohorts: parts.join(" ") });
}

/**
 * Weekly cohort retention as one line per cohort over the weeks since its
 * first visit (retention chart, round 3). Lines rather than a shaded grid:
 * the question a cohort chart answers is how quickly people stop coming back
 * and whether newer cohorts hold on better than older ones, and that is a
 * shape over time, which a line shows and a heat scale hides behind colour
 * steps that are hard to compare. Lines also keep colour from being the only
 * signal: the legend names each cohort, the tooltip and the table print every
 * figure. The cap at five follows the fixed categorical order;
 * older cohorts stay in the table, and the chart says how many there are.
 */
export function RetentionChart({
    title,
    cohorts,
    table,
    now,
}: {
    title: string;
    cohorts: Cohort[];
    table: React.ReactNode;
    /** Today, to tell a week nobody came back in from one not reached yet (cohortGrid). */
    now?: Date;
}) {
    const t = useT("dashboard");
    const [active, setActive] = useState<number | null>(null);
    // In the page only, as on the other charts: a reload shows every cohort again.
    const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
    const legendId = useId();
    const { lines, offsets, total } = retentionLines(cohorts, t, now);

    if (lines.length === 0) {
        return (
            <ChartFrame title={title} table={table}>
                <p className="muted">{t("nobodyBack")}</p>
            </ChartFrame>
        );
    }

    const colourOf = (line: RetentionLine) => `chart-color-${lines.indexOf(line) + 1}`;
    const visible = lines.filter((line) => !hidden.has(line.value));
    const toggle = (value: string) =>
        setHidden((current) => {
            const next = new Set(current);
            if (next.has(value)) next.delete(value);
            else if (visible.length > 1) next.add(value);
            return next;
        });

    // The scale follows the cohorts shown, so one strong cohort hidden lets the
    // rest spread out; shares never pass 100%, so neither does the top.
    const ticks = niceTicks(
        Math.max(
            0,
            ...visible.flatMap((line) => line.points.map((cell) => (cell ? cell.share * 100 : 0))),
        ),
    );
    const top = ticks[2];
    const left = (index: number) => xPercent(index, offsets.length);
    const xAt = (index: number) => (left(index) / 100) * PLOT_WIDTH;
    const yOf = (cell: CohortCell | null) =>
        (yPercent((cell?.share ?? 0) * 100, top) / 100) * PLOT_HEIGHT;
    // The crosshair stops only at weeks a shown cohort has a figure for.
    const known = offsets.flatMap((_, index) =>
        visible.some((line) => line.points[index]) ? [index] : [],
    );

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

    const rows =
        active === null
            ? []
            : visible
                  .map((line) => ({
                      line,
                      n: lines.indexOf(line),
                      cell: line.points[active] ?? null,
                  }))
                  .filter(
                      (row): row is { line: RetentionLine; n: number; cell: CohortCell } =>
                          row.cell !== null,
                  )
                  .sort((a, b) => b.cell.share - a.cell.share || a.n - b.n);
    const when = active === null ? "" : t("weekAfterFirstVisit", { week: offsets[active]! });
    const tickText = (tick: number) => formatPercent(t.locale, tick / 100);
    const activeX = active === null ? 0 : xAt(active);

    return (
        <ChartFrame title={title} table={table}>
            <div className="chart-plot retention-plot">
                <ul
                    className="chart-y-labels"
                    aria-hidden="true"
                    data-longest={longestLabel(ticks.map(tickText))}
                >
                    {[...ticks].reverse().map((tick) => (
                        <li key={tick} style={{ top: `${yPercent(tick, top)}%` }}>
                            {tickText(tick)}
                        </li>
                    ))}
                </ul>
                <div className="chart-canvas">
                    <svg
                        className="chart-svg"
                        viewBox={`0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}`}
                        preserveAspectRatio="none"
                        role="img"
                        aria-label={summary(visible, offsets, t)}
                        aria-describedby={legendId}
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
                            <LinePath<CohortCell | null>
                                key={line.value}
                                className={`chart-series ${colourOf(line)}`}
                                data={line.points}
                                x={(_, index) => xAt(index)}
                                y={yOf}
                                // A week without a row breaks the line, as the table prints a dash.
                                defined={(cell) => cell !== null}
                            />
                        ))}
                    </svg>
                    {/* A dot on every figure: a cohort chart has a dozen weeks at most,
              and a cohort with one week back has no line to show otherwise.
              Dots in HTML, so they stay round however the drawing stretches. */}
                    {visible.map((line) =>
                        line.points.map((cell, index) =>
                            cell === null ? null : (
                                <span
                                    key={`${line.value}-${offsets[index]}`}
                                    className={`chart-point ${index === active ? "chart-point-active" : "chart-point-hollow"} ${colourOf(line)}`}
                                    style={{
                                        left: `${left(index)}%`,
                                        top: `${yPercent(cell.share * 100, top)}%`,
                                    }}
                                    aria-hidden="true"
                                />
                            ),
                        ),
                    )}
                    <div
                        className="chart-tooltip"
                        role="status"
                        data-open={active !== null ? true : undefined}
                        data-side={activeX > PLOT_WIDTH / 2 ? "left" : "right"}
                        style={
                            active !== null
                                ? { left: `${(activeX / PLOT_WIDTH) * 100}%` }
                                : undefined
                        }
                    >
                        {active !== null ? (
                            <>
                                <p className="chart-tooltip-day" aria-hidden="true">
                                    {when}
                                </p>
                                <ul className="chart-tooltip-rows" aria-hidden="true">
                                    {rows.map(({ line, cell }) => (
                                        <li key={line.value}>
                                            <span className={`chart-swatch ${colourOf(line)}`} />
                                            <span>{line.label}</span>
                                            <span className="chart-tooltip-value">
                                                {cellText(cell, t)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                                <span className="visually-hidden">
                                    {t("tooltipRows", {
                                        when,
                                        rows: rows
                                            .map(
                                                ({ line, cell }) =>
                                                    `${line.label} ${cellText(cell, t)}`,
                                            )
                                            .join(", "),
                                    })}
                                </span>
                            </>
                        ) : null}
                    </div>
                </div>
                <ul className="retention-x-ticks" aria-hidden="true">
                    {offsets.map((offset, index) => (
                        <li key={offset} style={{ left: `${left(index)}%` }}>
                            {offset}
                        </li>
                    ))}
                </ul>
                <p className="retention-x-title" aria-hidden="true">
                    {t("weeksSinceFirstVisit")}
                </p>
            </div>
            {/* A legend even for one cohort: the title says what is drawn, not
          which week's cohort it is. */}
            <ul className="chart-legend" id={legendId} aria-label={t("chartLegend", { title })}>
                {lines.map((line) => {
                    const on = !hidden.has(line.value);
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
            {total > lines.length ? (
                <p className="muted">
                    {lines.length === 1
                        ? t("cohortDrawn", { total })
                        : t("cohortsDrawn", { count: lines.length, total })}
                </p>
            ) : null}
        </ChartFrame>
    );
}
