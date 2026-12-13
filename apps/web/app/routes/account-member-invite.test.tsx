import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, accountRoutes, asRole, json, mockApi } from "../lib/test-fixtures.ts";
import {
    action,
    headers,
    InviteView,
    loader,
    type InviteResult,
} from "./account-member-invite.tsx";

// Account → Members → Invite someone: the form that
// invites one person, on a page of its own, and then the link shown once.

const INVITATION = {
    id: "i1",
    email: "bob@acme.test",
    role: "write",
    invitedByEmail: "founder@acme.test",
    expiresAt: "2026-09-28T00:00:00.000Z",
    external: false,
};
const LINK = { email: "bob@acme.test", url: "https://x.test/invitations/abc", emailed: false };

const view = (result: InviteResult = null, context = ACCOUNT) =>
    renderRoute(<InviteView context={context} result={result} />);

function post(fields: Record<string, string | string[]>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields))
        for (const each of [value].flat()) form.append(key, each);
    return new Request("http://localhost/account/members/invite", { method: "POST", body: form });
}

describe("InviteView", () => {
    it("is the form alone, under the way back and the page's heading", () => {
        view();
        expect(screen.getByRole("link", { name: "Back to members" })).toHaveAttribute(
            "href",
            "/account/members",
        );
        expect(
            screen.getByRole("heading", { level: 1, name: "Invite someone" }),
        ).toBeInTheDocument();
        const form = within(screen.getByRole("form", { name: "Invite someone" }));
        expect(form.getByLabelText(/^Email/)).toBeRequired();
        expect(form.getByLabelText(/^Email/)).toHaveAttribute("type", "email");
        const roles = within(form.getByRole("radiogroup", { name: "Role" }));
        expect(roles.getAllByRole("radio").map((radio) => radio.getAttribute("value"))).toEqual([
            "read",
            "write",
            "admin",
        ]);
        // Read by default: the least a new member can do is the safest thing to hand out by accident.
        expect(roles.getByRole("radio", { name: "Read" })).toBeChecked();
        expect(form.getByRole("button", { name: "Create invitation" })).toHaveAttribute(
            "type",
            "submit",
        );
        expect(form.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/account/members",
        );
    });

    it("tells a non-admin this is an admin's to do, in place of a form", () => {
        view(null, asRole(ACCOUNT, "write"));
        expect(
            screen.getByText("Only admins invite people and change members. Ask an admin of Acme."),
        ).toBeInTheDocument();
        expect(screen.queryByRole("form")).toBeNull();
        expect(screen.getByRole("link", { name: "Back to members" })).toBeInTheDocument();
    });

    it("offers an unconfirmed admin no form, leaving the notice above every page to say why, once", () => {
        view(null, { ...ACCOUNT, me: { ...ACCOUNT.me, emailConfirmed: false } });
        expect(screen.getAllByText(/Confirm your email address to invite people/)).toHaveLength(1);
        expect(screen.getAllByRole("button", { name: "Send a new link" })).toHaveLength(1);
        expect(screen.queryByRole("form")).toBeNull();
        expect(screen.getByRole("link", { name: "Back to members" })).toBeInTheDocument();
    });

    it("shows the API's refusal above the form, keeping the form", () => {
        view({ error: "bob@acme.test is already a member of Acme." });
        expect(screen.getByRole("alert")).toHaveTextContent(
            "bob@acme.test is already a member of Acme.",
        );
        expect(screen.getByRole("form", { name: "Invite someone" })).toBeInTheDocument();
    });

    it("asks before inviting an address outside the domain, and keeps what was typed", () => {
        view({
            confirmExternal: {
                email: "eve@gmail.com",
                role: "write",
                projects: ["p-ext"],
                domains: ["acme.test"],
            },
        });
        const question = within(screen.getByRole("alert"));
        expect(question.getByText("Outside your domain")).toBeInTheDocument();
        expect(question.getByText(/eve@gmail\.com is outside acme\.test/)).toBeInTheDocument();
        const anyway = question.getByRole("button", { name: "Invite anyway" }).closest("form")!;
        expect(within(anyway).getByDisplayValue("eve@gmail.com")).toHaveAttribute("name", "email");
        expect(within(anyway).getByDisplayValue("write")).toHaveAttribute("name", "role");
        expect(within(anyway).getByDisplayValue("yes")).toHaveAttribute("name", "confirmExternal");
        expect(within(anyway).getByDisplayValue("p-ext")).toHaveAttribute("name", "projects");
        // The form below still holds the address and the role, to change either instead.
        const form = within(screen.getByRole("form", { name: "Invite someone" }));
        expect(form.getByLabelText(/^Email/)).toHaveValue("eve@gmail.com");
        expect(form.getByRole("radio", { name: "Write" })).toBeChecked();
    });

    it("shows the link once, in place of the form, with the address it is for and how long it lasts", () => {
        view({ link: LINK });
        expect(
            screen.getByRole("heading", { level: 1, name: "Invitation link" }),
        ).toBeInTheDocument();
        const made = within(screen.getByRole("status", { name: "Invitation link" }));
        // Not titled a second time under the heading that already says it.
        expect(screen.getAllByText("Invitation link")).toHaveLength(1);
        expect(made.getByText("https://x.test/invitations/abc")).toBeInTheDocument();
        expect(made.getByText(/Send this link to/)).toBeInTheDocument();
        expect(made.getByText(/7 days/)).toBeInTheDocument();
        expect(made.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Invite someone else" })).toHaveAttribute(
            "href",
            "/account/members/invite",
        );
        expect(screen.getAllByRole("link", { name: "Back to members" })).toHaveLength(2);
        expect(screen.queryByRole("form")).toBeNull();
    });

    it("says when the link was emailed, and still offers it to copy", () => {
        view({ link: { ...LINK, emailed: true } });
        expect(screen.getByText(/We emailed this link to/)).toBeInTheDocument();
        expect(screen.queryByText(/Send this link to/)).toBeNull();
        expect(screen.getByRole("button", { name: "Copy link" })).toBeInTheDocument();
    });

    it("has no accessibility violations, as a form, a question or a link", async () => {
        const form = view({ error: "x" });
        await expectNoAxeViolations(form.container);
        form.unmount();
        const question = view({
            confirmExternal: {
                email: "eve@gmail.com",
                role: "write",
                projects: ["p-ext"],
                domains: ["acme.test"],
            },
        });
        await expectNoAxeViolations(question.container);
        question.unmount();
        const link = view({ link: LINK });
        await expectNoAxeViolations(link.container);
    });
});

