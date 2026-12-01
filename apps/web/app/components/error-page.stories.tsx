import type { Meta, StoryObj } from "@storybook/react";
import { ErrorPage } from "./error-page.tsx";

// The 404 and error pages.
const meta: Meta<typeof ErrorPage> = {
    title: "Screens/ErrorPage",
    component: ErrorPage,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof ErrorPage>;

export const NotFound: Story = { args: { status: 404 } };
export const NotAllowed: Story = { args: { status: 403 } };
export const SomethingWentWrong: Story = { args: { status: 500 } };
