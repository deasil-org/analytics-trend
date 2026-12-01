import type { Meta, StoryObj } from "@storybook/react";
import { mockBreakdown } from "../lib/mocks/report.ts";
import type { Scope } from "../lib/scope.ts";
import { NOW, projectContext } from "../lib/test-fixtures.ts";
import { DevicesView } from "./devices.tsx";

const meta: Meta<typeof DevicesView> = {
    title: "Screens/Devices",
    component: DevicesView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof DevicesView>;

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const base = {
    context: projectContext(),
    scope: THIRTY,
    bounds: { first: "2026-03-01", today: NOW.slice(0, 10) },
};

export const Browsers: Story = {
    args: {
        ...base,
        view: "browser",
        breakdown: mockBreakdown(
            "browser",
            [
                ["Chrome", 6120, 5800],
                ["Safari", 2410, 2390],
                ["Edge", 980, 1010],
                ["Firefox", 640, 655],
                ["Samsung Internet", 210, 160],
                ["Opera", 88, 90],
            ],
            { unrecorded: 120 },
        ),
    },
};
export const DeviceTypes: Story = {
    args: {
        ...base,
        view: "device",
        breakdown: mockBreakdown("device", [
            ["desktop", 6400, 6100],
            ["mobile", 3800, 3500],
            ["tablet", 260, 300],
        ]),
    },
};
