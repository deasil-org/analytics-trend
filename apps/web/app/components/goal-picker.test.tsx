import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Goal } from "../lib/goals.ts";
import { GoalPicker } from "./goal-picker.tsx";
import { withMessages } from "../lib/render.tsx";

// The goal a report converts on: a plain GET
// form, so the choice lands in the URL, keeping everything else on the page.

const GOALS: Goal[] = [
    {
        id: "g1",
        name: "Clicked",
        kind: "event",
        eventName: "click",
        propertyKey: null,
        propertyValue: null,
        path: null,
        filling: false,
    },
    {
        id: "g2",
        name: "Thanks",
        kind: "page",
        eventName: null,
        propertyKey: null,
        propertyValue: null,
        path: "/thanks",
        filling: true,
    },
];
const SCOPE = {
    range: { kind: "preset" as const, days: 7 as const },
    filters: [{ dimension: "country" as const, value: "CA" }],
};

describe("GoalPicker", () => {
    it("lists the goals after No goal, with the current one chosen, keeping the scope and the page's own choices", () => {
        render(
            withMessages(
                <GoalPicker
                    goals={GOALS}
                    goal="g2"
                    scope={SCOPE}
                    extra={{ view: "os", goal: "g2" }}
                    createHref="/projects/p/goals"
                />,
            ),
        );
        // What the form sends, from the select behind the library's list; No goal is the empty entry, which sends nothing.
        const picker = document.querySelector<HTMLSelectElement>('select[name="goal"]')!;
        expect(
            [...picker.options]
                .filter((option) => option.textContent?.trim())
                .map((option) => [option.textContent, option.getAttribute("value")]),
        ).toEqual([
            ["No goal", ""],
            ["Clicked", "g1"],
            ["Thanks", "g2"],
        ]);
        expect(picker).toHaveValue("g2");
        const hidden = [
            ...picker.closest("form")!.querySelectorAll<HTMLInputElement>("input[type=hidden]"),
        ].map((input) => `${input.name}=${input.value}`);
        // The goal itself is the select, never a hidden copy of the old choice.
        expect(hidden).toEqual(["range=7", "filter=country:CA", "view=os"]);
    });

    it("says there are no goals yet, linking to create one only when given where", () => {
        const { unmount } = render(
            withMessages(
                <GoalPicker
                    goals={[]}
                    goal={null}
                    scope={SCOPE}
                    extra={{}}
                    createHref="/projects/p/goals"
                />,
            ),
        );
        expect(screen.getByRole("link", { name: "Create one" })).toHaveAttribute(
            "href",
            "/projects/p/goals",
        );
        unmount();
        render(
            withMessages(
                <GoalPicker goals={[]} goal={null} scope={SCOPE} extra={{}} createHref={null} />,
            ),
        );
        expect(screen.getByText("No goals yet")).toBeTruthy();
        expect(screen.queryByRole("link")).toBeNull();
    });

    it("offers Apply in the server's markup, for a page without its script", () => {
        const html = renderToString(
            withMessages(
                <GoalPicker goals={GOALS} goal={null} scope={SCOPE} extra={{}} createHref={null} />,
            ),
        );
        expect(html).toMatch(/<button[^>]*>[\s\S]*?Apply[\s\S]*?<\/button>/);
    });

    it("hides Apply once the page is interactive, since a change applies on its own", () => {
        render(
            withMessages(
                <GoalPicker goals={GOALS} goal={null} scope={SCOPE} extra={{}} createHref={null} />,
            ),
        );
        expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = render(
            withMessages(
                <GoalPicker goals={GOALS} goal={null} scope={SCOPE} extra={{}} createHref={null} />,
            ),
        );
        await expectNoAxeViolations(container);
    });
});
