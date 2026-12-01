import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute, withMessages } from "../lib/render.tsx";
import { MultiLineChart, type MultiSeries } from "./multi-line-chart.tsx";

const day = (i: number) => `2026-09-${String(i + 1).padStart(2, "0")}`;
function series(lines: [string, number[]][], bucket: MultiSeries["bucket"] = "day"): MultiSeries {
    return {
        bucket,
        lines: lines.map(([label, values]) => ({
            value: label.toLowerCase(),
            label,
            points: values.map((value, i) => ({ label: day(i), value })),
        })),
    };
}

const FIVE = series([
    ["United States", [9, 10, 12]],
    ["Canada", [4, 5, 6]],
    ["Brazil", [1, 2, 3]],
    ["Germany", [2, 2, 2]],
    ["France", [0, 1, 1]],
]);

describe("MultiLineChart", () => {
    it("draws each line in the fixed colour order, in the order given", () => {
        renderRoute(<MultiLineChart title="Visitors by country" unit="visitors" series={FIVE} />);
        const lines = [...document.querySelectorAll("path.chart-series")];
        expect(
            lines.map((line) =>
                [...line.classList].find((name) => name.startsWith("chart-color-")),
            ),
        ).toEqual([1, 2, 3, 4, 5].map((n) => `chart-color-${n}`));
    });

    it("names every line in a legend", () => {
        renderRoute(<MultiLineChart title="Visitors by country" unit="visitors" series={FIVE} />);
        const legend = screen.getByRole("list", { name: "Visitors by country legend" });
        expect(legend.textContent).toBe("United StatesCanadaBrazilGermanyFrance");
    });

    it("moves a crosshair with the arrow keys and names every line at that point, largest first", async () => {
        renderRoute(<MultiLineChart title="Visitors by country" unit="visitors" series={FIVE} />);
        // The table switch in the title bar comes first, then the chart.
        await userEvent.tab();
        await userEvent.tab();
        await userEvent.keyboard("{ArrowRight}");
        const status = screen.getByRole("status").textContent ?? "";
        expect(status).toMatch(
            /Sep 2: United States 10, Canada 5, Brazil 2, Germany 2, France 1 visitors/,
        );
    });

    it("offers the numbers as a table with a column per line", async () => {
        renderRoute(<MultiLineChart title="Visitors by country" unit="visitors" series={FIVE} />);
        await userEvent.click(
            screen.getByRole("button", { name: "Show Visitors by country as a table" }),
        );
        const headers = screen.getAllByRole("columnheader").map((cell) => cell.textContent);
        expect(headers).toEqual(["Date", "United States", "Canada", "Brazil", "Germany", "France"]);
        expect(screen.getByRole("rowheader", { name: "Sep 1" })).toBeTruthy();
    });

    it("shows each line's figure rather than dots for a single day", () => {
        renderRoute(
            <MultiLineChart
                title="Visitors by country"
                unit="visitors"
                series={series([
                    ["Canada", [7]],
                    ["Brazil", [3]],
                ])}
            />,
        );
        expect(document.querySelector("path.chart-series")).toBeNull();
        expect(screen.getByText(/Canada: 7 visitors/)).toBeTruthy();
    });

    it("says so when there is nothing to draw", () => {
        renderRoute(
            <MultiLineChart
                title="Visitors by country"
                unit="visitors"
                series={{ bucket: "day", lines: [] }}
            />,
        );
        expect(screen.getByText("No data in this range yet.")).toBeTruthy();
    });

    it("labels weeks and partial weeks in its table", async () => {
        const weekly: MultiSeries = {
            bucket: "week",
            lines: [
                {
                    value: "ca",
                    label: "Canada",
                    points: [
                        { label: "2026-08-31", value: 2, partial: true },
                        { label: "2026-09-07", value: 3 },
                    ],
                },
            ],
        };
        renderRoute(<MultiLineChart title="Visitors by country" unit="visitors" series={weekly} />);
        await userEvent.click(
            screen.getByRole("button", { name: "Show Visitors by country as a table" }),
        );
        expect(
            screen.getByRole("rowheader", { name: "Week of Aug 31, 2026 (partial)" }),
        ).toBeTruthy();
    });

    it("hides and shows a line from its legend entry, rescaling to the lines shown", async () => {
        const tall = series([
            ["page_view", [900, 1000, 950]],
            ["search", [40, 60, 50]],
        ]);
        renderRoute(<MultiLineChart title="Busiest events" unit="events" series={tall} />);
        const pageView = screen.getByRole("button", { name: "page_view" });
        expect(pageView.getAttribute("aria-pressed")).toBe("true");
        expect(
            [...document.querySelectorAll(".chart-y-labels li")].map((label) => label.textContent),
        ).toEqual(["1k", "500", "0"]);

        await userEvent.click(pageView);
        expect(pageView.getAttribute("aria-pressed")).toBe("false");
        expect(document.querySelectorAll("path.chart-series:not(.chart-partial)")).toHaveLength(1);
        expect(
            [...document.querySelectorAll(".chart-y-labels li")].map((label) => label.textContent),
        ).toEqual(["60", "30", "0"]);
        expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
            "Busiest events: search 150 events in total",
        );
    });

    it("never hides the last line shown", async () => {
        const two = series([
            ["Canada", [1, 2, 3]],
            ["Brazil", [3, 2, 1]],
        ]);
        renderRoute(<MultiLineChart title="Visitors by country" unit="visitors" series={two} />);
        await userEvent.click(screen.getByRole("button", { name: "Canada" }));
        const brazil = screen.getByRole("button", { name: "Brazil" });
        expect(
            brazil.hasAttribute("disabled") || brazil.getAttribute("aria-disabled") === "true",
        ).toBe(true);
    });

    // The chart stays mounted across a custom range or a map click, which bring
    // new lines: what was hidden before must not empty it or deaden its legend.
    it("shows every line again when the lines it hid are all that remain", async () => {
        const before = series([
            ["Canada", [1, 2, 3]],
            ["Brazil", [3, 2, 1]],
            ["Japan", [2, 2, 2]],
        ]);
        const { rerender } = render(
            withMessages(
                <MultiLineChart title="Visitors by country" unit="visitors" series={before} />,
            ),
        );
        await userEvent.click(screen.getByRole("button", { name: "Canada" }));
        await userEvent.click(screen.getByRole("button", { name: "Brazil" }));
        rerender(
            withMessages(
                <MultiLineChart
                    title="Visitors by country"
                    unit="visitors"
                    series={series([
                        ["Canada", [4, 5]],
                        ["Brazil", [1, 1]],
                    ])}
                />,
            ),
        );
        expect(document.querySelectorAll("path.chart-series")).toHaveLength(2);
        expect(screen.getByRole("button", { name: "Canada" }).getAttribute("aria-pressed")).toBe(
            "true",
        );
    });

    it("lets every new line be hidden after the lines change", async () => {
        const before = series([
            ["Canada", [1, 2, 3]],
            ["Brazil", [3, 2, 1]],
            ["Japan", [2, 2, 2]],
        ]);
        const { rerender } = render(
            withMessages(
                <MultiLineChart title="Visitors by country" unit="visitors" series={before} />,
            ),
        );
        await userEvent.click(screen.getByRole("button", { name: "Canada" }));
        await userEvent.click(screen.getByRole("button", { name: "Brazil" }));
        rerender(
            withMessages(
                <MultiLineChart
                    title="Visitors by region"
                    unit="visitors"
                    series={series([
                        ["Ontario", [4, 5]],
                        ["Quebec", [1, 1]],
                    ])}
                />,
            ),
        );
        const ontario = screen.getByRole("button", { name: "Ontario" });
        await userEvent.click(ontario);
        expect(ontario.getAttribute("aria-pressed")).toBe("false");
    });

    it("moves its crosshair only across days a shown line has", async () => {
        const gappy: MultiSeries = {
            bucket: "day",
            lines: [
                {
                    value: "page_view",
                    label: "page_view",
                    points: [5, 6, 7].map((value, i) => ({ label: day(i), value })),
                },
                {
                    value: "search",
                    label: "search",
                    points: [null, 2, 3].map((value, i) => ({ label: day(i), value })),
                },
            ],
        };
        renderRoute(<MultiLineChart title="Busiest events" unit="events" series={gappy} />);
        await userEvent.click(screen.getByRole("button", { name: "page_view" }));
        // From the legend back to the chart, as a keyboard user goes.
        await userEvent.tab({ shift: true });
        expect(document.activeElement).toBe(screen.getByRole("img"));
        expect(screen.getByRole("status").textContent).toMatch(/Sep 2: search 2 events/);
    });

    it("keeps every line in its table, shown or not", async () => {
        renderRoute(<MultiLineChart title="Visitors by country" unit="visitors" series={FIVE} />);
        await userEvent.click(screen.getByRole("button", { name: "Canada" }));
        await userEvent.click(
            screen.getByRole("button", { name: "Show Visitors by country as a table" }),
        );
        expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toContain(
            "Canada",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <MultiLineChart title="Visitors by country" unit="visitors" series={FIVE} />,
        );
        await expectNoAxeViolations(container);
    });

    it("draws each line's partial end dashed, with a hollow dot", () => {
        const partial: MultiSeries = {
            bucket: "day",
            lines: ["Canada", "Brazil"].map((label) => ({
                value: label,
                label,
                points: [3, 4, 5, 1].map((value, i) => ({
                    label: day(i),
                    value,
                    ...(i === 3 ? { partial: true as const } : {}),
                })),
            })),
        };
        renderRoute(
            <MultiLineChart title="Visitors by country" unit="visitors" series={partial} />,
        );
        expect(document.querySelectorAll("path.chart-series.chart-partial")).toHaveLength(2);
        expect(document.querySelectorAll(".chart-point-partial")).toHaveLength(2);
    });
});

