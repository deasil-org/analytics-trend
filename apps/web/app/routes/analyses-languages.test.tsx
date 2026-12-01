import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { englishLeft } from "../i18n/english-left.ts";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Goal, GoalsReport } from "../lib/goals.ts";
import { goalRuleText } from "../lib/goals.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import { NOW, projectContext } from "../lib/test-fixtures.ts";
import { EditFunnelView } from "./funnel-edit.tsx";
import { NewFunnelView } from "./funnel-new.tsx";
import { FunnelsView, type Funnel, type FunnelReport } from "./funnels.tsx";
import { EditGoalView } from "./goal-edit.tsx";
import { NewGoalView } from "./goal-new.tsx";
import { GoalsView } from "./goals.tsx";

// Goals in every language: the report with each goal's
// menu and the question before one is deleted, and the pages that add a goal
// and change one, as a French, Spanish, Portuguese or German login sees them.

const SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const BOUNDS = { first: "2026-01-01", today: NOW.slice(0, 10) };
const AMAZON: Goal = {
    id: "g2",
    name: "Amazon click",
    kind: "event",
    eventName: "affiliate_click",
    propertyKey: "store",
    propertyValue: "amazon",
    path: null,
    filling: false,
};
const RECIPES: Goal = {
    id: "g3",
    name: "Opened a recipe",
    kind: "page",
    eventName: null,
    propertyKey: null,
    propertyValue: null,
    path: "/recipes/*",
    filling: true,
};
const REPORT: GoalsReport = {
    scope: {
        from: "2026-08-23",
        to: "2026-09-21",
        previous: { from: "2026-07-24", to: "2026-08-22" },
        filters: [],
    },
    goals: [
        {
            id: "g2",
            name: "Amazon click",
            completions: 40,
            conversions: 30,
            conversionRate: 0.05,
            previousConversions: 20,
            filling: false,
        },
        {
            id: "g3",
            name: "Opened a recipe",
            completions: 0,
            conversions: 0,
            conversionRate: 0,
            previousConversions: 0,
            filling: true,
        },
    ],
    series: {
        bucket: "day",
        lines: [
            {
                value: "g2",
                points: [
                    { label: "2026-09-20", value: 1 },
                    { label: "2026-09-21", value: 2 },
                ],
            },
        ],
    },
    goalFrom: null,
};

describe.each(["fr", "es", "pt", "de"] as const)("Goals in %s", (locale) => {
    const words = allMessages(locale);
    const ta = createTranslator(locale, words, "analyses");
    const td = createTranslator(locale, words, "dashboard");
    const render = () =>
        renderRoute(
            <GoalsView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                report={REPORT}
                goals={[AMAZON, RECIPES]}
                error={null}
            />,
            {
                locale,
                path: "/projects/p1/goals",
                source: "login",
            },
        );

    it("is headed in that language", () => {
        render();
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            words.dashboard!.sectionGoals,
        );
    });

    it("leaves none of the analyses' or the frame's English on the page", () => {
        const { container } = render();
        expect(englishLeft(container, locale, ["analyses", "dashboard"])).toEqual([]);
    });

    it("names each goal's menu, its entries and the question before a delete in that language", async () => {
        const user = userEvent.setup();
        render();
        await user.click(
            screen.getByRole("button", { name: td("actionsFor", { name: "Amazon click" }) }),
        );
        const menu = await screen.findByRole("menu");
        expect(englishLeft(menu, locale, ["analyses", "dashboard"])).toEqual([]);
        await user.click(within(menu).getByRole("menuitem", { name: ta("delete") }));
        const dialog = await screen.findByRole("alertdialog", { name: ta("deleteGoalTitle") });
        expect(englishLeft(dialog, locale, ["analyses", "dashboard"])).toEqual([]);
        expect(within(dialog).getByRole("button", { name: ta("deleteGoal") })).toBeInTheDocument();
        expect(within(dialog).getByRole("button", { name: ta("keepIt") })).toBeInTheDocument();
    });

    it("describes each goal's rule in that language", () => {
        expect(goalRuleText(AMAZON, ta)).not.toMatch(/^Event /);
    });

    it("has no accessibility violations", async () => {
        const { container } = render();
        await expectNoAxeViolations(container);
    });
});

