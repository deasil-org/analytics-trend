import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import { FilterChips, withoutFilter } from "./filter-chips.tsx";

const SCOPE: Scope = {
    range: { kind: "preset", days: 7 },
    filters: [
        { dimension: "country", value: "CA" },
        { dimension: "region", value: "Ontario" },
        { dimension: "browser", value: "Chrome" },
    ],
};
const PATH = "/projects/p/locations";

describe("FilterChips", () => {
    it("shows each filter in words, in dimension order", () => {
        renderRoute(<FilterChips scope={SCOPE} path={PATH} />);
        const tags = within(screen.getByRole("grid", { name: "Filters" }));
        expect(
            tags.getAllByRole("row").map((tag) => tag.querySelector(".dc-tag-text")?.textContent),
        ).toEqual(["Country · Canada", "Region · Ontario", "Browser · Chrome"]);
    });

    it("names each tag's remove by its filter", () => {
        renderRoute(<FilterChips scope={SCOPE} path={PATH} />);
        expect(screen.getByRole("button", { name: "Remove filter Country: Canada" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Remove filter Region: Ontario" })).toBeTruthy();
    });

    it("removes a filter by opening the same page without it, the country taking its region", () => {
        expect(withoutFilter(SCOPE, "country", PATH, { view: "os" })).toBe(
            `${PATH}?range=7&filter=browser%3AChrome&view=os`,
        );
        expect(withoutFilter(SCOPE, "region", PATH, { view: "os" })).toBe(
            `${PATH}?range=7&filter=country%3ACA&filter=browser%3AChrome&view=os`,
        );
    });

    it("clears every filter and keeps the range", () => {
        renderRoute(<FilterChips scope={SCOPE} path={PATH} />);
        expect(screen.getByRole("link", { name: "Clear filters" })).toHaveAttribute(
            "href",
            `${PATH}?range=7`,
        );
    });

    it("shows nothing without filters", () => {
        const { container } = renderRoute(
            <FilterChips scope={{ ...SCOPE, filters: [] }} path={PATH} />,
        );
        expect(container.textContent).toBe("");
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<FilterChips scope={SCOPE} path={PATH} />);
        await expectNoAxeViolations(container);
    });
});

describe("FilterChips for an app", () => {
    it("names the entry filter as the first screen", () => {
        const scope: Scope = {
            range: { kind: "preset", days: 30 },
            filters: [{ dimension: "entry", value: "Onboarding" }],
        };
        renderRoute(<FilterChips scope={scope} path="/projects/p-app" kind="app" />);
        const chips = within(screen.getByRole("grid", { name: "Filters" }));
        expect(chips.getByText(/First screen · Onboarding/)).toBeTruthy();
        expect(
            chips.getByRole("button", { name: "Remove filter First screen: Onboarding" }),
        ).toBeTruthy();
    });
});
