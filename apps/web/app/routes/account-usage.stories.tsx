import type { Meta, StoryObj } from "@storybook/react";
import type { Usage } from "../../../api/src/usage/usage.ts";
import { ACCOUNT, asRole } from "../lib/test-fixtures.ts";
import { UsageView } from "./account-usage.tsx";

const meta: Meta<typeof UsageView> = {
    title: "Screens/Usage",
    component: UsageView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof UsageView>;

const USAGE: Usage = {
    month: "2026-10",
    events: 118_000,
    projects: [
        { id: "p1", name: "mysite.test", events: 86_412 },
        { id: "p2", name: "Tab Tidy", events: 22_340 },
        { id: "p3", name: "My App", events: 9105 },
    ],
    months: [
        { month: "2026-05", events: 0 },
        { month: "2026-06", events: 12_000 },
        { month: "2026-07", events: 61_330 },
        { month: "2026-08", events: 112_014 },
        { month: "2026-09", events: 104_220 },
    ],
};

export const Usage_: Story = { name: "Usage", args: { context: ACCOUNT, usage: USAGE } };
export const NoProjectsYet: Story = {
    args: { context: ACCOUNT, usage: { ...USAGE, events: 0, projects: [] } },
};
export const AsAReader: Story = { args: { context: asRole(ACCOUNT, "read"), usage: USAGE } };
