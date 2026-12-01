import type { Meta, StoryObj } from "@storybook/react";
import type { Scope } from "../lib/scope.ts";
import { NOW, projectContext } from "../lib/test-fixtures.ts";
import { EventsView, type EventCounts } from "./events.tsx";

const meta: Meta<typeof EventsView> = {
    title: "Screens/Events",
    component: EventsView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof EventsView>;

const START = Date.parse(NOW);
const day = (ago: number) => new Date(START - ago * 86_400_000).toISOString().slice(0, 10);
const NAMES: [string, number, number | null][] = [
    ["page_view", 18204, 16620],
    ["affiliate_click", 612, 540],
    ["newsletter_signup", 41, 52],
    ["guide_scrolled", 33, 0],
    ["search_used", 27, 25],
    ["share_clicked", 12, 9],
];

const events: EventCounts = {
    scope: { from: day(29), to: day(0), previous: { from: day(59), to: day(30) }, filters: [] },
    rows: NAMES.map(([name, count, previous]) => ({ name, count, previous })),
    rest: { rows: 0, count: 0 },
    total: NAMES.reduce((sum, [, count]) => sum + count, 0),
    series: {
        bucket: "day",
        lines: NAMES.slice(0, 5).map(([name, count]) => ({
            value: name,
            points: Array.from({ length: 30 }, (_, i) => ({
                label: day(29 - i),
                value: Math.round((count / 30) * (i % 7 >= 5 ? 0.7 : 1.1)),
            })),
        })),
    },
    eventsFrom: null,
};

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };

export const ThirtyDays: Story = {
    args: {
        context: projectContext(),
        scope: THIRTY,
        bounds: { first: "2026-03-01", today: day(0) },
        events,
        activity: [],
    },
};
