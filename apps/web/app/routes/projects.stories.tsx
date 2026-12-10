import type { Meta, StoryObj } from "@storybook/react";
import type { ProjectSummary } from "../lib/dashboard.ts";
import { ACCOUNT, APP, EXTENSION, SITE, asRole } from "../lib/test-fixtures.ts";
import { ProjectsView } from "./projects.tsx";

const meta: Meta<typeof ProjectsView> = {
    title: "Screens/Projects",
    component: ProjectsView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof ProjectsView>;

// A fortnight with a shape, so the trend reads as one.
const wave = (base: number, swing: number, phase: number) =>
    SITE.series.map((point, index) => ({
        ...point,
        count: Math.round(base + swing * Math.sin(index / 2 + phase) + index * swing * 0.08),
    }));

const PROJECTS: ProjectSummary[] = [
    { ...SITE, visitors7d: 4910, events7d: 86_412, series: wave(1200, 300, 0) },
    {
        ...EXTENSION,
        id: "p-ext-live",
        name: "Tab Tidy",
        lastEventAt: "2026-09-21T11:58:00.000Z",
        visitors7d: 1208,
        events7d: 22_340,
        series: wave(320, 60, 1),
    },
    {
        ...APP,
        lastEventAt: "2026-09-18T09:00:00.000Z",
        visitors7d: 640,
        events7d: 9105,
        series: wave(140, 20, 2),
    },
    {
        ...SITE,
        id: "p-docs",
        name: "docs.mysite.test",
        lastEventAt: null,
        visitors7d: 0,
        events7d: 0,
        series: wave(0, 0, 0),
    },
];

export const Projects: Story = {
    args: { context: { ...ACCOUNT, projects: PROJECTS } },
};

export const WithTheReportOffer: Story = {
    args: { context: { ...ACCOUNT, projects: PROJECTS }, reportOffer: true },
};

export const FirstProject: Story = { args: { context: { ...ACCOUNT, projects: [] } } };

export const ReaderWithNoProjects: Story = {
    args: { context: { ...asRole(ACCOUNT, "read"), projects: [] } },
};
