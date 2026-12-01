import type { Meta, StoryObj } from "@storybook/react";
import { ReportTable, type ReportRow } from "./report-table.tsx";

const meta: Meta<typeof ReportTable> = { title: "Charts/ReportTable", component: ReportTable };
export default meta;

type Story = StoryObj<typeof ReportTable>;

const COUNTRIES: [string, string, number, number][] = [
    ["US", "United States", 4812, 4296],
    ["CA", "Canada", 2104, 2023],
    ["GB", "United Kingdom", 1388, 1431],
    ["DE", "Germany", 1021, 937],
    ["BR", "Brazil", 806, 666],
    ["FR", "France", 640, 646],
    ["IN", "India", 512, 0],
];

const rows: ReportRow[] = COUNTRIES.map(([value, label, count, previous], index) => ({
    value,
    label,
    count,
    previous,
    href: `?filter=country%3A${value}`,
    ...(index < 5 ? { series: index + 1 } : {}),
}));

const base = {
    caption: "Visitors by country",
    nameHeading: "Country",
    valueHeading: "Visitors",
    denominator: 11283,
    filterWord: "country",
};

export const AFewCountries: Story = { args: { ...base, rows, previousTitle: "previous 30 days" } };
export const AllTime: Story = {
    args: { ...base, rows: rows.map((row) => ({ ...row, previous: null })), previousTitle: null },
};
export const ManyRows: Story = {
    args: {
        ...base,
        previousTitle: "previous 90 days",
        denominator: 30000,
        rows: Array.from({ length: 80 }, (_, i) => ({
            value: `source-${i}`,
            label: `source-${i}.example`,
            count: 900 - i * 10,
            previous: 850 - i * 9,
            href: `?filter=source%3Asource-${i}.example`,
        })),
    },
};
