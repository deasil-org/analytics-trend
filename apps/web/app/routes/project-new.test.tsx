import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { loadMessages } from "../i18n/messages.server.ts";
import { MessagesProvider } from "../i18n/react.tsx";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, asRole, json, mockApi } from "../lib/test-fixtures.ts";
import { action, NewProjectView } from "./project-new.tsx";

describe("NewProjectView", () => {
    it("gives a writer the form", () => {
        renderRoute(<NewProjectView context={asRole(ACCOUNT, "write")} error={null} />);
        expect(screen.getByRole("button", { name: "Create project" })).toBeTruthy();
    });

    it("tells a reader why there is no form, instead of one that will be refused", () => {
        renderRoute(<NewProjectView context={asRole(ACCOUNT, "read")} error={null} />);
        expect(screen.queryByRole("button", { name: "Create project" })).toBeNull();
        expect(screen.getByText(/your role in Acme is Read/i)).toBeTruthy();
    });

    // Creating a project never waits on the confirmation email: only inviting
    // people does, so a slow or lost email cannot stall someone's first step.
    it("lets a writer create a project before confirming their email", () => {
        const writer = asRole(ACCOUNT, "write");
        renderRoute(
            <NewProjectView
                context={{ ...writer, me: { ...writer.me, emailConfirmed: false } }}
                error={null}
            />,
        );
        expect(screen.getByRole("textbox", { name: "Project name" })).toBeEnabled();
        expect(screen.getByRole("button", { name: "Create project" })).toBeEnabled();
        expect(screen.queryByText(/to create projects/i)).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <NewProjectView context={asRole(ACCOUNT, "read")} error={null} />,
        );
        await expectNoAxeViolations(container);
    });
});

describe("the new project action", () => {
    function post(fields: Record<string, string>) {
        const form = new FormData();
        for (const [key, value] of Object.entries(fields)) form.set(key, value);
        return new Request("http://localhost/projects/new", { method: "POST", body: form });
    }

    it("flags the new project, with its kind, for the setup page", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/projects" ? json({ id: "p9" }, 201) : undefined,
        );
        const response = (await action({
            request: post({ name: "Site", kind: "extension" }),
        })) as Response;
        api.restore();
        expect(response.headers.get("location")).toBe("/projects/p9/setup");
        expect(response.headers.getSetCookie()).toEqual([
            "at_just=project_created:extension; Max-Age=60; Path=/; SameSite=Lax",
        ]);
    });

    it("sets no flag for a kind it does not know", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/projects" ? json({ id: "p9" }, 201) : undefined,
        );
        const response = (await action({
            request: post({ name: "Site", kind: "game" }),
        })) as Response;
        api.restore();
        expect(response.headers.getSetCookie()).toEqual([]);
    });
});

describe("the new project form, for an app", () => {
    it("offers an app beside a website and an extension", () => {
        renderRoute(<NewProjectView context={asRole(ACCOUNT, "write")} error={null} />);
        expect(screen.getByRole("radio", { name: /An app/ })).toHaveAttribute("value", "app");
        expect(screen.getAllByRole("radio")).toHaveLength(3);
    });

    it("flags a new app for the setup page", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/projects" ? json({ id: "p9" }, 201) : undefined,
        );
        const form = new FormData();
        form.set("name", "Notes");
        form.set("kind", "app");
        const response = (await action({
            request: new Request("http://localhost/projects/new", { method: "POST", body: form }),
        })) as Response;
        api.restore();
        expect(response.headers.getSetCookie()).toEqual([
            "at_just=project_created:app; Max-Age=60; Path=/; SameSite=Lax",
        ]);
    });
});

describe("the new project page, laid out like every other page", () => {
    // As every page that adds one thing: the way back above the title, never a
    // hand-written trail the browser draws as a numbered list.
    it("leads back to the projects from the shared header, with a way to cancel", () => {
        const { container } = renderRoute(
            <NewProjectView context={asRole(ACCOUNT, "write")} error={null} />,
        );
        expect(container.querySelector("ol")).toBeNull();
        const header = container.querySelector(".dc-page-header") as HTMLElement;
        expect(within(header).getByRole("link", { name: "Back to your projects" })).toHaveAttribute(
            "href",
            "/projects",
        );
        expect(within(header).getByRole("heading", { level: 1 }).textContent).toBe("New project");
        expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/projects");
    });

    // Each kind says what it covers, so nobody has to guess which one fits
    // before the setup page explains it.
    it("says under each kind what it covers", () => {
        renderRoute(<NewProjectView context={asRole(ACCOUNT, "write")} error={null} />);
        expect(screen.getByRole("radio", { name: "A website" })).toHaveAccessibleDescription(
            /script tag/,
        );
        expect(
            screen.getByRole("radio", { name: "A browser extension" }),
        ).toHaveAccessibleDescription(/installs and uninstalls/);
        expect(screen.getByRole("radio", { name: "An app" })).toHaveAccessibleDescription(
            /over HTTP/,
        );
    });

    it("says what the name is for, and what comes after the button", () => {
        renderRoute(<NewProjectView context={asRole(ACCOUNT, "write")} error={null} />);
        expect(screen.getByRole("textbox", { name: "Project name" })).toHaveAccessibleDescription(
            /change it later/,
        );
        expect(screen.getByText(/^Next: the project's write key/)).toBeTruthy();
    });

    it("shows a refusal as the form's message", () => {
        renderRoute(
            <NewProjectView
                context={asRole(ACCOUNT, "write")}
                error="That project could not be created."
            />,
        );
        expect(
            screen.getByText("That project could not be created.").closest(".dc-form-message"),
        ).toBeTruthy();
    });

    it("has no accessibility violations for a writer", async () => {
        const { container } = renderRoute(
            <NewProjectView context={asRole(ACCOUNT, "write")} error={null} />,
        );
        await expectNoAxeViolations(container);
    });
});

// The root sends a page under /projects only the common, dashboard and
// projects words, so a word from any other catalog fails the page in
// production while a test with every catalog passes.
describe("the new project page, with only the words its path is sent", () => {
    it("renders from the common, dashboard and projects catalogs alone", () => {
        const router = createMemoryRouter(
            [
                {
                    path: "*",
                    element: (
                        <MessagesProvider
                            locale="en"
                            messages={loadMessages("en", ["common", "dashboard", "projects"])}
                        >
                            <NewProjectView context={asRole(ACCOUNT, "write")} error={null} />
                        </MessagesProvider>
                    ),
                },
            ],
            { initialEntries: ["/projects/new"] },
        );
        render(<RouterProvider router={router} />);
        expect(screen.getByRole("link", { name: "Back to your projects" })).toHaveAttribute(
            "href",
            "/projects",
        );
    });
});
