import type { Meta, StoryObj } from "@storybook/react";
import { APP, EXTENSION, NOW, SITE } from "../lib/test-fixtures.ts";
import { FormSwitch } from "./form-switch.tsx";
import { ProjectCard } from "./project-card.tsx";
import { UsageStrip } from "./usage-strip.tsx";

// The pieces the dashboard's own pages are built from: a project's card in
// each health state, the usage strip on a trial and on a paid plan, and the
// switch that posts.
const meta: Meta = { title: "Dashboard pages/Pieces" };
export default meta;

type Story = StoryObj;

const usage = {
    plan: "trial" as const,
    trialEndsAt: null,
    month: "2026-09",
    events: 118_000,
    limit: null,
    pauseAt: 6_000_000,
    fits: "growth" as const,
    state: "ok" as const,
    projects: [],
    months: [],
};

export const ProjectCards: Story = {
    render: () => (
        <ul className="project-cards">
            <ProjectCard project={SITE} now={NOW} />
            <ProjectCard project={{ ...APP, lastEventAt: "2026-09-18T09:00:00.000Z" }} now={NOW} />
            <ProjectCard project={EXTENSION} now={NOW} />
        </ul>
    ),
};

export const UsageOnATrial: Story = { render: () => <UsageStrip usage={usage} /> };

export const UsageOnAPaidPlan: Story = {
    render: () => (
        <UsageStrip
            usage={{ ...usage, plan: "starter", limit: 100_000, pauseAt: 120_000, events: 64_000 }}
        />
    ),
};

export const Switches: Story = {
    render: () => (
        <div className="stack">
            <FormSwitch
                intent="weeklyReport"
                on
                label="Weekly report"
                does="Turn off the weekly report"
            />
            <FormSwitch
                intent="noEventsAlert"
                on={false}
                label="No-events alert"
                does="Turn on the no-events alert"
            />
        </div>
    ),
};
