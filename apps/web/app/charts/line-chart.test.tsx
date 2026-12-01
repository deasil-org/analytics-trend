import { fireEvent, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderRoute, withMessages } from "../lib/render.tsx";
import { LineChart } from "./line-chart.tsx";

const days = (values: (number | null)[]) =>
    values.map((value, i) => ({ label: `2026-09-${String(i + 1).padStart(2, "0")}`, value }));

describe("LineChart", () => {
    it("shows the figure, not a one-dot line, for a single day", () => {
        renderRoute(<LineChart title="Visitors per day" unit="visitors" points={days([37])} />);
        expect(screen.getByText("37")).toBeTruthy();
        expect(screen.getByText(/The trend line starts tomorrow/)).toBeTruthy();
        expect(document.querySelector("path.chart-line")).toBeNull();
    });

    it("marks every point when there are few, and none when there are many", () => {
        const { unmount } = renderRoute(
            <LineChart title="V" unit="visitors" points={days([1, 2, 3])} />,
        );
        expect(document.querySelectorAll(".chart-point-hollow")).toHaveLength(3);
        unmount();
        renderRoute(<LineChart title="V" unit="visitors" points={days(Array(20).fill(5))} />);
        expect(document.querySelectorAll(".chart-point-hollow")).toHaveLength(0);
    });

    it("labels three round gridlines from zero", () => {
        renderRoute(
            <LineChart title="Visitors per day" unit="visitors" points={days([400, 1930, 1200])} />,
        );
        const labels = [...document.querySelectorAll(".chart-y-labels li")].map(
            (label) => label.textContent,
        );
        expect(labels).toEqual(["2k", "1k", "0"]);
        expect(document.querySelectorAll("line.chart-gridline")).toHaveLength(3);
    });

    it("keeps its text out of the stretched drawing", () => {
        renderRoute(
            <LineChart title="Visitors per day" unit="visitors" points={days([1, 2, 3])} />,
        );
        expect(document.querySelector("svg.chart-svg text")).toBeNull();
        expect(document.querySelector("svg.chart-svg")?.getAttribute("preserveAspectRatio")).toBe(
            "none",
        );
        expect(screen.getByText("Sep 1")).toBeTruthy();
        expect(screen.getByText("Sep 3")).toBeTruthy();
    });

    it("switches to its table from a pressed button in its title bar", async () => {
        renderRoute(
            <LineChart title="Visitors per day" unit="visitors" points={days([1, 2, 3])} />,
        );
        const toggle = screen.getByRole("button", { name: "Show Visitors per day as a table" });
        expect(toggle.closest(".dc-panel-head")).toBeTruthy();
        expect(toggle.getAttribute("aria-pressed")).toBe("false");
        await userEvent.click(toggle);
        expect(toggle.getAttribute("aria-pressed")).toBe("true");
        expect(screen.getByRole("rowheader", { name: "Sep 1" })).toBeTruthy();
    });

    it("draws zeros as a flat line on a 0, 1, 2 scale", () => {
        renderRoute(<LineChart title="V" unit="visitors" points={days([0, 0, 0])} />);
        expect(
            [...document.querySelectorAll(".chart-y-labels li")].map((label) => label.textContent),
        ).toEqual(["2", "1", "0"]);
    });

    it("breaks the line at a missing day instead of drawing across it", () => {
        renderRoute(<LineChart title="V" unit="visitors" points={days([1, 2, null, 4, 5])} />);
        const d = document.querySelector("path.chart-line")?.getAttribute("d") ?? "";
        expect(d.match(/M/g)).toHaveLength(2);
    });

    it("draws a flat line of zeros without dividing by zero", () => {
        renderRoute(<LineChart title="V" unit="visitors" points={days([0, 0, 0])} />);
        const d = document.querySelector("path.chart-line")?.getAttribute("d") ?? "";
        expect(d).toMatch(/M/);
        expect(d).not.toMatch(/NaN|Infinity/);
    });

    it("summarises the trend for a screen reader and offers the numbers as a table", async () => {
        renderRoute(<LineChart title="Visitors per day" unit="visitors" points={days([2, 5])} />);
        expect(
            screen.getByRole("img", { name: /Visitors per day: rising from 2 .* to 5/ }),
        ).toBeTruthy();
        await userEvent.click(screen.getByRole("button", { name: /as a table/ }));
        expect(screen.getByRole("table")).toBeTruthy();
    });

    it("reads each point aloud as the arrow keys move along the line", async () => {
        renderRoute(<LineChart title="V" unit="visitors" points={days([2, 5, 7])} />);
        // The table switch in the title bar comes first, then the chart.
        await userEvent.tab();
        await userEvent.tab();
        expect(document.activeElement).toBe(screen.getByRole("img"));
        expect(screen.getByRole("status").textContent).toMatch(/Sep 1: 2 visitors/);
        await userEvent.keyboard("{ArrowRight}");
        expect(screen.getByRole("status").textContent).toMatch(/Sep 2: 5 visitors/);
    });

    it("shows the active point's figure beside the crosshair, not only to a screen reader", async () => {
        renderRoute(<LineChart title="V" unit="visitors" points={days([2, 5, 7])} />);
        expect(document.querySelector(".chart-tooltip[data-open]")).toBeNull();
        // The table switch in the title bar comes first, then the chart.
        await userEvent.tab();
        await userEvent.tab();
        await userEvent.keyboard("{ArrowRight}");
        const tooltip = document.querySelector(".chart-tooltip[data-open]");
        expect(tooltip?.closest(".visually-hidden")).toBeNull();
        expect(tooltip?.querySelector(".chart-tooltip-day")?.textContent).toBe("Sep 2");
        expect(tooltip?.textContent).toContain("5 visitors");
    });

    it("highlights the day under the pointer, wherever the chart sits and however wide it is drawn", () => {
        // A 640-unit chart drawn 320px wide, 100px from the left. The pointer is
        // over the filled area (a child of the svg, as it is under most of the
        // line), at the horizontal middle: the middle of five days.
        renderRoute(<LineChart title="V" unit="visitors" points={days([1, 2, 3, 4, 5])} />);
        const svg = screen.getByRole("img");
        svg.getBoundingClientRect = () => ({
            left: 100,
            top: 0,
            width: 320,
            height: 110,
            right: 420,
            bottom: 110,
            x: 100,
            y: 0,
            toJSON: () => ({}),
        });
        fireEvent.pointerMove(document.querySelector("path.chart-area")!, {
            clientX: 260,
            clientY: 50,
        });
        expect(screen.getByRole("status").textContent).toMatch(/Sep 3: 3 visitors/);
    });

    it("highlights the same day when the pointer is over the bare svg", () => {
        renderRoute(<LineChart title="V" unit="visitors" points={days([1, 2, 3, 4, 5])} />);
        const svg = screen.getByRole("img");
        svg.getBoundingClientRect = () => ({
            left: 100,
            top: 0,
            width: 320,
            height: 110,
            right: 420,
            bottom: 110,
            x: 100,
            y: 0,
            toJSON: () => ({}),
        });
        fireEvent.pointerMove(svg, { clientX: 260, clientY: 5 });
        expect(screen.getByRole("status").textContent).toMatch(/Sep 3: 3 visitors/);
    });

    it("shows the first-run state in place of the chart", () => {
        renderRoute(
            <LineChart
                title="V"
                unit="visitors"
                points={[]}
                status={{ kind: "first-run", installHref: "/projects/p/setup" }}
            />,
        );
        expect(screen.getByText("Listening for your first event")).toBeTruthy();
        expect(screen.queryByRole("img")).toBeNull();
    });

    it("shows what failed, and a way to try again, when loading fails", async () => {
        let retried = false;
        renderRoute(
            <LineChart
                title="V"
                unit="visitors"
                points={[]}
                status={{
                    kind: "error",
                    message: "The figures could not be loaded.",
                    onRetry: () => (retried = true),
                }}
            />,
        );
        await userEvent.click(screen.getByRole("button", { name: "Try again" }));
        expect(retried).toBe(true);
    });

    it("renders on the server", () => {
        expect(() =>
            renderToString(
                withMessages(<LineChart title="V" unit="visitors" points={days([1, 2])} />),
            ),
        ).not.toThrow();
    });

    it("names weeks by their Monday and says when the range cuts one", async () => {
        const points = [
            { label: "2026-08-31", value: 4, partial: true as const },
            { label: "2026-09-07", value: 6 },
        ];
        renderRoute(
            <LineChart title="Visitors per week" unit="visitors" points={points} bucket="week" />,
        );
        // The table switch in the title bar comes first, then the chart.
        await userEvent.tab();
        await userEvent.tab();
        expect(screen.getByRole("status").textContent).toMatch(
            /Week of Aug 31, 2026 \(partial\): 4 visitors/,
        );
    });

    it("draws a partial week or day as a dashed end with a hollow dot, so it does not read as a drop", () => {
        const points = [
            ...days([5, 6, 7, 8]),
            { label: "2026-09-05", value: 2, partial: true as const },
        ];
        renderRoute(<LineChart title="V" unit="visitors" points={points} />);
        const dashed = document.querySelector("path.chart-line.chart-partial");
        expect(dashed?.getAttribute("d")?.match(/[ML]/g)).toHaveLength(2);
        expect(document.querySelectorAll(".chart-point-partial")).toHaveLength(1);
        // The solid line stops at the last whole point.
        const solid = [...document.querySelectorAll("path.chart-line")].find(
            (path) => !path.classList.contains("chart-partial"),
        );
        expect(solid?.getAttribute("d")?.match(/[ML]/g)).toHaveLength(4);
    });
});

