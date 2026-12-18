import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Goal } from "../lib/goals.ts";
import type { JourneyColumn } from "../lib/journeys.ts";
import { renderRoute } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import {
    accountRoutes,
    APP,
    EXTENSION,
    json,
    mockApi,
    NOW,
    projectContext,
} from "../lib/test-fixtures.ts";
import { JourneysView, loader, type JourneyReport, type JourneyState } from "./journeys.tsx";

// The Journeys report: modes, choosing steps, the table
// view, the phone lists and what it says when there is nothing to show.

const SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const BOUNDS = { first: "2026-01-01", today: NOW.slice(0, 10) };
const PATH = "/projects/p-site/journeys";
const GOALS: Goal[] = [
    {
        id: "g1",
        name: "Signed up",
        kind: "event",
        eventName: "signup",
        propertyKey: null,
        propertyValue: null,
        path: null,
        filling: false,
    },
];

function column(index: number, steps: [string, number][], ended = 0): JourneyColumn {
    return {
        index,
        total: steps.reduce((sum, [, visits]) => sum + visits, 0),
        steps: steps.map(([step, visits]) => ({ step, visits, withheld: false, chosen: false })),
        other: { visits: 0, withheld: false },
        ended: { visits: ended, withheld: false },
    };
}

const REPORT: JourneyReport = {
    scope: { from: "2026-08-23", to: "2026-09-21", previous: null, filters: [] },
    mode: "entry",
    depth: 5,
    rows: 6,
    from: "2026-08-23",
    visits: 90,
    columns: [
        column(
            1,
            [
                ["/", 60],
                ["/blog", 30],
            ],
            20,
        ),
        column(2, [
            ["/pricing", 50],
            ["/docs", 20],
        ]),
        column(3, []),
        column(4, []),
        column(5, []),
    ],
    moves: [
        { from: { column: 1, step: "/" }, to: { column: 2, step: "/pricing" }, visits: 40 },
        { from: { column: 1, step: "/blog" }, to: { column: 2, step: "/docs" }, visits: 20 },
    ],
};

const ENTRY: JourneyState = {
    mode: "entry",
    step: null,
    goal: null,
    through: [],
    pagesOnly: false,
    depth: 5,
    rows: 6,
    hide: [],
    layout: "bars",
};

function view(
    state: JourneyState = ENTRY,
    report: JourneyReport | null = REPORT,
    context = projectContext(),
) {
    return renderRoute(
        <JourneysView
            context={context}
            scope={SCOPE}
            bounds={BOUNDS}
            goals={GOALS}
            state={state}
            report={report}
        />,
    );
}

async function asks(query: string) {
    const api = mockApi((method, path) =>
        path.startsWith("/api/projects/p-site/journeys")
            ? json(REPORT)
            : path === "/api/projects/p-site/goals"
              ? json({ goals: GOALS })
              : accountRoutes(method, path),
    );
    const data = await loader({
        request: new Request(`http://localhost${PATH}${query}`),
        params: { projectId: "p-site" },
    });
    api.restore();
    return { calls: api.calls, data };
}

describe("the Journeys loader", () => {
    it("asks for journeys from entry by default", async () => {
        expect((await asks("")).calls).toContain(
            "GET /api/projects/p-site/journeys?mode=entry&range=30",
        );
    });

    it("passes on the step, the choices and pages only", async () => {
        const { calls } = await asks(
            "?mode=after&step=%2Fpricing&through=%2Fpricing&through=%2Fsignup&pages=1",
        );
        expect(calls).toContain(
            "GET /api/projects/p-site/journeys?mode=after&step=%2Fpricing&through=%2Fpricing&through=%2Fsignup&pages=1&range=30",
        );
    });

    it("passes on a goal to end before", async () => {
        expect((await asks("?mode=before&goal=g1")).calls).toContain(
            "GET /api/projects/p-site/journeys?mode=before&goal=g1&range=30",
        );
    });

    it("asks for nothing until a step or a goal is chosen", async () => {
        const { calls, data } = await asks("?mode=after");
        expect(calls.some((call) => call.includes("/journeys"))).toBe(false);
        expect(data.report).toBeNull();
    });
});

