import { readFileSync } from "node:fs";
import { join } from "node:path";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Goal } from "../lib/goals.ts";
import { renderRoute } from "../lib/render.tsx";
import {
    accountRoutes,
    APP,
    asRole,
    EXTENSION,
    json,
    mockApi,
    projectContext,
    SITE,
} from "../lib/test-fixtures.ts";
import { action as editAction, EditGoalView, loader as editLoader } from "./goal-edit.tsx";
import { action as newAction, loader as newLoader, NewGoalView } from "./goal-new.tsx";

// A goal's own pages: one to add it and one to
// change it, each with the way back to Goals at its top.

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
    filling: false,
};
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

const BACK = "/projects/p-site/goals";
const CSS = readFileSync(join(import.meta.dirname, "..", "styles", "app.css"), "utf8");

function post(path: string, fields: Record<string, string>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request(`http://localhost${path}`, { method: "POST", body: form });
}

const newGoal = (
    options: { role?: "read" | "write" | "admin"; error?: string | null; back?: string } = {},
) =>
    renderRoute(
        <NewGoalView
            context={asRole(projectContext(), options.role ?? "write")}
            back={options.back ?? BACK}
            error={options.error ?? null}
        />,
    );

const editGoal = (
    goal: Goal,
    options: { role?: "read" | "write" | "admin"; error?: string | null } = {},
) =>
    renderRoute(
        <EditGoalView
            context={asRole(projectContext(), options.role ?? "write")}
            goal={goal}
            back={BACK}
            error={options.error ?? null}
        />,
    );

const kinds = () =>
    [...document.querySelectorAll<HTMLInputElement>('form input[name="kind"]')].map(
        (input) => input.value,
    );

