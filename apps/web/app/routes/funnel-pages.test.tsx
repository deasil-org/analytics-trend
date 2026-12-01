import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import type { Funnel } from "../lib/funnels.ts";
import type { Goal } from "../lib/goals.ts";
import { renderRoute } from "../lib/render.tsx";
import { accountRoutes, asRole, json, mockApi, projectContext } from "../lib/test-fixtures.ts";
import { action as editAction, EditFunnelView, loader as editLoader } from "./funnel-edit.tsx";
import { action as newAction, loader as newLoader, NewFunnelView } from "./funnel-new.tsx";

// A funnel's own pages: one to add it and one to
// change it, each with the way back to Funnels at its top.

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
const BACK = "/projects/p-site/funnels";

function post(path: string, fields: [string, string][]) {
    const form = new FormData();
    for (const [key, value] of fields) form.append(key, value);
    return new Request(`http://localhost${path}`, { method: "POST", body: form });
}

const steps = () =>
    [...document.querySelectorAll<HTMLSelectElement>('form select[name="step"]')].map(
        (select) => select.value,
    );

const newFunnel = (
    options: {
        role?: "read" | "write" | "admin";
        goals?: Goal[];
        error?: string | null;
        back?: string;
    } = {},
) =>
    renderRoute(
        <NewFunnelView
            context={asRole(projectContext(), options.role ?? "write")}
            goals={options.goals ?? GOALS}
            back={options.back ?? BACK}
            error={options.error ?? null}
        />,
    );

const editFunnel = (options: { role?: "read" | "write" | "admin"; error?: string | null } = {}) =>
    renderRoute(
        <EditFunnelView
            context={asRole(projectContext(), options.role ?? "write")}
            goals={GOALS}
            funnel={FUNNEL}
            back={BACK}
            error={options.error ?? null}
        />,
    );

describe("NewFunnelView", () => {
    it("is the form alone, under the way back and the page's heading", () => {
        newFunnel({ back: "/projects/p-site/funnels?range=7" });
        expect(screen.getByRole("link", { name: "Back to funnels" })).toHaveAttribute(
            "href",
            "/projects/p-site/funnels?range=7",
        );
        expect(screen.getByRole("heading", { level: 1, name: "New funnel" })).toBeInTheDocument();
        const form = within(screen.getByRole("form", { name: "New funnel" }));
        expect(form.getByLabelText(/^Name/)).toBeRequired();
        expect(form.getByRole("button", { name: "Add funnel" })).toHaveAttribute("type", "submit");
        expect(form.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/projects/p-site/funnels?range=7",
        );
        expect(screen.queryByRole("table")).toBeNull();
    });

    it("offers eight ordered steps, each any of the project's goals or none, and starts with none chosen", () => {
        newFunnel();
        // A dropdown is named by what is chosen and then its label: "None Step 1".
        for (const number of [1, 2, 3, 4, 5, 6, 7, 8])
            expect(
                screen.getByRole("button", { name: new RegExp(`Step ${number}$`) }),
            ).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Step 9$/ })).toBeNull();
        expect(steps()).toEqual(Array.from({ length: 8 }, () => ""));
        const first = document.querySelector<HTMLSelectElement>('select[name="step"]')!;
        // None first, the empty entry, which sends nothing.
        expect(
            [...first.options]
                .filter((option) => option.textContent?.trim())
                .map((option) => option.value),
        ).toEqual(["", "g1", "g2", "g3"]);
        expect(first.options[1]).toHaveTextContent("None");
    });

    it("starts the window at one day", () => {
        newFunnel();
        expect(document.querySelector<HTMLSelectElement>('select[name="window"]')).toHaveValue(
            "1d",
        );
        expect(screen.getByText(/How long after the first step/i)).toBeInTheDocument();
    });

    it("shows the API's refusal above the form, keeping the form", () => {
        newFunnel({ error: "A funnel has 2 to 8 steps." });
        expect(screen.getByRole("alert")).toHaveTextContent("A funnel has 2 to 8 steps.");
        expect(screen.getByRole("form", { name: "New funnel" })).toBeInTheDocument();
    });

    it("tells a role that may not add one so, in place of a form the API would refuse", () => {
        newFunnel({ role: "read" });
        expect(screen.queryByRole("form")).toBeNull();
        expect(
            screen.getByText(/Ask an admin for the Write role to change goals and funnels\./),
        ).toBeInTheDocument();
    });

    it("says a funnel needs goals first, and where to add one, when the project has none", () => {
        newFunnel({ goals: [] });
        expect(screen.queryByRole("form")).toBeNull();
        expect(screen.getByText("Funnels are built from goals")).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Add a goal" })).toHaveAttribute(
            "href",
            "/projects/p-site/goals/new",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = newFunnel();
        await expectNoAxeViolations(container);
    });
});

