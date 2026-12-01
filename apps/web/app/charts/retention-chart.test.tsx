import { act, fireEvent, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { cohortGrid, RetentionChart, retentionLines, type Cohort } from "./retention-chart.tsx";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";

const EN = createTranslator("en", allMessages("en"), "dashboard");

// Seven weekly cohorts, the oldest first; each has come back for as many
// weeks as it is old, with one gap where nobody was counted.
const WEEKS = [
    "2026-07-27",
    "2026-08-03",
    "2026-08-10",
    "2026-08-17",
    "2026-08-24",
    "2026-08-31",
    "2026-09-07",
];
const COHORTS: Cohort[] = WEEKS.flatMap((week, n) => [
    { cohortWeek: week, weekOffset: 0, users: 40 },
    ...Array.from({ length: WEEKS.length - 1 - n }, (_, i) => ({
        cohortWeek: week,
        weekOffset: i + 1,
        users: 20 - i * 2,
    })).filter((row) => !(week === "2026-08-24" && row.weekOffset === 1)),
]);

function renderChart(cohorts = COHORTS) {
    return renderRoute(
        <RetentionChart title="Weekly cohorts" cohorts={cohorts} table={<p>The cohort table</p>} />,
    );
}

// The API sends no row for a week nobody came back in, so a missing week is
// either "nobody came back" or "not reached yet". Given today, the grid tells
// them apart: a week that has begun reads 0%, one still to come stays missing.
describe("cohortGrid, given today", () => {
    const cohorts: Cohort[] = [
        { cohortWeek: "2026-08-24", weekOffset: 0, users: 10 },
        { cohortWeek: "2026-08-24", weekOffset: 2, users: 3 },
        { cohortWeek: "2026-09-07", weekOffset: 0, users: 5 },
    ];
    const now = new Date("2026-09-10T12:00:00Z");

    it("reads a week the cohort has reached but nobody came back in as 0%", () => {
        expect(cohortGrid(cohorts, now).cell("2026-08-24", 1)).toEqual({
            users: 0,
            size: 10,
            share: 0,
            percent: 0,
        });
    });

    it("keeps a week the cohort has not reached missing", () => {
        // The week of September 7's week 1 begins on 14 September.
        expect(cohortGrid(cohorts, now).cell("2026-09-07", 1)).toBeNull();
    });

    it("counts a week as reached from its first day", () => {
        expect(cohortGrid(cohorts, new Date("2026-09-14T00:00:00Z")).cell("2026-09-07", 1)).toEqual(
            { users: 0, size: 5, share: 0, percent: 0 },
        );
    });

    it("draws a reached week with nobody back as a point at 0%, not a gap", () => {
        const { lines } = retentionLines(cohorts, EN, now);
        const old = lines.find((line) => line.value === "2026-08-24")!;
        expect(old.points[0]).toEqual({ users: 0, size: 10, share: 0, percent: 0 });
    });
});

describe("cohortGrid", () => {
    it("reads each cell against its cohort's week-0 size and keeps a missing cell missing", () => {
        const grid = cohortGrid([
            { cohortWeek: "2026-08-31", weekOffset: 0, users: 4 },
            { cohortWeek: "2026-08-31", weekOffset: 1, users: 3 },
            { cohortWeek: "2026-09-07", weekOffset: 0, users: 2 },
        ]);
        expect(grid.cell("2026-08-31", 1)).toEqual({ users: 3, size: 4, share: 0.75, percent: 75 });
        expect(grid.cell("2026-09-07", 1)).toBeNull();
    });
});

describe("retentionLines", () => {
    it("draws the five most recent cohorts that have a later week, from week 1", () => {
        const { lines, offsets, total } = retentionLines(COHORTS, EN);
        // The newest cohort has only its week 0, which is 100% by definition.
        expect(lines.map((line) => line.value)).toEqual([
            "2026-08-03",
            "2026-08-10",
            "2026-08-17",
            "2026-08-24",
            "2026-08-31",
        ]);
        expect(offsets).toEqual([1, 2, 3, 4, 5]);
        expect(total).toBe(7);
        // A week with no row stays a gap rather than a zero, as in the table.
        expect(lines[3]!.points[0]).toBeNull();
    });
});

describe("RetentionChart", () => {
    it("draws a line per cohort in the fixed colour order, named in a legend", () => {
        const { container } = renderChart();
        expect(
            [...container.querySelectorAll("path.chart-series")].map(
                (path) => path.getAttribute("class")?.match(/chart-color-[0-9]/)?.[0],
            ),
        ).toEqual([1, 2, 3, 4, 5].map((n) => `chart-color-${n}`));
        const legend = screen.getByRole("list", { name: "Weekly cohorts legend" });
        expect(
            within(legend)
                .getAllByRole("button")
                .map((button) => button.textContent),
        ).toEqual([
            "Week of Aug 3, 2026",
            "Week of Aug 10, 2026",
            "Week of Aug 17, 2026",
            "Week of Aug 24, 2026",
            "Week of Aug 31, 2026",
        ]);
    });

    it("labels the weeks since first visit and the share on its axes", () => {
        const { container } = renderChart();
        expect(screen.getByText("Weeks since first visit")).toBeTruthy();
        expect(
            [...container.querySelectorAll(".retention-x-ticks li")].map((li) => li.textContent),
        ).toEqual(["1", "2", "3", "4", "5"]);
        expect(
            [...container.querySelectorAll(".chart-y-labels li")].map((li) => li.textContent),
        ).toEqual(["50%", "25%", "0%"]);
    });

    it("says how many cohorts the table has beyond the ones drawn", () => {
        renderChart();
        expect(
            screen.getByText(
                "The 5 most recent cohorts with a week back are drawn; the table has all 7.",
            ),
        ).toBeTruthy();
    });

    it("describes the drawing for a screen reader", () => {
        renderChart();
        expect(screen.getByRole("img").getAttribute("aria-label")).toMatch(
            /^Share of each cohort back in each week after its first\. Week of Aug 31, 2026: 50% back in week 1\./,
        );
    });

    it("names every cohort's share at the week under the arrow keys", async () => {
        renderChart();
        act(() => screen.getByRole("img").focus());
        fireEvent.keyDown(screen.getByRole("img"), { key: "ArrowRight" });
        expect(screen.getByRole("status").textContent).toMatch(
            /Week 2 after first visit: .*Week of Aug 3, 2026 45% \(18 of 40\)/,
        );
    });

    it("is written in the page's language, its shares as the language writes them", () => {
        // French puts a narrow no-break space before %, which Intl writes.
        const spaced = (text: string | null | undefined) => (text ?? "").replace(/\s/gu, " ");
        const { container } = renderRoute(
            <RetentionChart title="Cohortes" cohorts={COHORTS} table={<p>Tableau</p>} />,
            { locale: "fr" },
        );
        expect(
            [...container.querySelectorAll(".chart-y-labels li")].map((li) =>
                spaced(li.textContent),
            ),
        ).toEqual(["50 %", "25 %", "0 %"]);
        expect(screen.getByRole("list", { name: "Légende : Cohortes" })).toBeTruthy();
        expect(
            screen.getByText(
                "Les 5 cohortes les plus récentes ayant une semaine de retour sont tracées ; le tableau les contient toutes (7).",
            ),
        ).toBeTruthy();
        expect(spaced(screen.getByRole("img").getAttribute("aria-label"))).toMatch(
            /^Part de chaque cohorte revenue chaque semaine après la première\. .*: 50 % revenus la semaine 1, /,
        );
        act(() => screen.getByRole("img").focus());
        fireEvent.keyDown(screen.getByRole("img"), { key: "ArrowRight" });
        expect(spaced(screen.getByRole("status").textContent)).toMatch(
            /Semaine 2 après la première visite : .* 45 % \(18 sur 40\)/,
        );
    });

    it("hides a cohort from its legend, but never the last one shown", async () => {
        const { container } = renderChart();
        await userEvent.click(screen.getByRole("button", { name: "Week of Aug 3, 2026" }));
        expect(container.querySelectorAll("path.chart-series")).toHaveLength(4);
        // Colours stay with their cohorts when one is hidden.
        expect(container.querySelector("path.chart-series")?.getAttribute("class")).toContain(
            "chart-color-2",
        );
    });

    it("switches to the table it is given", async () => {
        renderChart();
        await userEvent.click(
            screen.getByRole("button", { name: "Show Weekly cohorts as a table" }),
        );
        expect(screen.getByText("The cohort table")).toBeTruthy();
        expect(screen.queryByRole("img")).toBeNull();
    });

    it("says nobody has come back yet rather than drawing empty axes", () => {
        renderChart([{ cohortWeek: "2026-09-07", weekOffset: 0, users: 2 }]);
        expect(screen.getByText(/nobody has come back in a later week yet/i)).toBeTruthy();
        expect(screen.queryByRole("img")).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderChart();
        await expectNoAxeViolations(container);
    });
});
