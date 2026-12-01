import type { Meta, StoryObj } from "@storybook/react";
import { RangePicker } from "./range-picker.tsx";

const meta: Meta<typeof RangePicker> = { title: "Dashboard/RangePicker", component: RangePicker };
export default meta;

type Story = StoryObj<typeof RangePicker>;

const base = {
    bounds: { first: "2026-03-10", today: "2026-09-20" },
    path: "/projects/example/locations",
};

export const ThirtyDays: Story = {
    args: { ...base, scope: { range: { kind: "preset", days: 30 }, filters: [] } },
};
export const AllTime: Story = { args: { ...base, scope: { range: { kind: "all" }, filters: [] } } };
export const CustomRange: Story = {
    args: {
        ...base,
        scope: { range: { kind: "custom", from: "2026-08-01", to: "2026-08-31" }, filters: [] },
    },
};
