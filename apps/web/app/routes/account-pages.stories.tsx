import type { Meta, StoryObj } from "@storybook/react";
import { ACCOUNT, EXTENSION, SITE, asRole, projectContext } from "../lib/test-fixtures.ts";
import { GeneralView } from "./account-general.tsx";
import { NotificationsView } from "./account-notifications.tsx";
import { NewProjectView } from "./project-new.tsx";
import { SettingsView } from "./settings.tsx";

// The dashboard's own pages that have no story file of their own, one story
// each per state worth seeing, in the Shell as they render in the app.
const meta: Meta = {
    title: "Screens/Account and project pages",
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj;

export const General: Story = {
    render: () => <GeneralView context={ACCOUNT} error={null} zones={["UTC", "America/Toronto"]} />,
};

export const GeneralAsAReader: Story = {
    render: () => <GeneralView context={asRole(ACCOUNT, "read")} error={null} zones={["UTC"]} />,
};

export const Notifications: Story = {
    render: () => (
        <NotificationsView
            context={{ ...ACCOUNT, me: { ...ACCOUNT.me, productNews: true } }}
            choices={{ weeklyReport: false, noEventsAlert: true, spikeAlert: true }}
            error={null}
        />
    ),
};

export const NewProject: Story = {
    render: () => <NewProjectView context={ACCOUNT} error={null} />,
};

export const NewProjectAsAReader: Story = {
    render: () => <NewProjectView context={asRole(ACCOUNT, "read")} error={null} />,
};

export const Settings: Story = {
    render: () => (
        <SettingsView
            context={projectContext(SITE)}
            writeKey="wk_0123456789abcdef0123456789abcdef"
            notice={null}
            origins={{
                kind: "web",
                allowedOrigins: ["mysite.test"],
                allowAnyFirefoxSafari: true,
                seen: [],
                warning: null,
            }}
        />
    ),
};

export const SettingsForAnExtension: Story = {
    render: () => (
        <SettingsView
            context={projectContext(EXTENSION)}
            writeKey="wk_0123456789abcdef0123456789abcdef"
            notice={null}
        />
    ),
};
