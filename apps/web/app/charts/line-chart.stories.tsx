import type { Meta, StoryObj } from "@storybook/react";
import { LineChart } from "./line-chart.tsx";
import { bucketFor, bucketSeries, type Point } from "./states.ts";

const meta: Meta<typeof LineChart> = { title: "Charts/LineChart", component: LineChart };
export default meta;

type Story = StoryObj<typeof LineChart>;

const START = Date.UTC(2026, 8, 1);
const day = (offset: number) => new Date(START + offset * 86_400_000).toISOString().slice(0, 10);

// A gentle rise with a weekly rhythm, deterministic so the stories never move.
function series(days: number, base = 40): { day: string; value: number }[] {
    return Array.from({ length: days }, (_, i) => ({
        day: day(i - days + 1),
        value: Math.round(
            base + i * (base / days) + (i % 7 === 5 || i % 7 === 6 ? -base * 0.3 : base * 0.1),
        ),
    }));
}

const asPoints = (rows: { day: string; value: number | null }[]): Point[] =>
    rows.map(({ day, value }) => ({ label: day, value }));

const base = { title: "Visitors per day", unit: "visitors" };

export const FirstEvent: Story = {
    args: {
        ...base,
        points: [],
        status: { kind: "first-run", installHref: "/projects/example/setup" },
    },
};
export const NoMatch: Story = {
    args: {
        ...base,
        points: [],
        status: {
            kind: "no-match",
            people: "visitors",
            filters: ["Country: Portugal"],
            range: "in the last 30 days",
            clearHref: "/projects/example",
        },
    },
};
export const Loading: Story = { args: { ...base, points: [], status: { kind: "loading" } } };
export const Failed: Story = {
    args: {
        ...base,
        points: [],
        status: { kind: "error", message: "The figures could not be loaded.", onRetry: () => {} },
    },
};
export const OneDay: Story = { args: { ...base, points: [{ label: day(0), value: 37 }] } };
export const AFewDays: Story = {
    args: {
        ...base,
        points: asPoints([
            ...series(5).slice(0, 2),
            { day: day(-2), value: null },
            ...series(5).slice(3),
        ]),
    },
};
export const NinetyDays: Story = { args: { ...base, points: asPoints(series(90)) } };
export const AYearByWeek: Story = {
    args: {
        ...base,
        title: "Visitors per week",
        points: bucketSeries(series(364), bucketFor(364)),
    },
};
export const AllZeros: Story = {
    args: { ...base, points: asPoints(series(10).map((row) => ({ ...row, value: 0 }))) },
};