describe("imported history", () => {
    const mixed = [
        { label: "2026-09-01", value: 20, imported: "ga4" as const },
        { label: "2026-09-02", value: 25, imported: "ga4" as const },
        { label: "2026-09-03", value: 30 },
        { label: "2026-09-04", value: 28 },
    ];

    it("shades the imported days and labels where they came from", () => {
        renderRoute(<LineChart title="Visitors per day" unit="visitors" points={mixed} />);
        expect(document.querySelectorAll("svg.chart-svg rect.chart-imported")).toHaveLength(1);
        expect(screen.getByText("Imported from Google Analytics")).toBeTruthy();
    });

    it("says so to a screen reader, and in the tooltip of an imported day", async () => {
        renderRoute(<LineChart title="Visitors per day" unit="visitors" points={mixed} />);
        const svg = screen.getByRole("img");
        expect(svg.getAttribute("aria-label")).toMatch(
            /imported from another tool, as daily totals added up/,
        );
        await userEvent.setup().click(svg);
        expect(screen.getByRole("status").textContent).toMatch(/Imported from Google Analytics/);
    });

    it("draws nothing extra without imported days", () => {
        renderRoute(
            <LineChart title="Visitors per day" unit="visitors" points={days([1, 2, 3])} />,
        );
        expect(document.querySelector("rect.chart-imported")).toBeNull();
        expect(screen.queryByText(/Imported from/)).toBeNull();
    });
});

describe("imported history under a filter", () => {
    it("says it was left out", () => {
        renderRoute(
            <LineChart
                title="Visitors per day"
                unit="visitors"
                points={days([1, 2, 3])}
                importedHidden
            />,
        );
        expect(screen.getByText(/Imported history is left out under a filter/)).toBeTruthy();
    });
});
