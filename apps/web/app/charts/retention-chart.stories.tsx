import type { Meta, StoryObj } from "@storybook/react";
import { RetentionChart, type Cohort } from "./retention-chart.tsx";

const meta: Meta<typeof RetentionChart> = {
    title: "Charts/RetentionChart",
    component: RetentionChart,
};
export default meta;

type Story = StoryObj<typeof RetentionChart>;

const START = Date.UTC(2026, 6, 6);
const monday = (n: number) => new Date(START + n * 7 * 86_400_000).toISOString().slice(0, 10);

// `count` weekly cohorts, the newest a week old, each decaying from week 1 at
// its own pace; deterministic so the stories never move.
function cohorts(count: number, gapAt?: { cohort: number; offset: number }): Cohort[] {
    return Array.from({ length: count }, (_, n) => {
        const size = 120 + ((n * 37) % 60);
        const age = count - n;
        return [
            { cohortWeek: monday(n), weekOffset: 0, users: size },
            ...Array.from({ length: Math.min(age - 1, 11) }, (_, i) => ({
                cohortWeek: monday(n),
                weekOffset: i + 1,
                users: Math.round(size * (0.42 + n * 0.012) * Math.pow(0.8, i)),
            })),
        ].filter((row) => !(gapAt && n === gapAt.cohort && row.weekOffset === gapAt.offset));
    }).flat();
}

const base = { title: "Weekly cohorts", table: <p>The cohort table</p> };

export const TwelveCohorts: Story = { args: { ...base, cohorts: cohorts(12) } };
export const ThreeCohorts: Story = { args: { ...base, cohorts: cohorts(3) } };
export const AWeekWithNobodyBack: Story = {
    args: { ...base, cohorts: cohorts(6, { cohort: 3, offset: 1 }) },
};
export const NobodyBackYet: Story = {
    args: { ...base, cohorts: [{ cohortWeek: monday(0), weekOffset: 0, users: 12 }] },
};
