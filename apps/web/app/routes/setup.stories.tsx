import type { Meta, StoryObj } from "@storybook/react";
import { APP, EXTENSION, SITE, projectContext } from "../lib/test-fixtures.ts";
import { SetupView } from "./setup.tsx";

const meta: Meta<typeof SetupView> = {
    title: "Screens/Setup",
    component: SetupView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof SetupView>;

const writeKey = "wk_0123456789abcdef0123456789abcdef";
const waiting = { ...SITE, lastEventAt: null };

export const WebsiteListening: Story = { args: { context: projectContext(waiting), writeKey } };
export const WebsiteScriptTag: Story = {
    args: { context: projectContext(waiting), writeKey, install: "script" },
};
export const WebsiteReceiving: Story = { args: { context: projectContext(SITE), writeKey } };
export const Extension: Story = { args: { context: projectContext(EXTENSION), writeKey } };
export const App: Story = { args: { context: projectContext(APP), writeKey } };