describe("the invite page's loader and action", () => {
    it("keeps a page that shows a link once out of every cache", () => {
        expect(headers()).toEqual({ "Cache-Control": "no-store" });
    });

    it("needs only who is asking", async () => {
        const api = mockApi((method, path) => accountRoutes(method, path));
        const data = await loader({
            request: new Request("http://localhost/account/members/invite"),
        });
        api.restore();
        expect(data.context.me.account.id).toBe("a1");
        expect(
            api.calls.some((call) => call.includes("/members") || call.includes("/invitations")),
        ).toBe(false);
    });

    it("creates an invitation and answers with its link, the one time it exists", async () => {
        let body: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/accounts/a1/invitations") {
                body = JSON.parse(String(init?.body));
                return json(
                    {
                        invitation: INVITATION,
                        link: "https://x.test/invitations/abc",
                        emailed: true,
                    },
                    201,
                );
            }
            return accountRoutes(method, path);
        });
        const result = await action({
            request: post({ email: "bob@acme.test", role: "write", projects: ["p-site"] }),
        });
        api.restore();
        expect(body).toEqual({ email: "bob@acme.test", role: "write", projects: ["p-site"] });
        expect(result).toEqual({
            link: { email: "bob@acme.test", url: "https://x.test/invitations/abc", emailed: true },
        });
    });

    it("turns the API's external refusal into a question", async () => {
        const api = mockApi((method, path) => {
            if (method === "POST" && path === "/api/accounts/a1/invitations") {
                return json({ error: "outside", external: true, domains: ["acme.test"] }, 409);
            }
            return accountRoutes(method, path);
        });
        const result = await action({
            request: post({ email: "Eve@Gmail.com", role: "write", projects: ["p-site"] }),
        });
        api.restore();
        expect(result).toEqual({
            confirmExternal: {
                email: "eve@gmail.com",
                role: "write",
                projects: ["p-site"],
                domains: ["acme.test"],
            },
        });
    });

    it("sends the confirmation along when the admin invites anyway", async () => {
        let body: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/accounts/a1/invitations") {
                body = JSON.parse(String(init?.body));
                return json(
                    { invitation: INVITATION, link: "https://x.test/invitations/abc" },
                    201,
                );
            }
            return accountRoutes(method, path);
        });
        const result = await action({
            request: post({
                email: "eve@gmail.com",
                role: "write",
                projects: ["p-site", "p-ext"],
                confirmExternal: "yes",
            }),
        });
        api.restore();
        expect(body).toEqual({
            email: "eve@gmail.com",
            role: "write",
            projects: ["p-site", "p-ext"],
            confirmExternal: true,
        });
        // No word from the API that it was emailed: the page says to send it.
        expect(result).toEqual({
            link: { email: "bob@acme.test", url: "https://x.test/invitations/abc", emailed: false },
        });
    });

    it("shows the API's reason for a refusal, and the page's own words when it gives none", async () => {
        const refuse = (body: unknown, status: number) =>
            mockApi((method, path) =>
                method === "POST" && path === "/api/accounts/a1/invitations"
                    ? json(body, status)
                    : accountRoutes(method, path),
            );
        let api = refuse({ error: "bob@acme.test is already a member of Acme." }, 409);
        expect(
            await action({
                request: post({ email: "bob@acme.test", role: "read", projects: "p-site" }),
            }),
        ).toEqual({
            error: "bob@acme.test is already a member of Acme.",
        });
        api.restore();
        api = refuse({}, 500);
        expect(
            await action({ request: post({ email: "x", role: "read", projects: "p-site" }) }),
        ).toEqual({
            error: "That invitation could not be created.",
        });
        api.restore();
    });
});

