import type { Meta, StoryObj } from "@storybook/react";
import { MultiLineChart, type MultiSeries } from "./multi-line-chart.tsx";

const meta: Meta<typeof MultiLineChart> = {
    title: "Charts/MultiLineChart",
    component: MultiLineChart,
};
export default meta;

type Story = StoryObj<typeof MultiLineChart>;

const START = Date.UTC(2026, 8, 20);
const day = (offset: number) => new Date(START + offset * 86_400_000).toISOString().slice(0, 10);

const COUNTRIES = ["United States", "Canada", "United Kingdom", "Germany", "Brazil"];

// A weekly rhythm per line, deterministic so the stories never move.
function byDay(days: number, names = COUNTRIES): MultiSeries {
    return {
        bucket: "day",
        lines: names.map((label, n) => ({
            value: label,
            label,
            points: Array.from({ length: days }, (_, i) => ({
                label: day(i - days + 1),
                value: Math.round(
                    (60 - n * 11) * (1 + i / days) * (i % 7 === 5 || i % 7 === 6 ? 0.7 : 1),
                ),
            })),
        })),
    };
}

const base = { title: "Visitors by country", unit: "visitors" };

export const FiveCountriesThirtyDays: Story = { args: { ...base, series: byDay(30) } };
export const OneLine: Story = { args: { ...base, series: byDay(30, ["Canada"]) } };
export const AFewDays: Story = { args: { ...base, series: byDay(5) } };
export const OneDay: Story = { args: { ...base, series: byDay(1, ["Canada", "Brazil"]) } };
export const WeeksCutByTheRange: Story = {
    args: {
        ...base,
        series: {
            bucket: "week",
            lines: COUNTRIES.slice(0, 3).map((label, n) => ({
                value: label,
                label,
                points: Array.from({ length: 16 }, (_, i) => ({
                    label: day(-7 * (15 - i) - 6),
                    value: (i === 0 ? 0.4 : 1) * (300 - n * 70) + i * 10,
                    ...(i === 0 ? { partial: true as const } : {}),
                })),
            })),
        },
    },
};
export const Empty: Story = { args: { ...base, series: { bucket: "day", lines: [] } } };
