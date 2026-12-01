import { SegmentedLinks } from "deasil-components";
import { MultiLineChart } from "../charts/multi-line-chart.tsx";
import { clipToProject, type Bucket, type Point } from "../charts/states.ts";
import type { GoalChart } from "../lib/goals.ts";
import { useT } from "../i18n/react.tsx";

/** A goal's figures per bucket, as the API answers with a goal chosen. */
export type GoalPoint = {
    label: string;
    conversions: number | null;
    rate: number | null;
    partial?: true;
};
export type GoalSeries = {
    bucket: Bucket;
    lines: { value: string; points: GoalPoint[] }[];
    other: GoalPoint[] | null;
};

const pointsOf = (points: GoalPoint[], chart: GoalChart): Point[] =>
    points.map((point) => ({
        label: point.label,
        value: chart === "rate" ? point.rate : point.conversions,
        ...(point.partial ? { partial: true as const } : {}),
    }));

/**
 * The trend of a report with a goal chosen: the goal's conversion rate for each
 * charted value, or its conversions, chosen by a toggle above the chart that
 * lives in the address. The lines are the report's own, in its order, so each
 * keeps the colour its row's swatch has.
 */
export function GoalTrend({
    goalName,
    by,
    chart,
    series,
    labelOf,
    hrefFor,
    otherLabel,
    createdAt,
}: {
    goalName: string;
    // The dimension, as the title reads it: "browser", "version".
    by: string;
    chart: GoalChart;
    series: GoalSeries;
    labelOf: (value: string) => string;
    hrefFor: (chart: GoalChart) => string;
    // The name of the line for every other value, when there is one.
    otherLabel?: string;
    createdAt: string;
}) {
    const ta = useT("analyses");
    const td = useT("dashboard");
    const title =
        chart === "rate"
            ? ta("rateTo", { goal: goalName, by })
            : ta("conversionsTo", { goal: goalName, by });
    const clip = (points: Point[]) => clipToProject(points, series.bucket, createdAt);
    return (
        <>
            <SegmentedLinks
                aria-label={ta("goalChart")}
                items={[
                    {
                        href: hrefFor("rate"),
                        label: td("conversionRate"),
                        current: chart === "rate",
                    },
                    {
                        href: hrefFor("conversions"),
                        label: td("conversions"),
                        current: chart === "conversions",
                    },
                ]}
            />
            <MultiLineChart
                title={title}
                unit={chart === "rate" ? ta("percentConverted") : ta("wordConversions")}
                // Rates do not add up over days, so the drawing is described by its title.
                {...(chart === "rate" ? { description: title } : {})}
                series={{
                    bucket: series.bucket,
                    lines: series.lines.map((line) => ({
                        value: line.value,
                        label: labelOf(line.value),
                        points: clip(pointsOf(line.points, chart)),
                    })),
                }}
                {...(series.other && otherLabel
                    ? { other: { label: otherLabel, points: clip(pointsOf(series.other, chart)) } }
                    : {})}
            />
        </>
    );
}
