import type { Meta, StoryObj } from "@storybook/react";
import { mockBreakdown, mockVersions } from "../lib/mocks/report.ts";
import type { Scope } from "../lib/scope.ts";
import { APP, NOW, projectContext, SITE } from "../lib/test-fixtures.ts";
import { VersionsView } from "./versions.tsx";

const meta: Meta<typeof VersionsView> = {
    title: "Screens/Versions",
    component: VersionsView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof VersionsView>;

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const base = {
    context: projectContext({ ...APP, lastEventAt: SITE.lastEventAt }),
    scope: THIRTY,
    bounds: { first: "2026-03-01", today: NOW.slice(0, 10) },
};

export const Rollout: Story = {
    args: {
        ...base,
        versions: mockVersions(
            [
                ["2.5.0-beta.1", 2, 40],
                ["2.4.0", 58, 1310],
                ["2.3.0", 31, 720],
                ["2.2.1", 5, 130],
                ["2.2.0", 2, 52],
            ],
            { other: 2, newest: "2.4.0" },
        ),
        breakdown: {
            ...mockBreakdown(
                "version",
                [
                    ["2.4.0", 1310, 420],
                    ["2.3.0", 720, 1490],
                    ["2.2.1", 130, 260],
                    ["2.2.0", 52, 140],
                    ["2.5.0-beta.1", 40, 0],
                    ["2.1.4", 21, 33],
                ],
                { unrecorded: 64 },
            ),
            newest: "2.4.0",
        },
    },
};

export const NoVersionsYet: Story = {
    args: {
        ...base,
        versions: mockVersions([], { unrecorded: 210, newest: null }),
        breakdown: { ...mockBreakdown("version", [], { unrecorded: 210 }), newest: null },
    },
};