describe.each(["fr", "es", "pt", "de"] as const)("A goal's own pages in %s", (locale) => {
    const words = allMessages(locale);
    const ta = createTranslator(locale, words, "analyses");
    const options = { locale, path: "/projects/p1/goals/new", source: "login" } as const;
    const back = "/projects/p1/goals";

    it("adds a goal on a page with none of the English left, the library's own words included", () => {
        const { container } = renderRoute(
            <NewGoalView context={projectContext()} back={back} error={null} />,
            options,
        );
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(ta("newGoal"));
        expect(screen.getByRole("link", { name: ta("backToGoals") })).toHaveAttribute("href", back);
        expect(englishLeft(container, locale, ["analyses", "dashboard"])).toEqual([]);
        // The count under the name is the component library's, in the page's language.
        expect(container.textContent).not.toMatch(/\bcharacters\b/);
    });

    it("changes a goal on a page with none of the English left", () => {
        const { container } = renderRoute(
            <EditGoalView context={projectContext()} goal={AMAZON} back={back} error={null} />,
            options,
        );
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            ta("changeNamed", { name: "Amazon click" }),
        );
        expect(englishLeft(container, locale, ["analyses", "dashboard"])).toEqual([]);
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <EditGoalView context={projectContext()} goal={AMAZON} back={back} error={null} />,
            options,
        );
        await expectNoAxeViolations(container);
    });
});

// Funnels in every language: the report with the chosen funnel's menu, and
// the pages that add a funnel and change one.
const STEPS: FunnelReport = {
    scope: { from: "2026-08-23", to: "2026-09-21", previous: null, filters: [] },
    steps: [
        { goalId: "g2", name: "Amazon click", visitors: 200, withheld: false },
        { goalId: "g3", name: "Opened a recipe", visitors: 50, withheld: false },
    ],
    window: "1d",
    from: "2026-08-23",
};
const FUNNEL: Funnel = { id: "f1", name: "Click to recipe", goalIds: ["g2", "g3"], window: "1d" };

describe.each(["fr", "es", "pt", "de"] as const)("Funnels in %s", (locale) => {
    const words = allMessages(locale);
    const ta = createTranslator(locale, words, "analyses");
    const td = createTranslator(locale, words, "dashboard");
    const options = { locale, path: "/projects/p1/funnels", source: "login" } as const;
    const back = "/projects/p1/funnels";

    it("leaves none of the English on the report, its menu or the question before a delete", async () => {
        const user = userEvent.setup();
        const { container } = renderRoute(
            <FunnelsView
                context={projectContext()}
                scope={SCOPE}
                bounds={BOUNDS}
                goals={[AMAZON, RECIPES]}
                funnels={[FUNNEL]}
                chosen="f1"
                report={STEPS}
                error={null}
            />,
            options,
        );
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            words.dashboard!.sectionFunnels,
        );
        expect(englishLeft(container, locale, ["analyses", "dashboard"])).toEqual([]);
        await user.click(
            screen.getByRole("button", { name: td("actionsFor", { name: "Click to recipe" }) }),
        );
        const menu = await screen.findByRole("menu");
        expect(englishLeft(menu, locale, ["analyses", "dashboard"])).toEqual([]);
        await user.click(within(menu).getByRole("menuitem", { name: ta("delete") }));
        const dialog = await screen.findByRole("alertdialog", { name: ta("deleteFunnelTitle") });
        expect(englishLeft(dialog, locale, ["analyses", "dashboard"])).toEqual([]);
    });

    it("adds a funnel on a page with none of the English left", () => {
        const { container } = renderRoute(
            <NewFunnelView
                context={projectContext()}
                goals={[AMAZON, RECIPES]}
                back={back}
                error={null}
            />,
            options,
        );
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(ta("newFunnel"));
        expect(screen.getByRole("link", { name: ta("backToFunnels") })).toHaveAttribute(
            "href",
            back,
        );
        expect(englishLeft(container, locale, ["analyses", "dashboard"])).toEqual([]);
    });

    it("changes a funnel on a page with none of the English left, and no accessibility violations", async () => {
        const { container } = renderRoute(
            <EditFunnelView
                context={projectContext()}
                goals={[AMAZON, RECIPES]}
                funnel={FUNNEL}
                back={back}
                error={null}
            />,
            options,
        );
        expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
            ta("changeNamed", { name: "Click to recipe" }),
        );
        expect(englishLeft(container, locale, ["analyses", "dashboard"])).toEqual([]);
        await expectNoAxeViolations(container);
    });
});
