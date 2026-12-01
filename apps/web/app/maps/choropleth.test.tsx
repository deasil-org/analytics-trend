import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { Feature } from "geojson";
import { useState } from "react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { Choropleth, type MapRow } from "./choropleth.tsx";
import type { Shape } from "./shapes.ts";
import { withMessages } from "../lib/render.tsx";
import { englishLeft } from "../i18n/english-left.ts";

// Three small squares, so the tests need no real geometry. Rings run
// clockwise, as d3-geo reads an exterior ring.
function square(key: string, name: string, x: number, y = 0): Shape {
    const feature: Feature = {
        type: "Feature",
        properties: { name },
        geometry: {
            type: "Polygon",
            coordinates: [
                [
                    [x, y],
                    [x, y + 10],
                    [x + 10, y + 10],
                    [x + 10, y],
                    [x, y],
                ],
            ],
        },
    };
    return { key, name, feature };
}
const SHAPES = [square("AA", "Alpha", 0), square("BB", "Bravo", 20), square("CC", "Charlie", 40)];
const ROWS: MapRow[] = [
    { key: "AA", label: "Alpha", count: 100, href: "/map?filter=country%3AAA" },
    { key: "BB", label: "Bravo", count: 10, href: "/map?filter=country%3ABB" },
];

function Where() {
    const location = useLocation();
    return <output aria-label="Location">{`${location.pathname}${location.search}`}</output>;
}

function renderMap(props: Partial<Parameters<typeof Choropleth>[0]> = {}) {
    const element = (
        <>
            <Choropleth
                title="Visitors by country"
                unit="visitors"
                view={{ kind: "world" }}
                load={() => Promise.resolve(SHAPES)}
                rows={ROWS}
                denominator={110}
                {...props}
            />
            <Where />
        </>
    );
    const router = createMemoryRouter([{ path: "*", element }], { initialEntries: ["/map"] });
    return render(withMessages(<RouterProvider router={router} />));
}

const shape = (key: string) => document.querySelector<SVGPathElement>(`path[data-shape="${key}"]`)!;