describe("JourneysView", () => {
    it("offers the three modes", () => {
        view();
        const modes = within(screen.getByRole("navigation", { name: "Journey modes" }));
        expect(modes.getByRole("link", { name: "From entry" })).toHaveAttribute("href", PATH);
        expect(modes.getByRole("link", { name: "After a step" })).toHaveAttribute(
            "href",
            `${PATH}?mode=after`,
        );
        expect(modes.getByRole("link", { name: "Before a step" })).toHaveAttribute(
            "href",
            `${PATH}?mode=before`,
        );
    });

    it("asks for a step or a goal before showing a journey after or before one", () => {
        view({ ...ENTRY, mode: "after" }, null);
        expect(screen.getByLabelText("Step")).toBeTruthy();
        expect(screen.getByLabelText("Or a goal")).toBeTruthy();
        expect(screen.getByText(/Choose a step or a goal/)).toBeTruthy();
    });

    it("makes each step a choice that narrows what follows", () => {
        view();
        const diagram = document.querySelector(".flow") as HTMLElement;
        expect(
            within(diagram).getByRole("link", { name: "/, 67% of start, 60 visits" }),
        ).toHaveAttribute("href", `${PATH}?through=%2F`);
        expect(
            within(diagram).getByRole("link", { name: "/pricing, 56% of start, 50 visits" }),
        ).toHaveAttribute("href", `${PATH}?through=&through=%2Fpricing`);
    });

    it("offers to clear the selection once there is one", () => {
        view({ ...ENTRY, through: ["/"] });
        expect(screen.getByRole("link", { name: "Clear selection" })).toHaveAttribute("href", PATH);
    });

    it("has the same steps as lists for a phone, with the same choices", () => {
        view();
        const lists = within(document.querySelector(".journey-lists") as HTMLElement);
        expect(lists.getByRole("link", { name: /^\/pricing/ })).toHaveAttribute(
            "href",
            `${PATH}?through=&through=%2Fpricing`,
        );
    });

    it("offers the table view and a CSV", () => {
        view();
        expect(screen.getByRole("button", { name: "Show Journeys as a table" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
            "href",
            `${PATH}.csv`,
        );
    });

    it("says from when it counts, and that small numbers are not shown", () => {
        view(ENTRY, { ...REPORT, from: "2026-09-01" });
        expect(screen.getByText(/counted from/)).toBeTruthy();
        expect(screen.getByText(/fewer than 5 visits/)).toBeTruthy();
    });

    it("says so when the range has no journeys", () => {
        view(ENTRY, {
            ...REPORT,
            visits: 0,
            columns: REPORT.columns.map((each) => ({ ...each, steps: [], total: 0 })),
            moves: [],
        });
        expect(screen.getByText("No journeys in this range")).toBeTruthy();
    });

    // An app has Screens only in place of Pages only.
    it("offers screens only for an app", () => {
        view(ENTRY, REPORT, projectContext(APP));
        expect(screen.getByRole("link", { name: "Screens only" })).toHaveAttribute(
            "href",
            `${PATH.replace("p-site", "p-app")}?pages=1`,
        );
        expect(screen.queryByRole("link", { name: "Pages only" })).toBeNull();
    });

    it("offers pages only for a website, and not for an extension", () => {
        const { unmount } = view();
        expect(screen.getByRole("link", { name: "Pages only" })).toHaveAttribute(
            "href",
            `${PATH}?pages=1`,
        );
        unmount();
        view(ENTRY, REPORT, projectContext(EXTENSION));
        expect(screen.queryByRole("link", { name: "Pages only" })).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = view();
        await expectNoAxeViolations(container);
    });
});

describe("the Journeys address", () => {
    it("reads depth, rows, hidden steps and the view, within their limits", async () => {
        const { calls } = await asks("?depth=8&rows=3&hide=search&hide=%2F&layout=cards");
        const asked = calls.find((call) => call.includes("/journeys?"))!;
        expect(asked).toContain("depth=8");
        expect(asked).toContain("rows=3");
        expect(asked).toContain("hide=search");
        expect(asked).not.toContain("layout");
        const { data } = await asks("?depth=99&rows=1&layout=sideways");
        expect(data.state).toMatchObject({ depth: 5, rows: 6, layout: "bars" });
    });

    it("drops a choice that names a hidden step, and choices past the depth", async () => {
        const { data } = await asks(
            "?depth=3&through=%2F&through=search&through=%2Fa&through=%2Fb&hide=search",
        );
        expect(data.state.through).toEqual(["/", null, "/a"]);
    });
});

describe("the Journeys controls", () => {
    it("switches between Bars and Cards, keeping everything else", () => {
        view({ ...ENTRY, rows: 3, hide: ["search"], through: ["/"] });
        const cards = screen.getByRole("link", { name: "Cards" });
        expect(cards.getAttribute("href")).toMatch(/layout=cards/);
        expect(cards.getAttribute("href")).toMatch(/rows=3/);
        expect(cards.getAttribute("href")).toMatch(/hide=search/);
        expect(cards.getAttribute("href")).toMatch(/through=%2F/);
        expect(screen.getByRole("link", { name: "Bars" })).toHaveAttribute("aria-current", "page");
    });

    it("adds a step after, and removes the last, keeping the rest", () => {
        view({ ...ENTRY, hide: ["search"] });
        const add = screen.getByRole("link", { name: "Add a step after" }).getAttribute("href")!;
        expect(add).toMatch(/depth=6/);
        expect(add).toMatch(/hide=search/);
        expect(screen.getByRole("link", { name: "Remove step 5" }).getAttribute("href")).toMatch(
            /depth=4/,
        );
    });

    it("offers no + at eight steps and no − at three", () => {
        const eight = Array.from({ length: 8 }, (_, i) =>
            column(i + 1, i === 0 ? [["/", 60]] : []),
        );
        const { unmount } = view({ ...ENTRY, depth: 8 }, { ...REPORT, depth: 8, columns: eight });
        expect(screen.queryByRole("link", { name: "Add a step after" })).toBeNull();
        unmount();
        view({ ...ENTRY, depth: 3 }, { ...REPORT, depth: 3, columns: REPORT.columns.slice(0, 3) });
        expect(screen.queryByRole("link", { name: /^Remove step/ })).toBeNull();
    });

    it("grows a journey read backwards at its start", () => {
        view({ ...ENTRY, mode: "before", step: "signup" }, { ...REPORT, mode: "before" });
        expect(screen.getByRole("link", { name: "Add a step before" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Remove step 1" })).toBeTruthy();
    });

    it("chooses rows per step in a form that keeps the address", () => {
        view({ ...ENTRY, hide: ["search"], layout: "cards" });
        const form = screen.getByRole("form", { name: "Rows per step" });
        const select = form.querySelector<HTMLSelectElement>('select[name="rows"]')!;
        expect(
            [...select.querySelectorAll("option")]
                .filter((option) => option.value)
                .map((option) => option.textContent),
        ).toEqual(["3", "4", "5", "6", "7", "8", "9", "10"]);
        expect(form.querySelector("input[name='hide'][value='search']")).toBeTruthy();
        expect(form.querySelector("input[name='layout'][value='cards']")).toBeTruthy();
        expect(form.querySelector("input[name='rows']")).toBeNull();
    });

    it("hides a step from the menu, never the anchor, and shows what is hidden as removable chips", () => {
        view(
            { ...ENTRY, mode: "after", step: "/", hide: ["search"] },
            { ...REPORT, mode: "after" },
        );
        const menu = screen.getByRole("group", { name: "Hide events" });
        const hide = within(menu)
            .getAllByRole("link")
            .map((link) => link.textContent);
        expect(hide).toContain("/pricing");
        expect(hide).not.toContain("/");
        const chip = screen.getByRole("link", { name: "Show search again" });
        expect(chip.getAttribute("href")).not.toMatch(/hide=search/);
    });

    it("gives the table each step's share of the start and of the previous step, and each column's drop-off once", async () => {
        view();
        await userEvent.click(screen.getByRole("button", { name: "Show Journeys as a table" }));
        const table = screen.getAllByRole("table")[0]!;
        expect(within(table).getByRole("columnheader", { name: "Share of start" })).toBeTruthy();
        expect(
            within(table).getByRole("columnheader", { name: "Share of previous step" }),
        ).toBeTruthy();
        expect(within(table).queryByRole("columnheader", { name: "Dropped off after" })).toBeNull();
        expect(within(table).getByRole("row", { name: "1 / 60 67% —" })).toBeTruthy();
        expect(within(table).getByRole("row", { name: "2 /pricing 50 56% 56%" })).toBeTruthy();
        expect(within(table).getByRole("row", { name: "1 Drop-off 20 22% —" })).toBeTruthy();
    });

    it("gives the phone lists the share of the start and the drop-off", () => {
        view();
        const lists = document.querySelector(".journey-lists")!;
        expect(lists.textContent).toContain("67% of start");
        expect(lists.textContent).toContain("Drop-off 20");
    });
});

describe("the Journeys page after the final review", () => {
    it("keeps a choice beside its step when a journey read backwards grows or shrinks", () => {
        view(
            {
                ...ENTRY,
                mode: "before",
                step: "signup",
                through: [null, null, null, "recipe_saved"],
            },
            { ...REPORT, mode: "before" },
        );
        const add = new URL(
            screen.getByRole("link", { name: "Add a step before" }).getAttribute("href")!,
            "http://x",
        );
        expect(add.searchParams.getAll("through")).toEqual(["", "", "", "", "recipe_saved"]);
        const remove = new URL(
            screen.getByRole("link", { name: "Remove step 1" }).getAttribute("href")!,
            "http://x",
        );
        expect(remove.searchParams.getAll("through")).toEqual(["", "", "recipe_saved"]);
    });

    it("keeps every hidden step when the range changes", () => {
        view({ ...ENTRY, hide: ["search", "/search"] });
        const week = new URL(
            screen.getByRole("link", { name: "7 days" }).getAttribute("href")!,
            "http://x",
        );
        expect(week.searchParams.getAll("hide")).toEqual(["search", "/search"]);
    });

    it("never offers to hide the step a goal anchors on", () => {
        const report = {
            ...REPORT,
            mode: "after" as const,
            columns: [column(1, [["signup", 60]]), ...REPORT.columns.slice(1)],
        };
        view({ ...ENTRY, mode: "after", goal: "g1" }, report);
        const menu = screen.getByRole("group", { name: "Hide events" });
        expect(within(menu).queryByRole("link", { name: "signup" })).toBeNull();
    });

    it("still shows the hidden steps, to show again, when nothing is left to draw", () => {
        view({ ...ENTRY, hide: ["search"] }, { ...REPORT, visits: 0 });
        expect(screen.getByRole("link", { name: "Show search again" })).toBeTruthy();
    });
});

describe("JourneysView and visitors counted without storing anything", () => {
    it("says they are followed within one day only when the range has any", () => {
        view(ENTRY, { ...REPORT, dayOnlyVisitors: 3 });
        expect(
            screen.getByText(
                "Visitors counted without storing anything are followed within one day (UTC) only.",
            ),
        ).toBeTruthy();
    });

    it("says nothing when the range has none", () => {
        view();
        expect(screen.queryByText(/without storing anything/)).toBeNull();
    });
});
