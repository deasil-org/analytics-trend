import type { Meta, StoryObj } from "@storybook/react";
import { ACCOUNT, NOW, SITE } from "../lib/test-fixtures.ts";
import { Shell } from "./shell.tsx";

// The signed-in layout on its own. At 900px and below the sidebar becomes the
// Menu button's drawer: resize the canvas to see it.
const meta: Meta<typeof Shell> = {
    title: "Screens/Shell",
    component: Shell,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof Shell>;

const content = (
    <>
        <h1>Overview</h1>
        <p>The page's own content sits here.</p>
    </>
);

export const OneProject: Story = {
    args: {
        context: { ...ACCOUNT, projects: [SITE] },
        current: { project: SITE, section: "overview" },
        children: content,
    },
};

export const ManyProjects: Story = {
    args: {
        context: {
            ...ACCOUNT,
            projects: [
                ...ACCOUNT.projects,
                { ...SITE, id: "p-3", name: "Reading List", lastEventAt: null },
                {
                    ...SITE,
                    id: "p-4",
                    name: "A project with a much longer name than most",
                    lastEventAt: NOW,
                },
            ],
        },
        current: { project: SITE, section: "events" },
        children: content,
    },
};

export const Operator: Story = {
    args: {
        context: { ...ACCOUNT, me: { ...ACCOUNT.me, isOperator: true, pendingDomains: 2 } },
        page: "admin",
        children: content,
    },
};
