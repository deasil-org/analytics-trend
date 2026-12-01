import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Journey, JourneyColumn } from "../lib/journeys.ts";
import { FlowHeaders, Sankey } from "./sankey.tsx";
import { layoutFlow } from "./sankey-layout.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";
import { withMessages } from "../lib/render.tsx";

const EN = createTranslator("en", allMessages("en"), "dashboard");

// The journey flow, in both views: steps named with
// their share of the start, Drop-off and Other that are not links, a selected
// path that stays solid while the rest fades, and the arrow keys.

function column(
    index: number,
    steps: [string, number, boolean?][],
    other = 0,
    ended = 0,
): JourneyColumn {
    return {
        index,
        total: steps.reduce((sum, [, visits]) => sum + visits, 0) + other,
        steps: steps.map(([step, visits, chosen]) => ({
            step,
            visits,
            withheld: false,
            chosen: chosen ?? false,
        })),
        other: { visits: other, withheld: false },
        ended: { visits: ended, withheld: false },
    };
}

const LONG = "/recipes/" + "a".repeat(190);
const JOURNEY: Journey = {
    visits: 100,
    columns: [
        column(1, [["/", 100]], 0, 20),
        column(
            2,
            [
                ["/pricing", 50, true],
                [LONG, 20],
            ],
            10,
            0,
        ),
        column(3, [["signup", 30]]),
    ],
    moves: [
        { from: { column: 1, step: "/" }, to: { column: 2, step: "/pricing" }, visits: 50 },
        { from: { column: 1, step: "/" }, to: { column: 2, step: LONG }, visits: 20 },
        { from: { column: 2, step: "/pricing" }, to: { column: 3, step: "signup" }, visits: 30 },
    ],
};
const href = (column: number, step: string) =>
    `/journeys?c=${column}&s=${encodeURIComponent(step)}`;

function draw(
    view: "bars" | "cards" = "bars",
    journey = JOURNEY,
    mode: "entry" | "before" = "entry",
) {
    return render(
        withMessages(
            <Sankey
                journey={journey}
                mode={mode}
                view={view}
                title="Journeys"
                nodeHref={href}
                rows={6}
            />,
        ),
    );
}

