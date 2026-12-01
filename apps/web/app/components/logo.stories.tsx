import type { Meta, StoryObj } from "@storybook/react";
import { Logo } from "./logo.tsx";

const meta: Meta<typeof Logo> = { title: "Foundations/Logo", component: Logo };
export default meta;

export const Mark: StoryObj<typeof Logo> = { args: { size: 48 } };

export const WithWordmark: StoryObj<typeof Logo> = { args: { wordmark: true } };
