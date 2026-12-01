import type { Meta, StoryObj } from "@storybook/react";
import { countryName } from "../lib/dashboard.ts";
import { Choropleth, type MapRow } from "./choropleth.tsx";
import { loadRegions, loadWorld } from "./shapes.ts";

const meta: Meta<typeof Choropleth> = { title: "Maps/Choropleth", component: Choropleth };
export default meta;

type Story = StoryObj<typeof Choropleth>;

const countries = (entries: [string, number][]): MapRow[] =>
    entries.map(([key, count]) => ({
        key,
        label: countryName(key, "en"),
        count,
        href: `?filter=country%3A${key}`,
    }));
const regions = (entries: [string, number][]): MapRow[] =>
    entries.map(([key, count]) => ({
        key,
        label: key,
        count,
        href: `?filter=region%3A${encodeURIComponent(key)}`,
    }));
const total = (rows: MapRow[]) => rows.reduce((sum, row) => sum + row.count, 0);

const MANY = countries([
    ["US", 4812],
    ["CA", 2104],
    ["GB", 1388],
    ["DE", 1021],
    ["BR", 806],
    ["FR", 640],
    ["IN", 512],
    ["AU", 300],
    ["MX", 210],
    ["JP", 150],
    ["ES", 120],
    ["IT", 90],
    ["PL", 40],
    ["AR", 22],
    ["ZA", 12],
    ["NO", 8],
    ["SG", 6],
]);
const FEW = countries([
    ["CA", 37],
    ["US", 12],
    ["GB", 3],
]);
const CANADA = regions([
    ["Ontario", 902],
    ["Quebec", 511],
    ["British Columbia", 388],
    ["Alberta", 204],
    ["Nova Scotia", 61],
    ["Manitoba", 40],
]);
const STATES = regions([
    ["California", 1210],
    ["New York", 840],
    ["Texas", 610],
    ["Washington", 302],
    ["Alaska", 14],
    ["Hawaii", 22],
]);

const world = {
    title: "Visitors by country",
    unit: "visitors",
    view: { kind: "world" } as const,
    load: loadWorld,
};

export const WorldWithManyCountries: Story = {
    args: { ...world, rows: MANY, denominator: total(MANY) },
};
export const WorldWithAFew: Story = { args: { ...world, rows: FEW, denominator: total(FEW) } };
export const RegionsOfCanada: Story = {
    args: {
        title: "Visitors by region",
        unit: "visitors",
        view: { kind: "country", code: "CA" },
        load: () => loadRegions("CA"),
        rows: CANADA,
        denominator: total(CANADA),
        head: <a href="?">← World</a>,
    },
};
export const TheUnitedStatesWithItsInsets: Story = {
    args: {
        title: "Visitors by region",
        unit: "visitors",
        view: { kind: "country", code: "US" },
        load: () => loadRegions("US"),
        rows: STATES,
        denominator: total(STATES),
    },
};
export const Loading: Story = {
    args: { ...world, rows: FEW, denominator: total(FEW), load: () => new Promise(() => {}) },
};
export const Failed: Story = {
    args: {
        ...world,
        rows: FEW,
        denominator: total(FEW),
        load: () => Promise.reject(new Error("The chunk is gone")),
    },
};
