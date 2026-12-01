import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "../lib/render.tsx";
import { ChartFrame } from "./chart-frame.tsx";

describe("ChartFrame", () => {
    it("puts the chart's own actions in its title bar", () => {
        renderRoute(
            <ChartFrame title="Journeys" actions={<a href="/x">Cards</a>} table={<p>t</p>}>
                chart
            </ChartFrame>,
        );
        const head = screen.getByRole("heading", { name: "Journeys" }).parentElement!;
        expect(within(head).getByRole("link", { name: "Cards" })).toBeTruthy();
    });

    it("names the filters that match nothing, and offers to clear them", () => {
        renderRoute(
            <ChartFrame
                title="Countries"
                status={{
                    kind: "no-match",
                    people: "visitors",
                    filters: ["Country: Canada", "Browser: Safari"],
                    range: "in the last 30 days",
                    clearHref: "/projects/p/locations",
                }}
            />,
        );
        expect(
            screen.getByText(
                "No visitors match Country: Canada and Browser: Safari in the last 30 days.",
            ),
        ).toBeTruthy();
        expect(screen.getByRole("link", { name: "Clear filters" })).toHaveAttribute(
            "href",
            "/projects/p/locations",
        );
    });
});