describe("Choropleth", () => {
    it("shades each counted shape by its band, leaves the rest neutral, and makes only the map focusable", async () => {
        renderMap();
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        expect(shape("AA").getAttribute("class")).toMatch(/map-band-5/);
        expect(shape("BB").getAttribute("class")).toMatch(/map-band-1/);
        expect(shape("CC").getAttribute("class")).toMatch(/map-shape-none/);
        expect(document.querySelectorAll("path[tabindex]")).toHaveLength(0);
        expect(
            screen.getByRole("img", {
                name: "Visitors by country: 2 countries; Alpha most, with 100",
            }),
        ).toHaveAttribute("tabindex", "0");
    });

    it("moves between counted shapes with the arrow keys, in the table's order, and announces each", async () => {
        renderMap();
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        await userEvent.tab();
        expect(screen.getByRole("status", { name: "" }).textContent).toContain(
            "Alpha, 100 visitors, 91%",
        );
        await userEvent.keyboard("{ArrowRight}");
        expect(shape("BB")).toHaveAttribute("data-active");
        expect(document.body.textContent).toContain("Bravo, 10 visitors, 9%");
        await userEvent.keyboard("{ArrowRight}");
        expect(shape("BB")).toHaveAttribute("data-active");
    });

    it("follows the active shape's link on Enter, and a shape's link on click", async () => {
        renderMap();
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        await userEvent.tab();
        await userEvent.keyboard("{Enter}");
        expect(screen.getByRole("status", { name: "Location" }).textContent).toBe(
            "/map?filter=country%3AAA",
        );
        await userEvent.click(shape("BB"));
        expect(screen.getByRole("status", { name: "Location" }).textContent).toBe(
            "/map?filter=country%3ABB",
        );
    });

    it("shows a counted shape's figures on hover", async () => {
        renderMap();
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        await userEvent.hover(shape("BB"));
        const tooltip = document.querySelector<HTMLElement>(".chart-tooltip")!;
        expect(tooltip.textContent).toContain("Bravo10 visitors · 9%");
        // Over Bravo, the middle square, not at the left edge of the map.
        expect(Number.parseFloat(tooltip.style.left)).toBeGreaterThan(30);
        expect(Number.parseFloat(tooltip.style.left)).toBeLessThan(70);
    });

    it("names every band in its legend", async () => {
        renderMap();
        const legend = await screen.findByRole("list", { name: "Visitors by country legend" });
        expect(legend.textContent).toBe("1–10" + "11+" + "None");
    });

    it("says when its shapes could not be loaded, and tries again on request", async () => {
        const load = vi
            .fn<() => Promise<Shape[] | null>>()
            .mockRejectedValueOnce(new Error("gone"))
            .mockResolvedValue(SHAPES);
        renderMap({ load });
        expect(await screen.findByText("The map could not be loaded.")).toBeTruthy();
        await userEvent.click(screen.getByRole("button", { name: "Try again" }));
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        expect(load).toHaveBeenCalledTimes(2);
    });

    it("says how many counted places it cannot draw", async () => {
        renderMap({
            rows: [
                ...ROWS,
                { key: "SG", label: "Singapore", count: 3, href: "/map?filter=country%3ASG" },
            ],
        });
        expect(
            await screen.findByText(
                "1 country with visitors is too small to draw at this scale; it is in the table.",
            ),
        ).toBeTruthy();
    });

    it("says when there is nothing to map, with no legend", async () => {
        renderMap({ rows: [] });
        expect(await screen.findByText("No visitors in this range to map.")).toBeTruthy();
        expect(screen.queryByRole("list", { name: /legend/ })).toBeNull();
    });

    it("credits Natural Earth", async () => {
        renderMap();
        expect(await screen.findByText("Shapes: Natural Earth")).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderMap();
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        await expectNoAxeViolations(container);
    });

    it("loads its shapes once per view, however often the page re-renders", async () => {
        const load = vi.fn(() => Promise.resolve(SHAPES));
        // A page that builds its load function afresh on every render, as a page
        // passing `() => loadRegions(code)` does.
        function Page() {
            const [renders, setRenders] = useState(0);
            return (
                <>
                    <button type="button" onClick={() => setRenders(renders + 1)}>
                        Render again
                    </button>
                    <Choropleth
                        title="Visitors by country"
                        unit="visitors"
                        view={{ kind: "world" }}
                        load={() => load()}
                        rows={ROWS}
                        denominator={110}
                    />
                </>
            );
        }
        const router = createMemoryRouter([{ path: "*", element: <Page /> }], {
            initialEntries: ["/map"],
        });
        render(withMessages(<RouterProvider router={router} />));
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        await userEvent.click(screen.getByRole("button", { name: "Render again" }));
        await userEvent.click(screen.getByRole("button", { name: "Render again" }));
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        expect(load).toHaveBeenCalledTimes(1);
    });

    it("draws a country upright, turned to its own central meridian", async () => {
        // Two squares far west of Greenwich, at Canada's latitudes: drawn side by side,
        // not one above the other as a conic centred on Greenwich would.
        const west = square("WW", "West", -130, 50);
        const east = square("EE", "East", -70, 50);
        renderMap({
            view: { kind: "country", code: "CA" },
            load: () => Promise.resolve([west, east]),
            rows: [
                { key: "WW", label: "West", count: 5, href: "/map?w" },
                { key: "EE", label: "East", count: 5, href: "/map?e" },
            ],
        });
        await waitFor(() => expect(shape("WW")).toBeTruthy());
        const start = (key: string) =>
            (shape(key).getAttribute("d") ?? "")
                .match(/M([-\d.]+),([-\d.]+)/)!
                .slice(1)
                .map(Number);
        const [westX, westY] = start("WW");
        const [eastX, eastY] = start("EE");
        expect(westX!).toBeLessThan(eastX!);
        expect(Math.abs(westY! - eastY!)).toBeLessThan(Math.abs(eastX! - westX!) / 4);
    });

    it("sums up every counted place for a screen reader, including those it cannot draw", async () => {
        renderMap({
            rows: [{ key: "SG", label: "Singapore", count: 3, href: "/map?filter=country%3ASG" }],
        });
        expect(
            await screen.findByRole("img", {
                name: "Visitors by country: 1 country; Singapore most, with 3",
            }),
        ).toBeTruthy();
    });

    it("starts afresh when the view changes, never drawing the old shapes in the new view", async () => {
        let resolveRegions: (shapes: Shape[]) => void = () => {};
        const regions = new Promise<Shape[]>((resolve) => (resolveRegions = resolve));
        function Page() {
            const [country, setCountry] = useState(false);
            return (
                <>
                    <button type="button" onClick={() => setCountry(true)}>
                        Canada
                    </button>
                    <Choropleth
                        title="Visitors by country"
                        unit="visitors"
                        view={country ? { kind: "country", code: "CA" } : { kind: "world" }}
                        load={country ? () => regions : () => Promise.resolve(SHAPES)}
                        rows={ROWS}
                        denominator={110}
                    />
                </>
            );
        }
        const router = createMemoryRouter([{ path: "*", element: <Page /> }], {
            initialEntries: ["/map"],
        });
        render(withMessages(<RouterProvider router={router} />));
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        await userEvent.hover(shape("AA"));
        await userEvent.click(screen.getByRole("button", { name: "Canada" }));
        expect(shape("AA")).toBeNull();
        expect(screen.getByText("Loading the map")).toBeTruthy();
        resolveRegions([square("AA", "Alpha", 0, 50), square("BB", "Bravo", 20, 50)]);
        await waitFor(() => expect(shape("AA")).toBeTruthy());
        expect(document.querySelector("path[data-active]")).toBeNull();
    });

    it("opens no tooltip when the map is clicked with a mouse away from a counted shape", async () => {
        renderMap();
        await waitFor(() => expect(shape("CC")).toBeTruthy());
        await userEvent.click(shape("CC"));
        expect(document.querySelector(".chart-tooltip[data-open]")).toBeNull();
        expect(document.querySelector("path[data-active]")).toBeNull();
    });
});