// Everything beyond the five categorical colours is
// one Other line, drawn dashed in the muted text colour, never a sixth hue.
describe("MultiLineChart with an Other line", () => {
    const other = {
        label: "Other versions",
        points: FIVE.lines[0]!.points.map((point) => ({ ...point, value: 5 })),
    };

    it("draws Other after the five, in the neutral colour, in the legend and the chart", () => {
        const { container } = render(
            withMessages(
                <MultiLineChart title="Share" unit="% of users" series={FIVE} other={other} />,
            ),
        );
        const legend = within(screen.getByRole("list", { name: "Share legend" }))
            .getAllByRole("button")
            .map((button) => [
                button.textContent,
                button.querySelector(".chart-swatch")?.className,
            ]);
        expect(legend.at(-1)).toEqual(["Other versions", "chart-swatch chart-color-other"]);
        expect(legend.slice(0, 5).map(([, swatch]) => swatch)).toEqual(
            [1, 2, 3, 4, 5].map((n) => `chart-swatch chart-color-${n}`),
        );
        expect(
            container.querySelectorAll("path.chart-series.chart-color-other").length,
        ).toBeGreaterThan(0);
    });

    it("names Other in its table view", async () => {
        render(
            withMessages(
                <MultiLineChart title="Share" unit="% of users" series={FIVE} other={other} />,
            ),
        );
        await userEvent.click(screen.getByRole("button", { name: "Show Share as a table" }));
        expect(screen.getByRole("columnheader", { name: "Other versions" })).toBeTruthy();
    });
});

describe("imported history", () => {
    it("shades the imported days once for all the lines", () => {
        const imported: MultiSeries = {
            bucket: "day",
            lines: ["/", "/pricing"].map((value) => ({
                value,
                label: value,
                points: [
                    { label: "2026-09-01", value: 5, imported: "plausible" as const },
                    { label: "2026-09-02", value: 6 },
                    { label: "2026-09-03", value: 7 },
                ],
            })),
        };
        renderRoute(<MultiLineChart title="Pages" unit="views" series={imported} />);
        expect(document.querySelectorAll("rect.chart-imported")).toHaveLength(1);
        expect(screen.getByText("Imported from Plausible")).toBeTruthy();
    });
});
