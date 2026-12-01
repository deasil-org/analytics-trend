import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Logo } from "./logo.tsx";

describe("Logo", () => {
    it("draws three points, coloured by the theme's brand tokens", () => {
        const { container } = render(<Logo />);
        expect(container.querySelectorAll("circle")).toHaveLength(3);
        expect(container.querySelector("rect")?.getAttribute("fill")).toBe("var(--brand)");
        expect(container.querySelector("circle")?.getAttribute("fill")).toBe("var(--on-brand)");
    });

    it("is named once for assistive technology when the wordmark is beside it", () => {
        const { container } = render(<Logo wordmark />);
        expect(screen.getAllByText("AnalyticsTrend")).toHaveLength(1);
        expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    });

    it("is an image named AnalyticsTrend without the wordmark", () => {
        render(<Logo />);
        expect(screen.getByRole("img", { name: "AnalyticsTrend" })).toBeTruthy();
    });
});
