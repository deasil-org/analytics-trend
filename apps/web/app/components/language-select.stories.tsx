import type { Meta, StoryObj } from "@storybook/react";
import { LanguageSelect } from "./language-select.tsx";

const meta: Meta<typeof LanguageSelect> = {
    title: "Components/LanguageSelect",
    component: LanguageSelect,
};
export default meta;

type Story = StoryObj<typeof LanguageSelect>;

// Disabled in every placement until there is a second language; hover or
// focus it to see why.
export const Header: Story = { args: { placement: "header" } };

export const Sidebar: Story = {
    args: { placement: "sidebar" },
    render: (args) => (
        <div style={{ width: 232 }}>
            <LanguageSelect {...args} />
        </div>
    ),
};
