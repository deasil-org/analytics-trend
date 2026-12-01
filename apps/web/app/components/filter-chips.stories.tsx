import type { Meta, StoryObj } from "@storybook/react";
import { FilterChips } from "./filter-chips.tsx";

const meta: Meta<typeof FilterChips> = { title: "Dashboard/FilterChips", component: FilterChips };
export default meta;

type Story = StoryObj<typeof FilterChips>;

export const CountryAndBrowser: Story = {
    args: {
        path: "/projects/example",
        scope: {
            range: { kind: "preset", days: 30 },
            filters: [
                { dimension: "country", value: "CA" },
                { dimension: "region", value: "Ontario" },
                { dimension: "browser", value: "Chrome" },
            ],
        },
    },
};