describe("NewGoalView", () => {
    it("is the form alone, under the way back and the page's heading", () => {
        newGoal({ back: "/projects/p-site/goals?range=7" });
        expect(screen.getByRole("link", { name: "Back to goals" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals?range=7",
        );
        expect(screen.getByRole("heading", { level: 1, name: "New goal" })).toBeInTheDocument();
        const form = within(screen.getByRole("form", { name: "New goal" }));
        expect(form.getByLabelText(/^Name/)).toBeRequired();
        expect(form.getByLabelText(/^Name/)).toHaveAttribute("maxlength", "60");
        expect(form.getByRole("button", { name: "Add goal" })).toHaveAttribute("type", "submit");
        // No report, no list of the other goals: this page makes one.
        expect(screen.queryByRole("grid")).toBeNull();
    });

    it("offers Cancel, which is the same way back", () => {
        newGoal({ back: "/projects/p-site/goals?range=7" });
        expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals?range=7",
        );
    });

    it("says a new goal is counted from the last 90 days", () => {
        newGoal();
        expect(screen.getByText(/counted from the last 90 days/i)).toBeInTheDocument();
    });

    it("groups each kind's fields, and shows only the chosen kind's by the checked radio", () => {
        newGoal();
        const form = screen.getByRole("form", { name: "New goal" });
        for (const name of ["eventName", "propertyKey", "propertyValue", "revenueKey"]) {
            expect(form.querySelector(`.goal-event-fields input[name="${name}"]`)).toBeTruthy();
        }
        expect(
            form.querySelector('.goal-event-fields select[name="revenueCurrency"]'),
        ).toBeTruthy();
        expect(form.querySelector('.goal-page-fields input[name="path"]')).toBeTruthy();
        expect(form.querySelector('.goal-event-fields input[name="path"]')).toBeNull();
        // A stylesheet rule on the checked radio, so the switch needs no script.
        expect(CSS).toMatch(
            /\.goal-fields:has\(input\[name="kind"\]\[value="page"\]:checked\) \.goal-event-fields/,
        );
        expect(CSS).toMatch(
            /\.goal-fields:has\(input\[name="kind"\]\[value="event"\]:checked\) \.goal-page-fields/,
        );
        expect(form).toHaveClass("goal-fields");
    });

    it("offers a website an event or a page, an app an event or a screen, and an extension an event", () => {
        const { unmount } = newGoal();
        expect(kinds()).toEqual(["event", "page"]);
        expect(document.querySelector('input[name="screen"]')).toBeNull();
        unmount();
        const app = renderRoute(
            <NewGoalView
                context={projectContext({ ...APP, lastEventAt: SITE.lastEventAt })}
                back={BACK}
                error={null}
            />,
        );
        expect(kinds()).toEqual(["event", "screen"]);
        expect(document.querySelector('.goal-screen-fields input[name="screen"]')).toBeTruthy();
        app.unmount();
        renderRoute(<NewGoalView context={projectContext(EXTENSION)} back={BACK} error={null} />);
        expect(kinds()).toEqual(["event"]);
    });

    it("starts on an event, with no currency chosen", () => {
        newGoal();
        expect(
            document.querySelector<HTMLInputElement>('input[name="kind"][value="event"]'),
        ).toBeChecked();
        expect(
            document.querySelector<HTMLSelectElement>('select[name="revenueCurrency"]'),
        ).toHaveValue("");
    });

    it("sets identifiers in the monospace face, where a mistyped one shows", () => {
        newGoal();
        for (const name of ["eventName", "propertyKey", "revenueKey", "path"]) {
            expect(
                document.querySelector(`input[name="${name}"]`)!.closest(".dc-field"),
            ).toHaveClass("identifier-field");
        }
        expect(CSS).toMatch(
            /\.identifier-field \.dc-field-input\s*\{[^}]*font-family:\s*var\(--dc-font-mono\)/,
        );
    });

    it("shows the API's refusal above the form, keeping the form", () => {
        newGoal({ error: "A goal named “x” already exists." });
        expect(screen.getByRole("alert")).toHaveTextContent("A goal named “x” already exists.");
        expect(screen.getByRole("form", { name: "New goal" })).toBeInTheDocument();
    });

    it("tells a role that may not add one so, in place of a form the API would refuse", () => {
        newGoal({ role: "read" });
        expect(screen.queryByRole("form")).toBeNull();
        expect(
            screen.getByText(
                /Your role in .* is Read\. Ask an admin for the Write role to change goals and funnels\./,
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Back to goals" })).toBeInTheDocument();
    });

    it("has no accessibility violations", async () => {
        const { container } = newGoal();
        await expectNoAxeViolations(container);
    });
});

describe("New goal's loader and action", () => {
    it("loads the words the page is written in, and the way back with the list's range", async () => {
        const api = mockApi((method, path) => accountRoutes(method, path));
        const data = await newLoader({
            request: new Request("http://localhost/projects/p-site/goals/new?range=7"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(data.back).toBe("/projects/p-site/goals?range=7");
        expect(Object.keys(data.messages)).toContain("analyses");
    });

    it("creates the goal through the API, then goes back to Goals at the range it came from", async () => {
        const sent: { method: string; path: string; body: unknown }[] = [];
        const api = mockApi((method, path, init) => {
            if (path.startsWith("/api/projects/p-site/goals") && method !== "GET") {
                sent.push({ method, path, body: JSON.parse(String(init?.body)) });
                return json({ id: "g9" }, 201);
            }
            return accountRoutes(method, path);
        });
        const created = (await newAction({
            request: post("/projects/p-site/goals/new?range=7", {
                name: "Signed up",
                kind: "event",
                eventName: "newsletter_signup",
                propertyKey: "",
                propertyValue: "",
                revenueKey: "",
                revenueCurrency: "",
                path: "",
            }),
            params: { projectId: "p-site" },
        })) as Response;
        api.restore();
        expect(sent).toEqual([
            {
                method: "POST",
                path: "/api/projects/p-site/goals",
                body: { name: "Signed up", kind: "event", eventName: "newsletter_signup" },
            },
        ]);
        expect(created.status).toBe(302);
        expect(created.headers.get("location")).toBe("/projects/p-site/goals?range=7");
    });

    it("sends only the fields the chosen kind uses", async () => {
        const sent: unknown[] = [];
        const api = mockApi((method, path, init) => {
            if (method === "POST" && /^\/api\/projects\/p-(site|app)\/goals$/.test(path)) {
                sent.push(JSON.parse(String(init?.body)));
                return json({ id: "g9" }, 201);
            }
            return path === "/api/projects/summary"
                ? json({ projects: [SITE, EXTENSION, APP] })
                : accountRoutes(method, path);
        });
        const send = (project: string, fields: Record<string, string>) =>
            newAction({
                request: post(`/projects/${project}/goals/new`, fields),
                params: { projectId: project },
            });
        await send("p-site", {
            name: "Joined",
            kind: "page",
            path: "/thanks",
            eventName: "left over",
            revenueCurrency: "",
        });
        await send("p-app", {
            name: "Opened Settings",
            kind: "screen",
            screen: "Settings*",
            eventName: "",
            path: "",
        });
        await send("p-site", {
            name: "Purchase",
            kind: "event",
            eventName: "checkout_completed",
            revenueKey: "amount",
            revenueCurrency: "USD",
        });
        await send("p-site", {
            name: "Amazon",
            kind: "event",
            eventName: "affiliate_click",
            propertyKey: "store",
            propertyValue: "amazon",
            revenueKey: "",
            revenueCurrency: "",
        });
        api.restore();
        expect(sent).toEqual([
            { name: "Joined", kind: "page", path: "/thanks" },
            { name: "Opened Settings", kind: "screen", screen: "Settings*" },
            {
                name: "Purchase",
                kind: "event",
                eventName: "checkout_completed",
                revenueKey: "amount",
                revenueCurrency: "USD",
            },
            {
                name: "Amazon",
                kind: "event",
                eventName: "affiliate_click",
                propertyKey: "store",
                propertyValue: "amazon",
            },
        ]);
    });

    it("gives the API's reason when it refuses, and the page's own words when it gives none", async () => {
        const refuse = (body: unknown) =>
            mockApi((method, path) =>
                path === "/api/projects/p-site/goals" && method === "POST"
                    ? json(body, 400)
                    : accountRoutes(method, path),
            );
        const request = () =>
            post("/projects/p-site/goals/new", { name: "x", kind: "event", eventName: "x" });
        let api = refuse({ error: "A goal named “x” already exists." });
        expect(await newAction({ request: request(), params: { projectId: "p-site" } })).toEqual({
            error: "A goal named “x” already exists.",
        });
        api.restore();
        api = refuse({});
        expect(await newAction({ request: request(), params: { projectId: "p-site" } })).toEqual({
            error: "That could not be saved.",
        });
        api.restore();
    });
});

describe("EditGoalView", () => {
    it("is headed by the goal's name, and says what it counts now", () => {
        editGoal(AMAZON);
        expect(
            screen.getByRole("heading", { level: 1, name: "Change Amazon click" }),
        ).toBeInTheDocument();
        expect(screen.getByText("Event affiliate_click where store is amazon")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Back to goals" })).toHaveAttribute("href", BACK);
    });

    it("is filled in with the goal, and warns that changing what it counts restarts its history", () => {
        editGoal(AMAZON);
        const form = within(screen.getByRole("form", { name: "Change Amazon click" }));
        expect(form.getByLabelText(/^Name/)).toHaveValue("Amazon click");
        expect(form.getByLabelText(/^Event name/)).toHaveValue("affiliate_click");
        expect(form.getByLabelText(/^Property/)).toHaveValue("store");
        expect(form.getByLabelText(/^Value/)).toHaveValue("amazon");
        expect(
            form.getByText(
                /Changing what this goal counts restarts its history from the last 90 days/,
            ),
        ).toBeInTheDocument();
        expect(form.getByRole("button", { name: "Save goal" })).toHaveAttribute("type", "submit");
        expect(form.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", BACK);
    });

    it("opens on the goal's own kind", () => {
        editGoal(RECIPES);
        expect(
            document.querySelector<HTMLInputElement>('input[name="kind"][value="page"]'),
        ).toBeChecked();
        expect(document.querySelector<HTMLInputElement>('input[name="path"]')).toHaveValue(
            "/recipes/*",
        );
    });

    it("is filled in with the goal's revenue property and currency", () => {
        editGoal(PURCHASE);
        expect(document.querySelector<HTMLInputElement>('input[name="revenueKey"]')).toHaveValue(
            "amount",
        );
        expect(
            document.querySelector<HTMLSelectElement>('select[name="revenueCurrency"]'),
        ).toHaveValue("USD");
        expect(screen.getByRole("button", { name: /Currency/ })).toHaveTextContent("USD");
    });

    it("tells a role that may not change it so", () => {
        editGoal(AMAZON, { role: "read" });
        expect(screen.queryByRole("form")).toBeNull();
        expect(
            screen.getByText(/Ask an admin for the Write role to change goals and funnels\./),
        ).toBeInTheDocument();
    });

    it("has no accessibility violations", async () => {
        const { container } = editGoal(PURCHASE);
        await expectNoAxeViolations(container);
    });
});

describe("Edit goal's loader and action", () => {
    const withGoals = (
        handle?: (method: string, path: string, init?: RequestInit) => Response | undefined,
    ) =>
        mockApi(
            (method, path, init) =>
                handle?.(method, path, init) ??
                (path === "/api/projects/p-site/goals" && method === "GET"
                    ? json({ goals: [AMAZON, RECIPES] })
                    : accountRoutes(method, path)),
        );

    it("finds the goal by the address, with the page's words and the way back", async () => {
        const api = withGoals();
        const data = await editLoader({
            request: new Request("http://localhost/projects/p-site/goals/g3/edit?range=7"),
            params: { projectId: "p-site", goalId: "g3" },
        });
        api.restore();
        expect(data.goal).toEqual(RECIPES);
        expect(data.back).toBe("/projects/p-site/goals?range=7");
        expect(Object.keys(data.messages)).toContain("analyses");
    });

    it("answers 404 for a goal the project does not have", async () => {
        const api = withGoals();
        const thrown = await editLoader({
            request: new Request("http://localhost/projects/p-site/goals/nope/edit"),
            params: { projectId: "p-site", goalId: "nope" },
        }).catch((error: unknown) => error);
        api.restore();
        expect(thrown).toBeInstanceOf(Response);
        expect((thrown as Response).status).toBe(404);
    });

    it("changes the goal through the API, then goes back to Goals", async () => {
        const sent: { method: string; path: string; body: unknown }[] = [];
        const api = withGoals((method, path, init) => {
            if (method === "PATCH") {
                sent.push({ method, path, body: JSON.parse(String(init?.body)) });
                return json(AMAZON);
            }
            return undefined;
        });
        const saved = (await editAction({
            request: post("/projects/p-site/goals/g2/edit?range=7", {
                name: "Joined",
                kind: "page",
                eventName: "",
                propertyKey: "",
                propertyValue: "",
                path: "/thanks",
                revenueCurrency: "",
            }),
            params: { projectId: "p-site", goalId: "g2" },
        })) as Response;
        api.restore();
        expect(sent).toEqual([
            {
                method: "PATCH",
                path: "/api/projects/p-site/goals/g2",
                body: { name: "Joined", kind: "page", path: "/thanks" },
            },
        ]);
        expect(saved.status).toBe(302);
        expect(saved.headers.get("location")).toBe("/projects/p-site/goals?range=7");
    });

    it("gives the API's reason when it refuses", async () => {
        const api = withGoals((method) =>
            method === "PATCH" ? json({ error: "A goal needs an event name." }, 400) : undefined,
        );
        const result = await editAction({
            request: post("/projects/p-site/goals/g2/edit", {
                name: "x",
                kind: "event",
                eventName: "",
            }),
            params: { projectId: "p-site", goalId: "g2" },
        });
        api.restore();
        expect(result).toEqual({ error: "A goal needs an event name." });
    });
});
