import type { Meta, StoryObj } from "@storybook/react";
import { mockBreakdown } from "../lib/mocks/report.ts";
import type { Scope } from "../lib/scope.ts";
import { APP, NOW, projectContext, SITE } from "../lib/test-fixtures.ts";
import { ScreensView } from "./screens.tsx";

const meta: Meta<typeof ScreensView> = {
    title: "Screens/Screens",
    component: ScreensView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof ScreensView>;

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const base = {
    context: projectContext({ ...APP, lastEventAt: SITE.lastEventAt }),
    scope: THIRTY,
    bounds: { first: "2026-03-01", today: NOW.slice(0, 10) },
};
const day = (offset: number) =>
    new Date(Date.UTC(2026, 8, 21) + offset * 86_400_000).toISOString().slice(0, 10);

export const MostViewed: Story = {
    args: {
        ...base,
        view: "top",
        pages: {
            scope: {
                from: day(-29),
                to: day(0),
                previous: { from: day(-59), to: day(-30) },
                filters: [],
            },
            rows: [
                { path: "Notes", views: 9120, previousViews: 8700, visitors: 2210 },
                { path: "Note editor", views: 6340, previousViews: 6020, visitors: 1980 },
                { path: "Share", views: 1210, previousViews: 1100, visitors: 640 },
                { path: "Settings", views: 480, previousViews: 520, visitors: 310 },
                { path: "Sync status", views: 220, previousViews: 160, visitors: 140 },
            ],
            rest: { rows: 0, views: 0 },
            series: {
                bucket: "day",
                lines: ["Notes", "Note editor", "Share"].map((value, n) => ({
                    value,
                    points: Array.from({ length: 30 }, (_, i) => ({
                        label: day(i - 29),
                        value: Math.round((300 - n * 90) * (i % 7 > 4 ? 0.6 : 1.1)),
                    })),
                })),
            },
            viewsFrom: null,
            visitorsFrom: null,
        },
    },
};

export const FirstScreens: Story = {
    args: {
        ...base,
        view: "entry",
        breakdown: mockBreakdown(
            "entry",
            [
                ["Notes", 2050, 1980],
                ["Onboarding", 260, 210],
                ["Note editor", 70, 64],
            ],
            { unrecorded: 12 },
        ),
    },
};
