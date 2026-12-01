import type { Meta, StoryObj } from "@storybook/react";
import { mockBreakdown } from "../lib/mocks/report.ts";
import type { Scope } from "../lib/scope.ts";
import { NOW, projectContext } from "../lib/test-fixtures.ts";
import { PagesView } from "./pages.tsx";

// A website's Pages report: its tabs,
// a filter in force, the trend of the top five and the table of every page.
const meta: Meta<typeof PagesView> = {
    title: "Screens/Pages",
    component: PagesView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof PagesView>;

const FILTERED: Scope = {
    range: { kind: "preset", days: 30 },
    filters: [{ dimension: "country", value: "CA" }],
};
const base = {
    context: projectContext(),
    scope: FILTERED,
    bounds: { first: "2026-03-01", today: NOW.slice(0, 10) },
};
const day = (offset: number) =>
    new Date(Date.UTC(2026, 8, 21) + offset * 86_400_000).toISOString().slice(0, 10);
const PATHS = ["/", "/pricing", "/docs/guide/install-web", "/signup", "/demo"];

export const TopPages: Story = {
    args: {
        ...base,
        view: "top",
        pages: {
            scope: {
                from: day(-29),
                to: day(0),
                previous: { from: day(-59), to: day(-30) },
                filters: FILTERED.filters,
            },
            rows: [
                { path: "/", views: 24180, previousViews: 21200, visitors: 3890 },
                { path: "/pricing", views: 8420, previousViews: 6900, visitors: 1410 },
                {
                    path: "/docs/guide/install-web",
                    views: 5910,
                    previousViews: 5470,
                    visitors: 980,
                },
                { path: "/signup", views: 4210, previousViews: 3540, visitors: 870 },
                { path: "/demo", views: 3850, previousViews: 3970, visitors: 640 },
                { path: "/docs/", views: 3110, previousViews: 2960, visitors: 520 },
            ],
            rest: { rows: 38, views: 1204 },
            series: {
                bucket: "day",
                lines: PATHS.map((value, n) => ({
                    value,
                    points: Array.from({ length: 30 }, (_, i) => ({
                        label: day(i - 29),
                        value: Math.round((800 - n * 140) * (i % 7 > 4 ? 0.7 : 1) + i * (5 - n)),
                    })),
                })),
            },
            viewsFrom: null,
            visitorsFrom: null,
        },
    },
};

export const EntryPages: Story = {
    args: {
        ...base,
        scope: { ...FILTERED, filters: [] },
        view: "entry",
        breakdown: mockBreakdown(
            "entry",
            [
                ["/", 2050, 1980],
                ["/pricing", 610, 540],
                ["/docs/guide/install-web", 320, 300],
            ],
            { unrecorded: 0 },
        ),
    },
};
