import type { Meta, StoryObj } from "@storybook/react";
import { mockOverview } from "../lib/mocks/overview.ts";
import { OverviewView } from "./overview.tsx";

// The Overview in every shape the chart rules distinguish, from the same mock
// data the route tests use.
const meta: Meta<typeof OverviewView> = {
    title: "Screens/Overview",
    component: OverviewView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof OverviewView>;

export const FirstEvent: Story = { args: mockOverview("first-run") };
export const OneDay: Story = { args: mockOverview("one-day") };
export const AFewDays: Story = { args: mockOverview("few") };
export const ThirtyDays: Story = { args: mockOverview("many") };
