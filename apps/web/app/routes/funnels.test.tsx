import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Goal } from "../lib/goals.ts";
import { renderRoute, withMessages } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import { accountRoutes, asRole, json, mockApi, NOW, projectContext } from "../lib/test-fixtures.ts";
import { action, FunnelsView, loader, type Funnel, type FunnelReport } from "./funnels.tsx";

const SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const WEEK: Scope = { range: { kind: "preset", days: 7 }, filters: [] };
const BOUNDS = { first: "2026-01-01", today: NOW.slice(0, 10) };
const goal = (id: string, name: string): Goal => ({
    id,
    name,
    kind: "event",
    eventName: id,
    propertyKey: null,
    propertyValue: null,
    path: null,
    filling: false,
});
const GOALS = [
    goal("g1", "Opened a recipe"),
    goal("g2", "Saved a recipe"),
    goal("g3", "Signed up"),
];
const FUNNEL: Funnel = {
    id: "f1",
    name: "Recipe to save",
    goalIds: ["g1", "g2", "g3"],
    window: "1d",
};
const OTHER: Funnel = { id: "f2", name: "Save then sign up", goalIds: ["g2", "g3"], window: "7d" };
const REPORT: FunnelReport = {
    scope: { from: "2026-08-23", to: "2026-09-21", previous: null, filters: [] },
    steps: [
        { goalId: "g1", name: "Opened a recipe", visitors: 200, withheld: false },
        { goalId: "g2", name: "Saved a recipe", visitors: 50, withheld: false },
        { goalId: "g3", name: "Signed up", visitors: null, withheld: true },
    ],
    window: "1d",
    from: "2026-08-23",
};

type Options = {
    role?: "read" | "write" | "admin";
    demo?: boolean;
    goals?: Goal[];
    funnels?: Funnel[];
    report?: FunnelReport | null;
    scope?: Scope;
    error?: string | null;
};

function funnelsView(options: Options = {}) {
    const context = {
        ...asRole(projectContext(), options.role ?? "admin"),
        ...(options.demo ? { demo: true as const } : {}),
    };
    const funnels = options.funnels ?? [FUNNEL, OTHER];
    return (
        <FunnelsView
            context={context}
            scope={options.scope ?? SCOPE}
            bounds={BOUNDS}
            goals={options.goals ?? GOALS}
            funnels={funnels}
            chosen={funnels[0]?.id ?? null}
            report={options.report === undefined ? REPORT : options.report}
            error={options.error ?? null}
        />
    );
}

const view = (options: Options = {}) => renderRoute(funnelsView(options));

// The page in a route whose action records what it is sent, as the real one's would be.
function viewSending(options: Options = {}) {
    const sent: Record<string, string>[] = [];
    const router = createMemoryRouter(
        [
            {
                path: "*",
                element: withMessages(funnelsView(options)),
                action: async ({ request }) => {
                    sent.push(
                        Object.fromEntries(
                            [...(await request.formData())].map(([key, value]) => [
                                key,
                                String(value),
                            ]),
                        ),
                    );
                    return null;
                },
            },
        ],
        { initialEntries: ["/projects/p-site/funnels"] },
    );
    render(<RouterProvider router={router} />);
    return sent;
}

function post(fields: [string, string][], search = "") {
    const form = new FormData();
    for (const [key, value] of fields) form.append(key, value);
    return new Request(`http://localhost/projects/p-site/funnels${search}`, {
        method: "POST",
        body: form,
    });
}

describe("Funnels loader", () => {
    it("reads the funnels and goals, and counts the chosen funnel, the first by default", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/p-site/funnels"
                ? json({ funnels: [FUNNEL, OTHER] })
                : path === "/api/projects/p-site/goals"
                  ? json({ goals: GOALS })
                  : path.startsWith("/api/projects/p-site/funnels/report")
                    ? json(REPORT)
                    : accountRoutes(method, path),
        );
        const first = await loader({
            request: new Request("http://localhost/projects/p-site/funnels?range=7"),
            params: { projectId: "p-site" },
        });
        const second = await loader({
            request: new Request("http://localhost/projects/p-site/funnels?funnel=f2"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(first.chosen).toBe("f1");
        expect(api.calls).toContain("GET /api/projects/p-site/funnels/report?funnel=f1&range=7");
        expect(second.chosen).toBe("f2");
        expect(api.calls).toContain("GET /api/projects/p-site/funnels/report?funnel=f2&range=30");
    });

    it("counts nothing when there are no funnels", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/p-site/funnels"
                ? json({ funnels: [] })
                : path === "/api/projects/p-site/goals"
                  ? json({ goals: [] })
                  : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/funnels"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(data.report).toBeNull();
        expect(api.calls.some((call) => call.includes("/funnels/report"))).toBe(false);
    });
});

