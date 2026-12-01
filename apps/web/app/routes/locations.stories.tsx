import type { Meta, StoryObj } from "@storybook/react";
import {
    COUNTRIES,
    LANGUAGES,
    mockBreakdown,
    REGIONS_OF_CANADA,
    REGIONS_OF_SLOVENIA,
} from "../lib/mocks/report.ts";
import type { Scope } from "../lib/scope.ts";
import { NOW, projectContext, SITE } from "../lib/test-fixtures.ts";
import { LocationsView } from "./locations.tsx";

// Locations in each state it can be in, from the same mock data the route
// tests use.
const meta: Meta<typeof LocationsView> = {
    title: "Screens/Locations",
    component: LocationsView,
    parameters: { layout: "fullscreen" },
};
export default meta;

type Story = StoryObj<typeof LocationsView>;

const THIRTY: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const base = {
    context: projectContext(),
    bounds: { first: "2026-03-01", today: NOW.slice(0, 10) },
};

export const Countries: Story = { args: { ...base, scope: THIRTY, breakdown: COUNTRIES } };
export const Languages: Story = {
    args: { ...base, scope: THIRTY, view: "language", breakdown: LANGUAGES },
};
export const RegionsOfACountry: Story = {
    args: {
        ...base,
        scope: { ...THIRTY, filters: [{ dimension: "country", value: "CA" }] },
        breakdown: REGIONS_OF_CANADA,
    },
};
export const ACountryWithoutRegions: Story = {
    args: {
        ...base,
        scope: { ...THIRTY, filters: [{ dimension: "country", value: "SI" }] },
        breakdown: REGIONS_OF_SLOVENIA,
    },
};
export const NothingMatches: Story = {
    args: {
        ...base,
        scope: { ...THIRTY, filters: [{ dimension: "browser", value: "Safari" }] },
        breakdown: mockBreakdown("country", [], {
            filters: [{ dimension: "browser", value: "Safari" }],
        }),
    },
};
export const FirstEvent: Story = {
    args: {
        ...base,
        context: projectContext({ ...SITE, lastEventAt: null }),
        scope: THIRTY,
        breakdown: mockBreakdown("country", []),
    },
};
