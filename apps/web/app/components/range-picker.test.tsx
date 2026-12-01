import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Scope, ScopeBounds } from "../lib/scope.ts";
import { RangePicker } from "./range-picker.tsx";
import { withMessages } from "../lib/render.tsx";

const BOUNDS: ScopeBounds = { first: "2026-08-10", today: "2026-09-20" };
const PATH = "/projects/p/devices";
const FILTERED: Scope = {
    range: { kind: "preset", days: 30 },
    filters: [{ dimension: "country", value: "CA" }],
};

// A day of the month its grid shows, by the start of its name: a selected
// day's name goes on to describe the selection, and each grid also renders
// the neighbouring months' days, hidden, to fill its weeks.
function day(dialog: ReturnType<typeof within>, name: string): HTMLElement {
    return dialog
        .getAllByRole("button", { name: new RegExp(`^(Selected Range: .*, )?${name}`) })
        .find((cell: HTMLElement) => !cell.hasAttribute("data-outside-month"))!;
}

function Where() {
    const location = useLocation();
    return <output aria-label="Location">{`${location.pathname}${location.search}`}</output>;
}

function renderPicker(scope: Scope = FILTERED, extra?: Record<string, string>) {
    const router = createMemoryRouter(
        [
            {
                path: "*",
                element: (
                    <>
                        <RangePicker scope={scope} bounds={BOUNDS} path={PATH} extra={extra} />
                        <Where />
                    </>
                ),
            },
        ],
        { initialEntries: [PATH] },
    );
    return render(withMessages(<RouterProvider router={router} />));
}

describe("RangePicker", () => {
    it("links every preset, keeping the filters and the page's own choices", () => {
        renderPicker(FILTERED, { view: "os" });
        const nav = within(screen.getByRole("navigation", { name: "Date range" }));
        expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual([
            "7 days",
            "30 days",
            "90 days",
            "12 months",
            "All time",
        ]);
        expect(nav.getByRole("link", { name: "7 days" })).toHaveAttribute(
            "href",
            `${PATH}?range=7&filter=country%3ACA&view=os`,
        );
        expect(nav.getByRole("link", { name: "30 days" })).toHaveAttribute("aria-current", "page");
    });

    it("names a custom range on its button, and marks no preset", () => {
        renderPicker({
            ...FILTERED,
            range: { kind: "custom", from: "2026-08-15", to: "2026-09-01" },
        });
        expect(screen.getByRole("button", { name: /Aug 15 – Sep 1, 2026/ })).toBeTruthy();
        expect(screen.queryByRole("link", { current: "page" })).toBeNull();
    });

    it("opens a calendar by keyboard that offers no day after today or before the project", async () => {
        renderPicker();
        screen.getByRole("button", { name: /Custom/ }).focus();
        await userEvent.keyboard("{Enter}");
        const dialog = within(await screen.findByRole("dialog"));
        expect(dialog.getAllByRole("grid")).toHaveLength(2);
        expect(day(dialog, "Monday, September 21, 2026")).toHaveAttribute("aria-disabled", "true");
        expect(day(dialog, "Sunday, August 9, 2026")).toHaveAttribute("aria-disabled", "true");
        expect(day(dialog, "Sunday, September 20, 2026")).not.toHaveAttribute("aria-disabled");
        await expectNoAxeViolations(document.body);
    });

    it("goes to the chosen days, keeping the filters", async () => {
        renderPicker();
        await userEvent.click(screen.getByRole("button", { name: /Custom/ }));
        const dialog = within(await screen.findByRole("dialog"));
        await userEvent.click(day(dialog, "Saturday, August 15, 2026"));
        await userEvent.click(day(dialog, "Tuesday, September 1, 2026"));
        expect(screen.getByRole("status", { name: "Location" }).textContent).toBe(
            `${PATH}?from=2026-08-15&to=2026-09-01&filter=country%3ACA`,
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderPicker();
        await expectNoAxeViolations(container);
    });
});