describe("FunnelsView", () => {
    it("lists the funnels, the chosen one marked", () => {
        view();
        const list = within(screen.getByRole("navigation", { name: "Funnels" }));
        expect(list.getByRole("link", { name: "Recipe to save" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(list.getByRole("link", { name: "Save then sign up" })).toHaveAttribute(
            "href",
            "/projects/p-site/funnels?funnel=f2",
        );
    });

    it("shows each step's visitors, its share of the first and what carried on from the step before", () => {
        view();
        const steps = within(screen.getByRole("table", { name: /Recipe to save, step by step/ }));
        const saved = within(steps.getByRole("row", { name: /Saved a recipe/ }));
        expect(saved.getByText("50")).toBeTruthy();
        expect(saved.getAllByText("25%")).toHaveLength(2);
        expect(screen.getByText(/within 1 day of the first step/i)).toBeTruthy();
    });

    it("withholds a step reached by fewer than 5, and every percentage that would reveal it", () => {
        view();
        const signed = within(
            within(screen.getByRole("table", { name: /step by step/ })).getByRole("row", {
                name: /Signed up/,
            }),
        );
        expect(signed.getByText("fewer than 5")).toBeTruthy();
        expect(signed.getAllByText("—")).toHaveLength(2);
    });

    it("says when the range reaches past the 90 days a funnel can cover", () => {
        view({
            report: {
                ...REPORT,
                scope: { ...REPORT.scope, from: "2026-01-01" },
                from: "2026-06-24",
            },
        });
        expect(
            screen.getByText(/Funnels cover the last 90 days: counted from Jun 24/),
        ).toBeTruthy();
    });

    it("shows the funnels and nothing to fill in: adding and changing are pages of their own", () => {
        view();
        expect(screen.queryByRole("form")).toBeNull();
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(screen.queryByText("Manage funnels")).toBeNull();
    });

    it("offers Write and Admin a new funnel and the chosen funnel's menu, and Read and the demo neither", () => {
        const { unmount } = view({ role: "write" });
        expect(screen.getByRole("link", { name: "New funnel" })).toHaveAttribute(
            "href",
            "/projects/p-site/funnels/new",
        );
        // As tall as the range picker beside it in the header.
        expect(screen.getByRole("link", { name: "New funnel" })).toHaveAttribute("data-size", "lg");
        expect(
            screen.getByRole("button", { name: "Actions for Recipe to save" }),
        ).toBeInTheDocument();
        unmount();

        const read = view({ role: "read" });
        expect(screen.queryByRole("link", { name: "New funnel" })).toBeNull();
        expect(screen.queryByRole("button", { name: /^Actions for / })).toBeNull();
        read.unmount();

        view({ demo: true });
        expect(screen.queryByRole("link", { name: "New funnel" })).toBeNull();
        expect(screen.queryByRole("button", { name: /^Actions for / })).toBeNull();
    });

    it("opens the funnel's menu on Edit, a link to its page that keeps the range, and Delete", async () => {
        const user = userEvent.setup();
        view({ scope: WEEK });
        expect(screen.getByRole("link", { name: "New funnel" })).toHaveAttribute(
            "href",
            "/projects/p-site/funnels/new?range=7",
        );
        await user.click(screen.getByRole("button", { name: "Actions for Recipe to save" }));
        const menu = within(
            await screen.findByRole("menu", { name: "Actions for Recipe to save" }),
        );
        expect(menu.getByRole("menuitem", { name: "Edit" })).toHaveAttribute(
            "href",
            "/projects/p-site/funnels/f1/edit?range=7",
        );
        expect(menu.getByRole("menuitem", { name: "Delete" })).toHaveAttribute(
            "data-tone",
            "danger",
        );
    });

    it("asks before deleting, naming the funnel, and deletes only on the answer", async () => {
        const user = userEvent.setup();
        const sent = viewSending();
        await user.click(screen.getByRole("button", { name: "Actions for Recipe to save" }));
        await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
        const dialog = within(await screen.findByRole("alertdialog", { name: "Delete a funnel" }));
        expect(
            dialog.getByText("Delete “Recipe to save”? Its goals are kept."),
        ).toBeInTheDocument();
        await waitFor(() => expect(dialog.getByRole("button", { name: "Keep it" })).toHaveFocus());
        expect(sent).toEqual([]);
        await user.click(dialog.getByRole("button", { name: "Delete funnel" }));
        await waitFor(() => expect(sent).toEqual([{ intent: "delete", funnelId: "f1" }]));
    });

    it("says why a delete was refused, above the funnels", () => {
        view({ error: "That could not be saved." });
        expect(screen.getByRole("alert")).toHaveTextContent("That could not be saved.");
    });

    it("explains that funnels are built from goals when there are none, and leads Write to add one", () => {
        const { unmount } = view({ goals: [], funnels: [], report: null, role: "write" });
        expect(screen.getByText("Funnels are built from goals")).toBeTruthy();
        expect(screen.getByRole("link", { name: "Add a goal" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals/new",
        );
        // No funnel can be made yet, so none is offered.
        expect(screen.queryByRole("link", { name: "New funnel" })).toBeNull();
        unmount();
        view({ goals: [], funnels: [], report: null, role: "read" });
        expect(screen.getByText("Funnels are built from goals")).toBeTruthy();
        expect(screen.queryByRole("link", { name: "Add a goal" })).toBeNull();
    });

    it("explains funnels when there are goals and no funnel yet, and offers Write the first one there and nowhere else", () => {
        const { unmount } = view({ funnels: [], report: null, role: "write" });
        expect(screen.getByText("No funnels yet")).toBeTruthy();
        expect(screen.getAllByRole("link", { name: "New funnel" })).toHaveLength(1);
        unmount();
        view({ funnels: [], report: null, role: "read" });
        expect(screen.queryByRole("link", { name: "New funnel" })).toBeNull();
    });

    it("has no accessibility violations, with the question before a delete open too", async () => {
        const user = userEvent.setup();
        const { container } = view();
        await expectNoAxeViolations(container);
        await user.click(screen.getByRole("button", { name: "Actions for Recipe to save" }));
        await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
        await expectNoAxeViolations(await screen.findByRole("alertdialog"));
    });
});

describe("Funnels action", () => {
    it("deletes through the API, then comes back to the page at the range it was sent from", async () => {
        const sent: { method: string; path: string }[] = [];
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/funnels")) {
                sent.push({ method, path });
                return new Response(null, { status: 204 });
            }
            return accountRoutes(method, path);
        });
        const deleted = (await action({
            request: post(
                [
                    ["intent", "delete"],
                    ["funnelId", "f1"],
                ],
                "?range=7&funnel=f1",
            ),
            params: { projectId: "p-site" },
        })) as Response;
        api.restore();
        expect(sent).toEqual([{ method: "DELETE", path: "/api/projects/p-site/funnels/f1" }]);
        expect(deleted.status).toBe(302);
        // The range is kept; the funnel that was chosen is gone, so it is not asked for again.
        expect(deleted.headers.get("location")).toBe("/projects/p-site/funnels?range=7");
    });

    it("adds and changes nothing: those are their own pages' to send", async () => {
        const api = mockApi((method, path) => accountRoutes(method, path));
        const result = await action({
            request: post([
                ["intent", "create"],
                ["name", "x"],
                ["window", "1d"],
                ["step", "g1"],
            ]),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(result).toEqual({ error: null });
        expect(api.calls.filter((call) => !call.startsWith("GET "))).toEqual([]);
    });

    it("shows the API's reason when it refuses", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/p-site/funnels/f1" && method === "DELETE"
                ? json({ error: "Only Write and Admin delete funnels." }, 403)
                : accountRoutes(method, path),
        );
        const result = await action({
            request: post([
                ["intent", "delete"],
                ["funnelId", "f1"],
            ]),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(result).toEqual({ error: "Only Write and Admin delete funnels." });
    });
});

describe("Funnels' download", () => {
    it("downloads the chosen funnel's steps", () => {
        view();
        expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
            "href",
            "/projects/p-site/funnels.csv?funnel=f1",
        );
    });
});

describe("FunnelsView and visitors counted without storing anything", () => {
    it("says they are followed within one day only when the range has any", () => {
        view({ report: { ...REPORT, dayOnlyVisitors: 3 } });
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