// The map speaks the page's language, every state of it.
describe("the map in French", () => {
    function renderFrench(props: Partial<Parameters<typeof Choropleth>[0]> = {}) {
        const element = (
            <Choropleth
                title="Visiteurs par pays"
                unit="visiteurs"
                view={{ kind: "world" }}
                load={() => Promise.resolve(SHAPES)}
                rows={ROWS}
                denominator={110}
                {...props}
            />
        );
        const router = createMemoryRouter([{ path: "*", element }], { initialEntries: ["/map"] });
        return render(withMessages(<RouterProvider router={router} />, "fr", "login"));
    }

    it("leaves no English in its legend, notes, credit or summary", async () => {
        const { container } = renderFrench({
            rows: [...ROWS, { key: "ZZ", label: "Zulu", count: 5, href: "/map" }],
        });
        await screen.findByRole("list", { name: /Légende/ });
        expect(englishLeft(container, "fr", ["reports", "dashboard"])).toEqual([]);
        expect(container.textContent).toContain("Formes : Natural Earth");
    });

    it("leaves no English while there is nothing to map, or when it cannot load", async () => {
        const empty = renderFrench({ rows: [] });
        await screen.findByText(/Pas de visiteurs/);
        expect(englishLeft(empty.container, "fr", ["reports", "dashboard"])).toEqual([]);
        empty.unmount();
        const failed = renderFrench({ load: () => Promise.reject(new Error("offline")) });
        await screen.findByRole("alert");
        expect(englishLeft(failed.container, "fr", ["reports", "dashboard"])).toEqual([]);
    });
});
