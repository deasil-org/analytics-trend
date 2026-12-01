import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ReportTable, type ReportRow } from "./report-table.tsx";

const ROWS: ReportRow[] = [
    {
        value: "CA",
        label: "Canada",
        count: 40,
        previous: 40,
        href: "?filter=country%3ACA",
        series: 2,
    },
    {
        value: "US",
        label: "United States",
        count: 112,
        previous: 100,
        href: "?filter=country%3AUS",
        series: 1,
    },
    {
        value: "BR",
        label: "Brazil",
        count: 5,
        previous: 0,
        href: "?filter=country%3ABR",
        series: 3,
    },
    { value: "FR", label: "France", count: 3, previous: 6, href: "?filter=country%3AFR" },
];

function table(rows = ROWS, previousTitle: string | null = "previous 30 days") {
    return renderRoute(
        <ReportTable
            caption="Visitors by country"
            nameHeading="Country"
            valueHeading="Visitors"
            rows={rows}
            denominator={160}
            previousTitle={previousTitle}
            filterWord="country"
        />,
    );
}

const bodyRows = () => screen.getAllByRole("row").slice(1);
const names = () => bodyRows().map((row) => within(row).getByRole("link").firstChild!.textContent);

describe("ReportTable", () => {
    it("lists rows by count, most first", () => {
        table();
        expect(names()).toEqual(["United States", "Canada", "Brazil", "France"]);
    });

    it("keeps each row's colour when sorted another way", async () => {
        table();
        await userEvent.click(screen.getByRole("columnheader", { name: "Country" }));
        expect(names()).toEqual(["Brazil", "Canada", "France", "United States"]);
        const brazil = bodyRows()[0]!;
        expect(brazil.querySelector(".chart-swatch")?.classList.contains("chart-color-3")).toBe(
            true,
        );
        expect(bodyRows()[2]!.querySelector(".chart-swatch")).toBeNull();
    });

    it("says how each row changed on the previous period, in words for a screen reader", () => {
        table();
        const [us, ca, br, fr] = bodyRows();
        expect(us!.textContent).toContain("▲ 12%");
        expect(us!.textContent).toContain("up 12% on the previous 30 days");
        expect(ca!.textContent).toContain("unchanged on the previous 30 days");
        expect(br!.textContent).toContain("New");
        expect(fr!.textContent).toContain("▼ 50%");
    });

    it("shows no change column when there is nothing to compare with", () => {
        table(ROWS, null);
        expect(screen.queryByRole("columnheader", { name: /vs/ })).toBeNull();
        expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
            "Country",
            "Visitors",
            "Share",
        ]);
    });

    it("names the comparison in the change column's heading", () => {
        table();
        expect(screen.getByRole("columnheader", { name: "vs previous 30 days" })).toBeTruthy();
    });

    it("links each name to its filter, saying so to a screen reader", () => {
        table();
        const link = screen.getByRole("link", { name: "Canada, filter to this country" });
        expect(link.getAttribute("href")).toBe("?filter=country%3ACA");
        expect(link.textContent).toBe("Canada, filter to this country");
    });

    it("shows a share of the denominator", () => {
        table();
        expect(bodyRows()[0]!.textContent).toContain("70%");
    });

    // 15 rows a page, the order kept across pages.
    it("shows 15 rows a page, and the next page on request", async () => {
        const many = Array.from({ length: 40 }, (_, i) => ({
            value: `v${i}`,
            label: `Value ${i}`,
            count: 200 - i,
            previous: null,
        }));
        table(many);
        expect(bodyRows()).toHaveLength(15);
        expect(screen.getByText("Page 1 of 3")).toBeTruthy();
        await userEvent.click(screen.getByRole("button", { name: "Next page" }));
        expect(bodyRows()[0]!.textContent).toContain("Value 15");
        expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
    });

    it("goes back to the first page when the sort changes", async () => {
        const many = Array.from({ length: 40 }, (_, i) => ({
            value: `v${i}`,
            label: `Value ${i}`,
            count: 200 - i,
            previous: null,
        }));
        table(many);
        await userEvent.click(screen.getByRole("button", { name: "Next page" }));
        await userEvent.click(screen.getByRole("columnheader", { name: /Visitors/ }));
        expect(screen.getByText("Page 1 of 3")).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = table();
        await expectNoAxeViolations(container);
    });

    it("names the table for a screen reader without repeating the panel's heading on screen", () => {
        table();
        const grid = screen.getByRole("grid", { name: "Visitors by country" });
        const caption = document.getElementById(grid.getAttribute("aria-labelledby") ?? "");
        expect(caption?.className).toBe("dc-visually-hidden");
    });
});

describe("ReportTable's download", () => {
    it("offers the whole table as a CSV when given where", () => {
        renderRoute(
            <ReportTable
                caption="Things"
                nameHeading="Thing"
                valueHeading="Visitors"
                denominator={1}
                previousTitle={null}
                rows={[{ value: "a", label: "a", count: 1, previous: null }]}
                downloadHref="/projects/p/things.csv?range=7"
            />,
        );
        const link = screen.getByRole("link", { name: "Download CSV" });
        expect(link).toHaveAttribute("href", "/projects/p/things.csv?range=7");
        expect(link).toHaveAttribute("download");
    });
});

describe("ReportTable, a sortable extra column", () => {
    it("sorts by it", async () => {
        renderRoute(
            <ReportTable
                caption="Visitors by page"
                nameHeading="Page"
                valueHeading="Visitors"
                denominator={10}
                previousTitle={null}
                extraColumns={[{ id: "visits", label: "Visits", sortable: true }]}
                rows={[
                    {
                        value: "/a",
                        label: "/a",
                        count: 9,
                        previous: null,
                        href: "?a",
                        extras: { visits: "1" },
                        extraSort: { visits: 1 },
                    },
                    {
                        value: "/b",
                        label: "/b",
                        count: 1,
                        previous: null,
                        href: "?b",
                        extras: { visits: "7" },
                        extraSort: { visits: 7 },
                    },
                ]}
            />,
        );
        await userEvent.click(screen.getByRole("columnheader", { name: "Visits" }));
        await userEvent.click(screen.getByRole("columnheader", { name: /Visits/ }));
        expect(names()).toEqual(["/b", "/a"]);
    });
});
