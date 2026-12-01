import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Sparkline } from "./sparkline.tsx";

describe("Sparkline", () => {
    it("is hidden from assistive technology, because its row states the numbers", () => {
        const { container } = render(<Sparkline label="page_view trend" points={[1, 3, 2]} />);
        expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    });

    it("draws a flat line of zeros without dividing by zero", () => {
        const { container } = render(<Sparkline label="quiet trend" points={[0, 0, 0]} />);
        const d = container.querySelector("path")?.getAttribute("d") ?? "";
        expect(d).toMatch(/M/);
        expect(d).not.toMatch(/NaN|Infinity/);
    });

    it("draws nothing with no points", () => {
        const { container } = render(<Sparkline label="empty trend" points={[]} />);
        expect(container.querySelector("svg")).toBeNull();
    });
});
