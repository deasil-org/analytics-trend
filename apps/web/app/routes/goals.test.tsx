import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { goalRuleText } from "../lib/goals.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Goal, GoalsReport } from "../lib/goals.ts";
import { renderRoute, withMessages } from "../lib/render.tsx";
import type { Scope } from "../lib/scope.ts";
import {
    accountRoutes,
    asRole,
    EXTENSION,
    json,
    mockApi,
    NOW,
    projectContext,
} from "../lib/test-fixtures.ts";
import { action, GoalsView, loader } from "./goals.tsx";
import { allMessages } from "../i18n/messages.server.ts";
import { createTranslator } from "../i18n/react.tsx";

const EN = createTranslator("en", allMessages("en"), "analyses");

const SCOPE: Scope = { range: { kind: "preset", days: 30 }, filters: [] };
const WEEK: Scope = { range: { kind: "preset", days: 7 }, filters: [] };
const BOUNDS = { first: "2026-01-01", today: NOW.slice(0, 10) };

const SIGNUP: Goal = {
    id: "g1",
    name: "Signed up",
    kind: "event",
    eventName: "newsletter_signup",
    propertyKey: null,
    propertyValue: null,
    path: null,
    filling: false,
};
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
        {
            id: "g1",
            name: "Signed up",
            completions: 12,
            conversions: 12,
            conversionRate: 0.02,
            previousConversions: 15,
            filling: false,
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
const EMPTY: GoalsReport = { ...REPORT, goals: [], series: { bucket: "day", lines: [] } };

type Options = {
    role?: "read" | "write" | "admin";
    demo?: boolean;
    report?: GoalsReport;
    goals?: Goal[];
    scope?: Scope;
    error?: string | null;
};

function goalsView(options: Options = {}) {
    const base = projectContext();
    const context = {
        ...asRole(base, options.role ?? "admin"),
        ...(options.demo ? { demo: true as const } : {}),
    };
    return (
        <GoalsView
            context={context}
            scope={options.scope ?? SCOPE}
            bounds={BOUNDS}
            report={options.report ?? REPORT}
            goals={options.goals ?? [AMAZON, RECIPES, SIGNUP]}
            error={options.error ?? null}
        />
    );
}

const view = (options: Options = {}) => renderRoute(goalsView(options));

// The page in a route whose action records what it is sent, as the real one's would be.
function viewSending(options: Options = {}) {
    const sent: Record<string, string>[] = [];
    const router = createMemoryRouter(
        [
            {
                path: "*",
                element: withMessages(goalsView(options)),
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
        { initialEntries: ["/projects/p-site/goals"] },
    );
    render(<RouterProvider router={router} />);
    return sent;
}

function post(fields: Record<string, string>, search = "") {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request(`http://localhost/projects/p-site/goals${search}`, {
        method: "POST",
        body: form,
    });
}

const grid = () => within(screen.getByRole("grid", { name: "Goals" }));

describe("goalRuleText", () => {
    it("says what each kind of goal counts", () => {
        expect(goalRuleText(SIGNUP, EN)).toBe("Event newsletter_signup");
        expect(goalRuleText(AMAZON, EN)).toBe("Event affiliate_click where store is amazon");
        expect(goalRuleText(RECIPES, EN)).toBe("Page /recipes/* and every page under it");
    });
});

describe("Goals loader", () => {
    it("reads the report for the scope, and the goals", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/projects/p-site/goals/report")
                ? json(REPORT)
                : path === "/api/projects/p-site/goals"
                  ? json({ goals: [SIGNUP] })
                  : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/goals?range=7"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(api.calls).toContain("GET /api/projects/p-site/goals/report?range=7");
        expect(data.goals).toEqual([SIGNUP]);
    });
});

describe("GoalsView", () => {
    it("lists each goal with its conversions, rate and completions, linking to where it came from", () => {
        view();
        expect(grid().getByRole("link", { name: /^Amazon click/ })).toHaveAttribute(
            "href",
            "/projects/p-site/sources?goal=g2",
        );
        const amazon = grid()
            .getByRole("link", { name: /^Amazon click/ })
            .closest("tr")!;
        expect(amazon.textContent).toContain("30");
        expect(amazon.textContent).toContain("40");
        expect(amazon.textContent).toContain("5.0%");
    });

    it("links an extension's goals to Locations, which it has in place of Sources", () => {
        const context = { ...projectContext(EXTENSION) };
        renderRoute(
            <GoalsView
                context={context}
                scope={SCOPE}
                bounds={BOUNDS}
                report={REPORT}
                goals={[SIGNUP]}
                error={null}
            />,
        );
        expect(screen.getByRole("link", { name: /^Signed up/ })).toHaveAttribute(
            "href",
            "/projects/p-ext/locations?goal=g1",
        );
    });

    it("says a goal is still being counted", () => {
        view();
        const row = grid()
            .getByRole("link", { name: /^Opened a recipe/ })
            .closest("tr")!;
        expect(row.textContent).toContain("Counting the last 90 days…");
    });

    it("shows the goals and nothing to fill in: adding and changing are pages of their own", () => {
        view();
        expect(screen.queryByRole("form")).toBeNull();
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(screen.queryByText("Manage goals")).toBeNull();
    });

    it("offers Write and Admin a new goal and each goal's menu, and Read neither", () => {
        const { unmount } = view({ role: "write" });
        expect(screen.getByRole("link", { name: "New goal" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals/new",
        );
        // As tall as the range picker beside it in the header.
        expect(screen.getByRole("link", { name: "New goal" })).toHaveAttribute("data-size", "lg");
        for (const goal of [AMAZON, RECIPES, SIGNUP]) {
            expect(
                grid().getByRole("button", { name: `Actions for ${goal.name}` }),
            ).toBeInTheDocument();
        }
        unmount();

        view({ role: "read" });
        expect(screen.queryByRole("link", { name: "New goal" })).toBeNull();
        expect(screen.queryByRole("button", { name: /^Actions for / })).toBeNull();
        expect(screen.queryByRole("columnheader", { name: "Actions" })).toBeNull();
    });

    it("offers no changes in the demo", () => {
        view({ demo: true });
        expect(screen.queryByRole("link", { name: "New goal" })).toBeNull();
        expect(screen.queryByRole("button", { name: /^Actions for / })).toBeNull();
    });

    it("carries the range to a goal's pages, so coming back lands on the same days", async () => {
        const user = userEvent.setup();
        view({ scope: WEEK });
        expect(screen.getByRole("link", { name: "New goal" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals/new?range=7",
        );
        await user.click(grid().getByRole("button", { name: "Actions for Signed up" }));
        expect(await screen.findByRole("menuitem", { name: "Edit" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals/g1/edit?range=7",
        );
    });

    it("opens a goal's menu on Edit, a link to its page, and Delete", async () => {
        const user = userEvent.setup();
        view();
        await user.click(grid().getByRole("button", { name: "Actions for Signed up" }));
        const menu = within(await screen.findByRole("menu", { name: "Actions for Signed up" }));
        expect(menu.getByRole("menuitem", { name: "Edit" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals/g1/edit",
        );
        expect(menu.getByRole("menuitem", { name: "Delete" })).toHaveAttribute(
            "data-tone",
            "danger",
        );
        expect(menu.getAllByRole("menuitem")).toHaveLength(2);
    });

    it("asks before deleting, naming the goal, and starts on the harmless answer", async () => {
        const user = userEvent.setup();
        const sent = viewSending();
        await user.click(grid().getByRole("button", { name: "Actions for Signed up" }));
        await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
        const dialog = within(await screen.findByRole("alertdialog", { name: "Delete a goal" }));
        expect(
            dialog.getByText("Delete “Signed up” and its history? This cannot be undone."),
        ).toBeInTheDocument();
        await waitFor(() => expect(dialog.getByRole("button", { name: "Keep it" })).toHaveFocus());
        await user.click(dialog.getByRole("button", { name: "Keep it" }));
        await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
        expect(sent).toEqual([]);
    });

    it("deletes the goal once the question is answered", async () => {
        const user = userEvent.setup();
        const sent = viewSending();
        await user.click(grid().getByRole("button", { name: "Actions for Signed up" }));
        await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
        await user.click(await screen.findByRole("button", { name: "Delete goal" }));
        await waitFor(() => expect(sent).toEqual([{ intent: "delete", goalId: "g1" }]));
    });

    it("says why a delete was refused, above the goals", () => {
        view({ error: "A funnel uses this goal." });
        expect(screen.getByRole("alert")).toHaveTextContent("A funnel uses this goal.");
    });

    it("explains goals when there are none, and offers Write the first one there and nowhere else", () => {
        const { unmount } = view({ goals: [], report: EMPTY, role: "write" });
        expect(screen.getByText("No goals yet")).toBeTruthy();
        expect(screen.getByText(/a signup, an affiliate click or a thank-you page/)).toBeTruthy();
        // The same action twice on one screen reads as two choices.
        expect(screen.getAllByRole("link", { name: "New goal" })).toHaveLength(1);
        unmount();
        view({ goals: [], report: EMPTY, role: "read" });
        expect(screen.getByText("No goals yet")).toBeTruthy();
        expect(screen.queryByRole("link", { name: "New goal" })).toBeNull();
    });

    it("has no accessibility violations, with the question before a delete open too", async () => {
        const user = userEvent.setup();
        const { container } = view();
        await expectNoAxeViolations(container);
        await user.click(grid().getByRole("button", { name: "Actions for Signed up" }));
        await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
        const dialog = await screen.findByRole("alertdialog");
        await expectNoAxeViolations(dialog);
    });
});

describe("Goals action", () => {
    it("deletes through the API, then comes back to the page at the range it was sent from", async () => {
        const sent: { method: string; path: string }[] = [];
        const api = mockApi((method, path) => {
            if (path.startsWith("/api/projects/p-site/goals")) {
                sent.push({ method, path });
                return new Response(null, { status: 204 });
            }
            return accountRoutes(method, path);
        });
        const params = { projectId: "p-site" };
        const deleted = (await action({
            request: post({ intent: "delete", goalId: "g1" }, "?range=7"),
            params,
        })) as Response;
        api.restore();

        expect(sent).toEqual([{ method: "DELETE", path: "/api/projects/p-site/goals/g1" }]);
        expect(deleted.status).toBe(302);
        expect(deleted.headers.get("location")).toBe("/projects/p-site/goals?range=7");
    });

    it("adds and changes nothing: those are their own pages' to send", async () => {
        const api = mockApi((method, path) => accountRoutes(method, path));
        const result = await action({
            request: post({ intent: "create", name: "x", kind: "event", eventName: "x" }),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(result).toEqual({ error: null });
        expect(api.calls.filter((call) => !call.startsWith("GET "))).toEqual([]);
    });

    it("shows the API's reason when it refuses", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/p-site/goals/g1" && method === "DELETE"
                ? json({ error: "A funnel uses this goal." }, 409)
                : accountRoutes(method, path),
        );
        const result = await action({
            request: post({ intent: "delete", goalId: "g1" }),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(result).toEqual({ error: "A funnel uses this goal." });
    });
});

describe("Goals' download", () => {
    it("downloads the goals table", () => {
        view();
        expect(screen.getByRole("link", { name: "Download CSV" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals.csv",
        );
    });
});

// An event goal may sum a property as revenue, in
// one currency.
describe("revenue on goals", () => {
    const PURCHASE: Goal = {
        id: "g4",
        name: "Purchase",
        kind: "event",
        eventName: "checkout_completed",
        propertyKey: null,
        propertyValue: null,
        path: null,
        revenueKey: "amount",
        revenueCurrency: "USD",
        filling: false,
    };

    it("lists a goal's revenue in its currency, and a dash under 5 conversions", () => {
        view({
            goals: [PURCHASE, SIGNUP],
            report: {
                ...REPORT,
                goals: [
                    {
                        id: "g4",
                        name: "Purchase",
                        completions: 9,
                        conversions: 9,
                        conversionRate: 0.03,
                        previousConversions: 4,
                        filling: false,
                        revenue: 1234.5,
                        previousRevenue: null,
                        currency: "USD",
                    },
                    {
                        id: "g1",
                        name: "Signed up",
                        completions: 12,
                        conversions: 12,
                        conversionRate: 0.02,
                        previousConversions: 15,
                        filling: false,
                    },
                ],
            },
        });
        expect(grid().getByRole("columnheader", { name: "Revenue" })).toBeTruthy();
        expect(
            grid()
                .getByRole("link", { name: /^Purchase/ })
                .closest("tr")!.textContent,
        ).toContain("$1,234.50");
        expect(
            grid()
                .getByRole("link", { name: /^Signed up/ })
                .closest("tr")!.textContent,
        ).toContain("—");
    });

    it("names the revenue in the goal's rule", () => {
        expect(goalRuleText(PURCHASE, EN)).toBe(
            "Event checkout_completed, with revenue from amount in USD",
        );
    });
});

describe("screen goals", () => {
    it("reads a screen goal's rule in words", () => {
        const base = { eventName: null, propertyKey: null, propertyValue: null, path: null };
        expect(goalRuleText({ ...base, kind: "screen", screen: "Settings" }, EN)).toBe(
            "Screen Settings",
        );
        expect(goalRuleText({ ...base, kind: "screen", screen: "Settings*" }, EN)).toBe(
            "Every screen starting with Settings",
        );
    });
});