describe("New funnel's loader and action", () => {
    const withGoals = (
        handle?: (method: string, path: string, init?: RequestInit) => Response | undefined,
    ) =>
        mockApi(
            (method, path, init) =>
                handle?.(method, path, init) ??
                (path === "/api/projects/p-site/goals" && method === "GET"
                    ? json({ goals: GOALS })
                    : accountRoutes(method, path)),
        );

    it("loads the goals to choose from, the page's words, and the way back with the list's range", async () => {
        const api = withGoals();
        const data = await newLoader({
            request: new Request("http://localhost/projects/p-site/funnels/new?range=7"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(data.goals).toEqual(GOALS);
        expect(data.back).toBe("/projects/p-site/funnels?range=7");
        expect(Object.keys(data.messages)).toContain("analyses");
    });

    it("sends the steps in order, leaving out the ones left at none, then opens the new funnel at the range it came from", async () => {
        const sent: { method: string; path: string; body: unknown }[] = [];
        const api = withGoals((method, path, init) => {
            if (path === "/api/projects/p-site/funnels" && method === "POST") {
                sent.push({ method, path, body: JSON.parse(String(init?.body)) });
                return json({ id: "f9" }, 201);
            }
            return undefined;
        });
        const created = (await newAction({
            request: post("/projects/p-site/funnels/new?range=7", [
                ["name", "Recipe to save"],
                ["window", "1d"],
                ["step", "g2"],
                ["step", ""],
                ["step", "g1"],
                ["step", ""],
                ["step", ""],
            ]),
            params: { projectId: "p-site" },
        })) as Response;
        api.restore();
        expect(sent).toEqual([
            {
                method: "POST",
                path: "/api/projects/p-site/funnels",
                body: { name: "Recipe to save", window: "1d", goalIds: ["g2", "g1"] },
            },
        ]);
        expect(created.status).toBe(302);
        expect(created.headers.get("location")).toBe("/projects/p-site/funnels?range=7&funnel=f9");
    });

    it("gives the API's reason when it refuses", async () => {
        const api = withGoals((method, path) =>
            path === "/api/projects/p-site/funnels" && method === "POST"
                ? json({ error: "A funnel has 2 to 8 steps." }, 400)
                : undefined,
        );
        const result = await newAction({
            request: post("/projects/p-site/funnels/new", [
                ["name", "x"],
                ["window", "1d"],
                ["step", "g1"],
            ]),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(result).toEqual({ error: "A funnel has 2 to 8 steps." });
    });
});

describe("EditFunnelView", () => {
    it("is headed by the funnel's name and filled in with its steps and window", () => {
        editFunnel();
        expect(
            screen.getByRole("heading", { level: 1, name: "Change Recipe to save" }),
        ).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Back to funnels" })).toHaveAttribute("href", BACK);
        const form = within(screen.getByRole("form", { name: "Change Recipe to save" }));
        expect(form.getByLabelText(/^Name/)).toHaveValue("Recipe to save");
        expect(steps()).toEqual(["g1", "g2", "g3", "", "", "", "", ""]);
        expect(form.getByRole("button", { name: /Step 1$/ })).toHaveTextContent("Opened a recipe");
        expect(document.querySelector<HTMLSelectElement>('select[name="window"]')).toHaveValue(
            "1d",
        );
        expect(form.getByRole("button", { name: "Save funnel" })).toHaveAttribute("type", "submit");
        expect(form.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", BACK);
    });

    it("tells a role that may not change it so", () => {
        editFunnel({ role: "read" });
        expect(screen.queryByRole("form")).toBeNull();
        expect(
            screen.getByText(/Ask an admin for the Write role to change goals and funnels\./),
        ).toBeInTheDocument();
    });

    it("has no accessibility violations", async () => {
        const { container } = editFunnel();
        await expectNoAxeViolations(container);
    });
});

describe("Edit funnel's loader and action", () => {
    const api = (
        handle?: (method: string, path: string, init?: RequestInit) => Response | undefined,
    ) =>
        mockApi(
            (method, path, init) =>
                handle?.(method, path, init) ??
                (method !== "GET"
                    ? accountRoutes(method, path)
                    : path === "/api/projects/p-site/funnels"
                      ? json({ funnels: [FUNNEL] })
                      : path === "/api/projects/p-site/goals"
                        ? json({ goals: GOALS })
                        : accountRoutes(method, path)),
        );

    it("finds the funnel by the address, with the goals, the page's words and the way back to it", async () => {
        const mock = api();
        const data = await editLoader({
            request: new Request("http://localhost/projects/p-site/funnels/f1/edit?range=7"),
            params: { projectId: "p-site", funnelId: "f1" },
        });
        mock.restore();
        expect(data.funnel).toEqual(FUNNEL);
        expect(data.goals).toEqual(GOALS);
        // Back to the funnel that is being changed, not the first in the list.
        expect(data.back).toBe("/projects/p-site/funnels?range=7&funnel=f1");
        expect(Object.keys(data.messages)).toContain("analyses");
    });

    it("answers 404 for a funnel the project does not have", async () => {
        const mock = api();
        const thrown = await editLoader({
            request: new Request("http://localhost/projects/p-site/funnels/nope/edit"),
            params: { projectId: "p-site", funnelId: "nope" },
        }).catch((error: unknown) => error);
        mock.restore();
        expect(thrown).toBeInstanceOf(Response);
        expect((thrown as Response).status).toBe(404);
    });

    it("changes the funnel through the API, then goes back to it", async () => {
        const sent: { method: string; path: string; body: unknown }[] = [];
        const mock = api((method, path, init) => {
            if (method === "PATCH") {
                sent.push({ method, path, body: JSON.parse(String(init?.body)) });
                return json(FUNNEL);
            }
            return undefined;
        });
        const saved = (await editAction({
            request: post("/projects/p-site/funnels/f1/edit?range=7", [
                ["name", "Renamed"],
                ["window", "7d"],
                ["step", "g1"],
                ["step", "g3"],
                ["step", ""],
            ]),
            params: { projectId: "p-site", funnelId: "f1" },
        })) as Response;
        mock.restore();
        expect(sent).toEqual([
            {
                method: "PATCH",
                path: "/api/projects/p-site/funnels/f1",
                body: { name: "Renamed", window: "7d", goalIds: ["g1", "g3"] },
            },
        ]);
        expect(saved.status).toBe(302);
        expect(saved.headers.get("location")).toBe("/projects/p-site/funnels?range=7&funnel=f1");
    });

    it("gives the API's reason when it refuses", async () => {
        const mock = api((method) =>
            method === "PATCH" ? json({ error: "A funnel has 2 to 8 steps." }, 400) : undefined,
        );
        const result = await editAction({
            request: post("/projects/p-site/funnels/f1/edit", [
                ["name", "x"],
                ["window", "1d"],
                ["step", "g1"],
            ]),
            params: { projectId: "p-site", funnelId: "f1" },
        });
        mock.restore();
        expect(result).toEqual({ error: "A funnel has 2 to 8 steps." });
    });
});