describe.each(["bars", "cards"] as const)("Sankey (%s)", (view) => {
    it("names every step with its share of the start, each a link that selects it", () => {
        draw(view);
        const pricing = screen.getByRole("link", { name: /^\/pricing, 50% of start, 50 visits/ });
        expect(pricing).toHaveAttribute("href", "/journeys?c=2&s=%2Fpricing");
        expect(pricing).toHaveAttribute("aria-current", "true");
        expect(document.body.textContent).toContain(view === "cards" ? "50% of start" : "50%");
    });

    it("shows Drop-off and Other without making them links", () => {
        draw(view);
        expect(document.body.textContent).toContain("Drop-off");
        expect(document.body.textContent).toContain("Other");
        expect(screen.queryByRole("link", { name: /^Drop-off/ })).toBeNull();
        expect(screen.queryByRole("link", { name: /^Other/ })).toBeNull();
    });

    // Other is the biggest band on a small site, where most steps are under
    // the privacy floor; its tooltip says what it holds and why.
    it("explains Other and Drop-off in their tooltips", () => {
        draw(view);
        const other = screen
            .getByRole("img", { name: /^Other/ })
            .querySelector("title")?.textContent;
        expect(other).toBe(
            "Other: 10 visits, 10% of start. The steps past the 6 most common at this point, and every step made by fewer than 5 visits, which is never named so nobody can be singled out.",
        );
        const drop = screen
            .getByRole("img", { name: /^Drop-off/ })
            .querySelector("title")?.textContent;
        expect(drop).toBe(
            "Drop-off: 20 visits, 20% of start. Visits that ended at the step before.",
        );
    });

    it("explains No earlier step when read backwards", () => {
        draw(
            view,
            {
                ...JOURNEY,
                columns: [column(1, [["/", 80]]), column(2, [["/pricing", 100]], 0, 20)],
            },
            "before",
        );
        const none = screen
            .getByRole("img", { name: /^No earlier step/ })
            .querySelector("title")?.textContent;
        expect(none).toBe(
            "No earlier step: 20 visits, 20% of start. Visits that began at the step after, with nothing before it.",
        );
    });

    // The count is the page's language, as everything else in it.
    it("counts visits in the page's language", () => {
        render(
            withMessages(
                <Sankey
                    journey={JOURNEY}
                    mode="entry"
                    view={view}
                    title="Pfade"
                    nodeHref={href}
                    rows={6}
                />,
                "de",
            ),
        );
        expect(
            screen.getByRole("link", { name: /^\/pricing, 50\s%\sdes Starts, 50 Besuche/ }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole("img", { name: /^Andere/ }).querySelector("title")?.textContent,
        ).toMatch(/^Andere: 10 Besuche, 10\s%\sdes Starts\./);
        expect(document.body.innerHTML).not.toMatch(/\bvisits\b/);
    });

    it("hatches Other with a pattern the page defines", () => {
        draw(view);
        const other = screen.getByRole("img", { name: /^Other/ });
        const shape = other.querySelector("rect")!;
        const fill = shape.getAttribute("fill") ?? "";
        const id = /url\(#([^)]+)\)/.exec(fill)?.[1];
        expect(id).toBeTruthy();
        expect(id).toMatch(/^[A-Za-z][\w-]*$/);
        expect(document.getElementById(id!)?.tagName.toLowerCase()).toBe("pattern");
    });

    it("gives each step's share of the previous step in its tooltip", () => {
        draw(view);
        const pricing = screen.getByRole("link", { name: /^\/pricing/ });
        expect(pricing.querySelector("title")!.textContent).toContain("50% of the previous step");
    });

    it("puts each step header over its own column", () => {
        render(
            withMessages(
                <Sankey
                    journey={JOURNEY}
                    mode="entry"
                    view={view}
                    title="Journeys"
                    nodeHref={href}
                    headers={{ labels: ["Step 1 · /", "Step 2", "Step 3"] }}
                />,
            ),
        );
        const { columnX } = layoutFlow(JOURNEY, { mode: "entry", view, width: 960 }, EN);
        const items = document.querySelectorAll(".flow-headers li");
        expect(items).toHaveLength(3);
        items.forEach((item, index) => {
            const left = Number.parseFloat((item as HTMLElement).style.left);
            expect(left).toBeCloseTo(((columnX[index]! + 8) / 976) * 100, 1);
        });
    });

    it("cuts a long name short on the chart, keeping it whole in its name", () => {
        draw(view);
        expect(
            screen.getByRole("link", { name: new RegExp(`^${LONG}, 20% of start`) }),
        ).toBeTruthy();
        expect(
            [...document.querySelectorAll("text")].some((text) => text.textContent!.includes("…")),
        ).toBe(true);
    });

    it("keeps the selected path solid and fades the rest", () => {
        draw(view);
        expect(document.querySelectorAll("[data-faded]").length).toBeGreaterThan(0);
        expect(document.querySelector("path[data-lit]")).toBeTruthy();
    });

    it("previews a path while a step is pointed at", () => {
        const journey = {
            ...JOURNEY,
            columns: JOURNEY.columns.map((each) => ({
                ...each,
                steps: each.steps.map((node) => ({ ...node, chosen: false })),
            })),
        };
        draw(view, journey);
        expect(document.querySelectorAll("[data-faded]")).toHaveLength(0);
        fireEvent.pointerEnter(screen.getByRole("link", { name: /^signup/ }));
        expect(document.querySelectorAll("[data-faded]").length).toBeGreaterThan(0);
    });

    it("moves focus between steps with the arrow keys", () => {
        draw(view);
        const root = screen.getByRole("link", { name: /^\/, / });
        root.focus();
        fireEvent.keyDown(root, { key: "ArrowRight" });
        expect(document.activeElement).toBe(screen.getByRole("link", { name: /^\/pricing/ }));
    });

    it("has no accessibility violations", async () => {
        const { container } = draw(view);
        await expectNoAxeViolations(container);
    });
});

describe("FlowHeaders", () => {
    it("names each step, and offers to add one at the far end and remove the far step", () => {
        render(
            withMessages(
                <FlowHeaders
                    labels={["Step 1 · /", "Step 2", "Step 3"]}
                    add={{ side: "end", href: "/j?depth=4" }}
                    remove={{ side: "end", href: "/j?depth=2" }}
                />,
            ),
        );
        expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(
            expect.arrayContaining(["Step 1 · /", "Step 2"]),
        );
        expect(screen.getByRole("link", { name: "Add a step after" })).toHaveAttribute(
            "href",
            "/j?depth=4",
        );
        expect(screen.getByRole("link", { name: "Remove step 3" })).toHaveAttribute(
            "href",
            "/j?depth=2",
        );
    });

    it("adds at the start when the journey reads backwards", () => {
        render(
            withMessages(
                <FlowHeaders
                    labels={["Step −2", "Step −1", "signup"]}
                    add={{ side: "start", href: "/j?depth=4" }}
                />,
            ),
        );
        expect(screen.getByRole("link", { name: "Add a step before" })).toHaveAttribute(
            "href",
            "/j?depth=4",
        );
    });
});