describe("the projects an invitation is for", () => {
    it("lists the account's projects, none ticked, with All projects to tick every one", async () => {
        const user = userEvent.setup();
        view();
        const group = within(screen.getByRole("group", { name: "Projects" }));
        expect(group.getByRole("checkbox", { name: "My Site" })).not.toBeChecked();
        expect(group.getByRole("checkbox", { name: "My Extension" })).not.toBeChecked();
        await user.click(screen.getByRole("button", { name: "All projects" }));
        expect(group.getByRole("checkbox", { name: "My Site" })).toBeChecked();
        expect(group.getByRole("checkbox", { name: "My Extension" })).toBeChecked();
    });

    it("says an Admin sees every project, in place of the list when Admin is chosen", () => {
        view();
        // Which of the two shows follows the chosen role, in the stylesheet.
        expect(screen.getByText("Admins see every project.")).toHaveClass("member-projects-all");
        expect(
            screen.getByRole("group", { name: "Projects" }).closest(".member-projects"),
        ).not.toBeNull();
    });

    it("asks for a project first when the account has none", () => {
        view(null, { ...ACCOUNT, projects: [] });
        expect(screen.queryByRole("group", { name: "Projects" })).toBeNull();
        expect(screen.getByText("Create a project first, or invite an Admin.")).toHaveClass(
            "member-projects",
        );
    });

    it("sends every ticked project with the invitation", async () => {
        let body: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/accounts/a1/invitations") {
                body = JSON.parse(String(init?.body));
                return json(
                    { invitation: INVITATION, link: "https://x.test/invitations/abc" },
                    201,
                );
            }
            return accountRoutes(method, path);
        });
        await action({
            request: post({ email: "bob@acme.test", role: "read", projects: ["p-site", "p-ext"] }),
        });
        api.restore();
        expect(body).toEqual({
            email: "bob@acme.test",
            role: "read",
            projects: ["p-site", "p-ext"],
        });
    });

    it("sends no projects for an Admin, who sees them all", async () => {
        let body: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/accounts/a1/invitations") {
                body = JSON.parse(String(init?.body));
                return json(
                    { invitation: INVITATION, link: "https://x.test/invitations/abc" },
                    201,
                );
            }
            return accountRoutes(method, path);
        });
        await action({
            request: post({ email: "bob@acme.test", role: "admin", projects: ["p-site"] }),
        });
        api.restore();
        expect(body).toEqual({ email: "bob@acme.test", role: "admin" });
    });

    it("sends nothing when a Read or Write invitation has no project ticked, and says why", async () => {
        const api = mockApi((method, path) => accountRoutes(method, path));
        const result = await action({ request: post({ email: "bob@acme.test", role: "write" }) });
        api.restore();
        expect(api.calls.some((call) => call.startsWith("POST"))).toBe(false);
        expect(result).toEqual({
            projectsError: "Choose at least one project in this account.",
            email: "bob@acme.test",
            role: "write",
        });
    });

    it("shows that refusal on the projects, keeping the address and role", () => {
        view({
            projectsError: "Choose at least one project in this account.",
            email: "bob@acme.test",
            role: "write",
        });
        expect(screen.getByRole("group", { name: "Projects" })).toHaveTextContent(
            "Choose at least one project in this account.",
        );
        expect(screen.getByLabelText(/^Email/)).toHaveValue("bob@acme.test");
        expect(screen.getByRole("radio", { name: "Write" })).toBeChecked();
    });
});
