import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "../lib/render.tsx";
import { BarList } from "./bar-list.tsx";

const rows = (values: number[]) => values.map((value, i) => ({ label: `source-${i}`, value }));

describe("BarList", () => {
    it("shows the top five and folds the rest into others", () => {
        renderRoute(
            <BarList
                title="Top sources"
                rows={rows([50, 40, 30, 20, 10, 5, 3])}
                total={158}
                labelHeading="Source"
                valueHeading="Visitors"
            />,
        );
        expect(screen.getAllByRole("row")).toHaveLength(1 + 5 + 1);
        expect(screen.getByText("2 others")).toBeTruthy();
    });

    it("counts what the API left out in others, not only the rows it sent", () => {
        // The API sends ten countries and says 30 more, with 213 visitors, lie
        // beyond them: rows 6 to 10 and those 30 are all "others".
        renderRoute(
            <BarList
                title="Top countries"
                rows={rows([90, 80, 70, 60, 50, 40, 30, 20, 10, 5])}
                rest={{ rows: 30, value: 213 }}
                total={668}
                labelHeading="Country"
                valueHeading="Visitors"
            />,
        );
        expect(screen.getByRole("row", { name: /35 others 318/ })).toBeTruthy();
    });

    it("shows others for what the API left out even when every row it sent fits", () => {
        renderRoute(
            <BarList
                title="Top countries"
                rows={rows([9, 8])}
                rest={{ rows: 3, value: 4 }}
                total={21}
                labelHeading="Country"
                valueHeading="Visitors"
            />,
        );
        expect(screen.getByRole("row", { name: /3 others 4/ })).toBeTruthy();
    });

    it("writes shares as counts when the total is small", () => {
        renderRoute(
            <BarList
                title="Top sources"
                rows={rows([3, 1])}
                total={4}
                labelHeading="Source"
                valueHeading="Visitors"
            />,
        );
        expect(screen.getByText("3 of 4")).toBeTruthy();
    });

    it("names every value cell for the phone layout", () => {
        renderRoute(
            <BarList
                title="Top sources"
                rows={rows([3, 1])}
                total={4}
                labelHeading="Source"
                valueHeading="Visitors"
            />,
        );
        const cells = screen.getAllByRole("cell");
        expect(cells.every((cell) => cell.getAttribute("data-label"))).toBe(true);
    });

    it("says so when nothing is in the range", () => {
        renderRoute(
            <BarList
                title="Top sources"
                rows={[]}
                total={0}
                labelHeading="Source"
                valueHeading="Visitors"
            />,
        );
        expect(screen.getByText("Nothing in this range yet.")).toBeTruthy();
        expect(screen.queryByRole("table")).toBeNull();
    });

    it("links each row that has a destination, saying what it does", () => {
        renderRoute(
            <BarList
                title="Top countries"
                rows={[
                    { label: "Canada", value: 8, href: "?filter=country%3ACA" },
                    { label: "United States", value: 3 },
                ]}
                total={11}
                labelHeading="Country"
                valueHeading="Visitors"
                filterWord="country"
            />,
        );
        const link = screen.getByRole("link", { name: "Canada, filter to this country" });
        expect(link).toHaveAttribute("href", "?filter=country%3ACA");
        expect(link.textContent).toBe("Canada, filter to this country");
        expect(screen.queryByRole("link", { name: /United States/ })).toBeNull();
    });

    it("ends with a link to the full report", () => {
        renderRoute(
            <BarList
                title="Top countries"
                rows={rows([5, 3])}
                total={8}
                labelHeading="Country"
                valueHeading="Visitors"
                seeAll={{ href: "/projects/p/locations", label: "See all countries" }}
            />,
        );
        expect(screen.getByRole("link", { name: "See all countries" })).toHaveAttribute(
            "href",
            "/projects/p/locations",
        );
    });
});
