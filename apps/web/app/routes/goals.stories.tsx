import type { Meta, StoryObj } from "@storybook/react";
import type { Goal, GoalsReport } from "../lib/goals.ts";
import type { Scope } from "../lib/scope.ts";
import { asRole, NOW, projectContext } from "../lib/test-fixtures.ts";
import { EditGoalView } from "./goal-edit.tsx";
import { NewGoalView } from "./goal-new.tsx";
import { GoalsView } from "./goals.tsx";

// Goals: the report,
// with a menu on each goal, and the pages that add a goal and change one.
const meta: Meta<typeof GoalsView> = {
    title: "Screens/Goals",
    component: GoalsView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof GoalsView>;

const SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const BOUNDS = { first: "2026-03-01", today: NOW.slice(0, 10) };
const SIGNUP: Goal = {
    id: "g1",
    name: "Signed up",
    kind: "event",
    eventName: "newsletter_signup",
    propertyKey: null,
    propertyValue: null,
    path: null,
    filling: false,
};
const PURCHASE: Goal = {
    id: "g2",
    name: "Purchase",
    kind: "event",
    eventName: "checkout_completed",
    propertyKey: "plan",
    propertyValue: "team",
    path: null,
    revenueKey: "amount",
    revenueCurrency: "USD",
    filling: false,
};
const RECIPES: Goal = {
    id: "g3",
    name: "Opened a recipe",
    kind: "page",
    eventName: null,
    propertyKey: null,
    propertyValue: null,
    path: "/recipes/*",
    filling: true,
};

const days = (values: number[]) =>
    values.map((value, index) => ({
        label: `2026-09-${String(index + 1).padStart(2, "0")}`,
        value,
    }));
const REPORT: GoalsReport = {
    scope: {
        from: "2026-08-23",
        to: "2026-09-21",
        previous: { from: "2026-07-24", to: "2026-08-22" },
        filters: [],
    },
    goals: [
        {
            id: "g1",
            name: "Signed up",
            completions: 412,
            conversions: 388,
            conversionRate: 0.041,
            previousConversions: 301,
            filling: false,
        },
        {
            id: "g2",
            name: "Purchase",
            completions: 96,
            conversions: 91,
            conversionRate: 0.0096,
            previousConversions: 104,
            filling: false,
            revenue: 8730,
            previousRevenue: 9120,
            currency: "USD",
        },
        {
            id: "g3",
            name: "Opened a recipe",
            completions: 0,
            conversions: 0,
            conversionRate: 0,
            previousConversions: 0,
            filling: true,
        },
    ],
    series: {
        bucket: "day",
        lines: [
            { value: "g1", points: days([10, 14, 12, 18, 16, 21, 19, 24]) },
            { value: "g2", points: days([3, 2, 4, 3, 5, 2, 4, 3]) },
        ],
    },
    goalFrom: null,
};

const context = asRole(projectContext(), "write");

export const Report: Story = {
    args: {
        context,
        scope: SCOPE,
        bounds: BOUNDS,
        report: REPORT,
        goals: [SIGNUP, PURCHASE, RECIPES],
        error: null,
    },
};

/** A Read member: the same report, with nothing to add or change. */
export const ReadOnly: Story = {
    args: { ...Report.args, context: asRole(projectContext(), "read") },
};

export const NoGoalsYet: Story = {
    args: {
        ...Report.args,
        report: { ...REPORT, goals: [], series: { bucket: "day", lines: [] } },
        goals: [],
    },
};

export const DeleteRefused: Story = {
    args: {
        ...Report.args,
        error: "“Signed up” is a step in the funnel “Signup”. Take it out of the funnel first.",
    },
};

export const NewGoal: Story = {
    render: () => <NewGoalView context={context} back="/projects/p-site/goals" error={null} />,
};

export const EditGoal: Story = {
    render: () => (
        <EditGoalView
            context={context}
            goal={PURCHASE}
            back="/projects/p-site/goals"
            error={null}
        />
    ),
};

export const EditGoalRefused: Story = {
    render: () => (
        <EditGoalView
            context={context}
            goal={PURCHASE}
            back="/projects/p-site/goals"
            error="A goal named “Purchase” already exists."
        />
    ),
};

/** Opened by address with a role that may not change goals. */
export const NewGoalAsRead: Story = {
    render: () => (
        <NewGoalView
            context={asRole(projectContext(), "read")}
            back="/projects/p-site/goals"
            error={null}
        />
    ),
};
