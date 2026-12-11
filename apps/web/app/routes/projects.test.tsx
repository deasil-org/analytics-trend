import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, accountRoutes, asRole, json, mockApi } from "../lib/test-fixtures.ts";
import { ProjectsView, loader } from "./projects.tsx";

function card(name: RegExp) {
    return within(within(screen.getByRole("main")).getByRole("link", { name }).closest("li")!);
}

describe("ProjectsView", () => {
    it("tells a brand-new customer what to do next", () => {
        renderRoute(<ProjectsView context={{ ...ACCOUNT, projects: [] }} />);

        expect(screen.getByRole("heading", { name: /create your first project/i })).toBeTruthy();
        expect(screen.getByRole("link", { name: /create a project/i })).toHaveAttribute(
            "href",
            "/projects/new",
        );
    });

    it("tells a reader with no projects that none have been shared with them yet", () => {
        renderRoute(<ProjectsView context={{ ...asRole(ACCOUNT, "read"), projects: [] }} />);

        expect(screen.queryByRole("link", { name: /new project|create a project/i })).toBeNull();
        expect(
            screen.getByText(
                "No projects have been shared with you in this account yet. An Admin can add some.",
            ),
        ).toBeTruthy();
    });

    it("still offers a writer with no projects shared the way to create one", () => {
        renderRoute(<ProjectsView context={{ ...asRole(ACCOUNT, "write"), projects: [] }} />);

        expect(screen.getByRole("link", { name: /create a project/i })).toHaveAttribute(
            "href",
            "/projects/new",
        );
        expect(
            screen.getByText(
                "No projects have been shared with you in this account yet. An Admin can add some.",
            ),
        ).toBeTruthy();
    });

    it("offers one way to create the first project", () => {
        renderRoute(<ProjectsView context={{ ...ACCOUNT, projects: [] }} />);
        expect(screen.getAllByRole("link", { name: /create a project|new project/i })).toHaveLength(
            1,
        );
    });

    it("offers New project in the header once there are projects", () => {
        renderRoute(<ProjectsView context={ACCOUNT} />);
        expect(screen.getByRole("link", { name: "New project" })).toHaveAttribute(
            "href",
            "/projects/new",
        );
    });

    it("opens each project from its card", () => {
        renderRoute(<ProjectsView context={ACCOUNT} />);

        const main = within(screen.getByRole("main"));
        expect(main.getByRole("link", { name: "My Site" })).toHaveAttribute(
            "href",
            "/projects/p-site",
        );
        expect(main.getByRole("link", { name: "My Extension" })).toHaveAttribute(
            "href",
            "/projects/p-ext",
        );
    });

    it("shows each project's last seven days without opening it", () => {
        renderRoute(<ProjectsView context={ACCOUNT} />);

        const site = card(/^my site$/i);
        expect(site.getByText("Visitors").nextElementSibling?.textContent).toBe("87");
        expect(site.getByText("Events").nextElementSibling?.textContent).toBe("1,234");
        // An extension's people are users, a website's are visitors.
        expect(card(/^my extension$/i).getByText("Users")).toBeTruthy();
    });

    it("says in words whether each project is receiving events", () => {
        renderRoute(<ProjectsView context={ACCOUNT} />);

        expect(card(/^my site$/i).getByText(/receiving events · last 3 min ago/i)).toBeTruthy();
        expect(card(/^my extension$/i).getByText(/waiting for first event/i)).toBeTruthy();
    });

    it("points a project with no events yet at its setup", () => {
        renderRoute(<ProjectsView context={ACCOUNT} />);

        expect(
            card(/^my extension$/i).getByRole("link", { name: /finish setup/i }),
        ).toHaveAttribute("href", "/projects/p-ext/setup");
        expect(card(/^my site$/i).queryByRole("link", { name: /finish setup/i })).toBeNull();
    });

    it("has no accessibility violations, empty or populated", async () => {
        const empty = renderRoute(<ProjectsView context={{ ...ACCOUNT, projects: [] }} />);
        await expectNoAxeViolations(empty.container);
        empty.unmount();

        const { container } = renderRoute(<ProjectsView context={ACCOUNT} />);
        await expectNoAxeViolations(container);
    });
});

describe("projects loader", () => {
    it("sends a signed-out visitor to sign in rather than showing an error", async () => {
        const api = mockApi(
            () => new Response(JSON.stringify({ error: "Not signed in" }), { status: 401 }),
        );

        // Visiting a page while logged out is entirely ordinary. Letting the 401
        // surface as a thrown error shows a server error for it.
        const thrown = await loader({ request: new Request("http://localhost/projects") }).catch(
            (error: unknown) => error,
        );
        api.restore();

        expect((thrown as Response).status).toBe(302);
        expect((thrown as Response).headers.get("location")).toBe("/login");
    });

    it("does not mask a real server failure as a sign-in prompt", async () => {
        const api = mockApi(() => new Response("boom", { status: 500 }));

        // A 500 redirected to /login would send someone round a loop, signing in
        // successfully and bouncing straight back.
        const thrown = await loader({ request: new Request("http://localhost/projects") }).catch(
            (error: unknown) => error,
        );
        api.restore();

        expect(thrown).toBeInstanceOf(Error);
    });

    it("loads the account and every project's summary", async () => {
        const api = mockApi(accountRoutes);

        const { context } = await loader({ request: new Request("http://localhost/projects") });
        api.restore();

        expect(context.me.account.name).toBe("Acme");
        expect(context.projects.map((project) => project.name)).toEqual([
            "My Site",
            "My Extension",
        ]);
    });
});

describe("the weekly report offer", () => {
    it("is shown when the loader says to, and not otherwise", () => {
        const { unmount } = renderRoute(<ProjectsView context={ACCOUNT} reportOffer />);
        return screen.findByRole("region", { name: "Weekly report" }).then(() => {
            unmount();
            renderRoute(<ProjectsView context={ACCOUNT} reportOffer={false} />);
            expect(screen.queryByRole("region", { name: "Weekly report" })).toBeNull();
        });
    });

    it("is offered only to a confirmed member whose report is off", async () => {
        const route = (choices: unknown) =>
            mockApi((method, path) =>
                path === "/api/accounts/a1/notifications"
                    ? json(choices)
                    : accountRoutes(method, path),
            );
        let api = route({ weeklyReport: false, noEventsAlert: true });
        expect(
            (await loader({ request: new Request("http://localhost/projects") })).reportOffer,
        ).toBe(true);
        api.restore();
        api = route({ weeklyReport: true, noEventsAlert: true });
        expect(
            (await loader({ request: new Request("http://localhost/projects") })).reportOffer,
        ).toBe(false);
        api.restore();
    });
});
