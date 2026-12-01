import type { Meta, StoryObj } from "@storybook/react";
import type { Goal } from "../lib/goals.ts";
import type { Scope } from "../lib/scope.ts";
import { asRole, NOW, projectContext } from "../lib/test-fixtures.ts";
import { EditFunnelView } from "./funnel-edit.tsx";
import { NewFunnelView } from "./funnel-new.tsx";
import { FunnelsView, type Funnel, type FunnelReport } from "./funnels.tsx";

// The Funnels report: a tab per funnel and the chosen funnel's steps, with its menu, and
// the pages that add a funnel and change one.
const meta: Meta<typeof FunnelsView> = {
    title: "Screens/Funnels",
    component: FunnelsView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof FunnelsView>;

const SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const goal = (id: string, name: string, path: string | null): Goal => ({
    id,
    name,
    kind: path ? "page" : "event",
    eventName: path ? null : id,
    propertyKey: null,
    propertyValue: null,
    path,
    filling: false,
});
const GOALS = [
    goal("g1", "Visited pricing", "/pricing"),
    goal("g2", "Started signup", "/signup"),
    goal("signup_complete", "Created account", null),
    goal("event_ingested", "Sent first event", null),
];
const SIGNUP: Funnel = {
    id: "f1",
    name: "Signup",
    goalIds: ["g1", "g2", "signup_complete", "event_ingested"],
    window: "1d",
};
const UPGRADE: Funnel = {
    id: "f2",
    name: "Upgrade",
    goalIds: ["g1", "signup_complete", "event_ingested"],
    window: "7d",
};
const REPORT: FunnelReport = {
    scope: { from: "2026-08-23", to: "2026-09-21", previous: null, filters: [] },
    steps: [
        { goalId: "g1", name: "Visited pricing", visitors: 2140, withheld: false },
        { goalId: "g2", name: "Started signup", visitors: 612, withheld: false },
        { goalId: "signup_complete", name: "Created account", visitors: 388, withheld: false },
        { goalId: "event_ingested", name: "Sent first event", visitors: 201, withheld: false },
    ],
    window: "1d",
    from: "2026-08-23",
};

const context = asRole(projectContext(), "write");
const BACK = "/projects/p-site/funnels";

export const Signup: Story = {
    args: {
        context,
        scope: SCOPE,
        bounds: { first: "2026-03-01", today: NOW.slice(0, 10) },
        goals: GOALS,
        funnels: [SIGNUP, UPGRADE],
        chosen: "f1",
        report: REPORT,
        error: null,
    },
};

/** A Read member: the same report, with nothing to add or change. */
export const ReadOnly: Story = {
    args: { ...Signup.args, context: asRole(projectContext(), "read") },
};

export const NoFunnelsYet: Story = {
    args: { ...Signup.args, funnels: [], chosen: null, report: null },
};

export const NoGoalsYet: Story = {
    args: { ...Signup.args, goals: [], funnels: [], chosen: null, report: null },
};

export const NewFunnel: Story = {
    render: () => <NewFunnelView context={context} goals={GOALS} back={BACK} error={null} />,
};

export const EditFunnel: Story = {
    render: () => (
        <EditFunnelView
            context={context}
            goals={GOALS}
            funnel={SIGNUP}
            back={`${BACK}?funnel=f1`}
            error={null}
        />
    ),
};

export const EditFunnelRefused: Story = {
    render: () => (
        <EditFunnelView
            context={context}
            goals={GOALS}
            funnel={SIGNUP}
            back={`${BACK}?funnel=f1`}
            error="A funnel has 2 to 8 steps."
        />
    ),
};
