import type { Meta, StoryObj } from "@storybook/react";
import { ACCOUNT, asRole } from "../lib/test-fixtures.ts";
import type { AccountUsage } from "../lib/usage.ts";
import { UsageView } from "./account-usage.tsx";

const meta: Meta<typeof UsageView> = {
    title: "Screens/Plan and usage",
    component: UsageView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof UsageView>;

const TRIAL: AccountUsage = {
    plan: "trial",
    trialEndsAt: null,
    month: "2026-10",
    events: 118_000,
    limit: null,
    pauseAt: 6_000_000,
    fits: "growth",
    state: "ok",
    projects: [
        { id: "p1", name: "mysite.test", events: 86_412 },
        { id: "p2", name: "Tab Tidy", events: 22_340 },
        { id: "p3", name: "My App", events: 9105 },
    ],
    months: [
        { month: "2026-05", events: 0, over: false },
        { month: "2026-06", events: 12_000, over: false },
        { month: "2026-07", events: 61_330, over: false },
        { month: "2026-08", events: 112_014, over: true },
        { month: "2026-09", events: 104_220, over: false },
    ],
};

export const Trial: Story = { args: { context: ACCOUNT, usage: TRIAL } };
export const OverThePlan: Story = {
    args: {
        context: ACCOUNT,
        usage: {
            ...TRIAL,
            plan: "starter",
            limit: 100_000,
            pauseAt: 120_000,
            events: 104_000,
            state: "over",
        },
    },
};
export const Paused: Story = {
    args: {
        context: ACCOUNT,
        usage: {
            ...TRIAL,
            plan: "starter",
            limit: 100_000,
            pauseAt: 120_000,
            events: 121_000,
            state: "paused",
        },
    },
};
export const AsAWriter: Story = { args: { context: asRole(ACCOUNT, "write"), usage: TRIAL } };
