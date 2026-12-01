import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatTile } from "./stat-tile.tsx";
import { withMessages } from "../lib/render.tsx";

describe("StatTile", () => {
    it("says how it changed against the previous period, in words as well as the arrow", () => {
        render(
            withMessages(
                <dl>
                    <StatTile
                        label="Visitors"
                        value={112}
                        previous={100}
                        period="previous 30 days"
                    />
                </dl>,
            ),
        );
        expect(screen.getByText("112")).toBeTruthy();
        expect(screen.getByText(/up 12% on the previous 30 days/)).toBeTruthy();
    });

    it("marks a fall as down, not as an error", () => {
        render(
            withMessages(
                <dl>
                    <StatTile
                        label="Visitors"
                        value={92}
                        previous={100}
                        period="previous 30 days"
                    />
                </dl>,
            ),
        );
        expect(
            screen
                .getByText(/down 8% on the previous 30 days/)
                .closest("[data-direction]")
                ?.getAttribute("data-direction"),
        ).toBe("down");
    });

    it("shows no change where there is nothing to compare with", () => {
        render(
            withMessages(
                <dl>
                    <StatTile label="Visitors" value={5} previous={0} period="previous 7 days" />
                </dl>,
            ),
        );
        expect(screen.queryByText(/on the previous/)).toBeNull();
    });
});

describe("StatTile for a rate or a duration", () => {
    it("formats its value, and says a change in percentage points", () => {
        render(
            withMessages(
                <dl>
                    <StatTile
                        label="Bounce rate"
                        value={0.42}
                        previous={0.4}
                        period="previous 30 days"
                        format={(value) => `${(value * 100).toFixed(1)}%`}
                        compare="points"
                        fallIsGood
                    />
                </dl>,
            ),
        );
        expect(screen.getByText("42.0%")).toBeTruthy();
        expect(screen.getByText(/up 2 percentage points on the previous 30 days/)).toBeTruthy();
    });

    it("shows a fall as good when lower is better, and a rise as good otherwise", () => {
        const { container } = render(
            withMessages(
                <dl>
                    <StatTile
                        label="Bounce rate"
                        value={0.3}
                        previous={0.4}
                        period="previous 30 days"
                        compare="points"
                        fallIsGood
                    />
                    <StatTile
                        label="Visitors"
                        value={120}
                        previous={100}
                        period="previous 30 days"
                    />
                </dl>,
            ),
        );
        const tones = [...container.querySelectorAll(".stat-tile-change")].map((node) =>
            node.getAttribute("data-tone"),
        );
        expect(tones).toEqual(["good", "good"]);
    });

    it("names its dash", () => {
        render(
            withMessages(
                <dl>
                    <StatTile
                        label="Bounce rate"
                        value={null}
                        period="previous 30 days"
                        missing="fewer than 5 visits"
                    />
                </dl>,
            ),
        );
        expect(screen.getByText("fewer than 5 visits")).toBeTruthy();
    });
});
