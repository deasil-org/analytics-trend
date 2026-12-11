import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, accountRoutes, asRole, json, mockApi } from "../lib/test-fixtures.ts";
import { action, EditMemberView, loader } from "./account-member-edit.tsx";
import type { Member, MembersData } from "./account-members.tsx";

// Account → Members → Edit member: a member's role
// and whether they may use access tokens, on a page of its own.

const FOUNDER: Member = {
    userId: "u1",
    email: "founder@acme.test",
    role: "admin",
    joinedAt: "2026-09-01T00:00:00.000Z",
    external: false,
    tokensAllowed: false,
    twoFactor: "on",
    projects: "all",
};
const SAM: Member = {
    userId: "u2",
    email: "sam@gmail.com",
    role: "read",
    joinedAt: "2026-09-10T00:00:00.000Z",
    external: true,
    tokensAllowed: false,
    twoFactor: "on",
    projects: [{ id: "p-site", name: "My Site" }],
};
const KIM: Member = {
    userId: "u3",
    email: "kim@acme.test",
    role: "write",
    joinedAt: "2026-09-12T00:00:00.000Z",
    external: false,
    tokensAllowed: true,
    twoFactor: "on",
    projects: [
        { id: "p-site", name: "My Site" },
        { id: "p-ext", name: "My Extension" },
    ],
};
const DATA: MembersData = { domains: ["acme.test"], members: [FOUNDER, SAM, KIM], invitations: [] };

const view = (
    member: Member | null = SAM,
    { soleAdmin = false, error = null as string | null, context = ACCOUNT } = {},
) =>
    renderRoute(
        <EditMemberView context={context} member={member} soleAdmin={soleAdmin} error={error} />,
    );

const withMembers = (extra?: Parameters<typeof mockApi>[0]) =>
    mockApi(
        (method, path, init) =>
            extra?.(method, path, init) ??
            (method === "GET" && path === "/api/accounts/a1/members"
                ? json(DATA)
                : accountRoutes(method, path)),
    );

function post(fields: Record<string, string | string[]>, userId = "u2") {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields))
        for (const each of [value].flat()) form.append(key, each);
    return {
        request: new Request(`http://localhost/account/members/${userId}/edit`, {
            method: "POST",
            body: form,
        }),
        params: { userId },
    };
}

describe("EditMemberView", () => {
    it("is the member's form alone, under the way back and who it is", () => {
        view();
        expect(screen.getByRole("link", { name: "Back to members" })).toHaveAttribute(
            "href",
            "/account/members",
        );
        expect(screen.getByRole("heading", { level: 1, name: "Edit member" })).toBeInTheDocument();
        expect(screen.getByText("sam@gmail.com")).toBeInTheDocument();
        const form = within(screen.getByRole("form", { name: "Edit member" }));
        const roles = within(form.getByRole("radiogroup", { name: "Role" }));
        expect(roles.getAllByRole("radio").map((radio) => radio.getAttribute("value"))).toEqual([
            "read",
            "write",
            "admin",
        ]);
        expect(roles.getByRole("radio", { name: "Read" })).toBeChecked();
        const tokens = form.getByRole("switch", { name: "Allow access tokens" });
        expect(tokens).not.toBeChecked();
        expect(tokens).toHaveAttribute("name", "tokensAllowed");
        expect(tokens).toHaveAccessibleDescription(
            "While this is off, this member has no access tokens, and saving deletes any they have in this account.",
        );
        expect(form.getByRole("button", { name: "Save changes" })).toHaveAttribute(
            "type",
            "submit",
        );
        expect(form.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/account/members",
        );
    });

    it("starts from what the member has now", () => {
        view(KIM);
        expect(screen.getByRole("radio", { name: "Write" })).toBeChecked();
        expect(screen.getByRole("switch", { name: "Allow access tokens" })).toBeChecked();
    });

    it("says an Admin always has access tokens, beside the switch that is for everyone else", () => {
        view(KIM);
        expect(screen.getByText("An Admin can always use access tokens.")).toBeInTheDocument();
    });

    it("tells a non-admin this is an admin's to do, in place of a form", () => {
        view(null, { context: asRole(ACCOUNT, "write") });
        expect(
            screen.getByText("Only admins invite people and change members. Ask an admin of Acme."),
        ).toBeInTheDocument();
        expect(screen.queryByRole("form")).toBeNull();
        expect(screen.getByRole("link", { name: "Back to members" })).toBeInTheDocument();
    });

    it("tells the only admin their role stays, in place of a form the API would refuse", () => {
        view(FOUNDER, { soleAdmin: true });
        expect(
            screen.getByText(
                "You are the only admin of Acme, so your role stays as it is. Make someone else an admin first.",
            ),
        ).toBeInTheDocument();
        expect(screen.queryByRole("form")).toBeNull();
    });

    it("shows the API's refusal above the form, keeping the form", () => {
        view(SAM, { error: "Acme needs at least one admin. Make someone else an admin first." });
        expect(screen.getByRole("alert")).toHaveTextContent("Acme needs at least one admin.");
        expect(screen.getByRole("form", { name: "Edit member" })).toBeInTheDocument();
    });

    it("has no accessibility violations", async () => {
        const { container } = view(SAM, { error: "x" });
        await expectNoAxeViolations(container);
    });
});

describe("the edit member page's loader and action", () => {
    const get = (userId: string) => ({
        request: new Request(`http://localhost/account/members/${userId}/edit`),
        params: { userId },
    });

    it("loads the member from the account's members", async () => {
        const api = withMembers();
        const data = await loader(get("u2"));
        api.restore();
        expect(data.member).toEqual(SAM);
        expect(data.soleAdmin).toBe(false);
    });

    it("marks the account's only admin, whose role cannot change", async () => {
        const api = withMembers();
        const data = await loader(get("u1"));
        api.restore();
        expect(data.member?.email).toBe("founder@acme.test");
        expect(data.soleAdmin).toBe(true);
    });

    it("answers 404 for someone the account does not have", async () => {
        const api = withMembers();
        const thrown = await loader(get("nope")).catch((error: unknown) => error);
        api.restore();
        expect(thrown).toBeInstanceOf(Response);
        expect((thrown as Response).status).toBe(404);
    });

    it("asks the API for nothing when the viewer is not an admin", async () => {
        const asWriter = (method: string, path: string) =>
            method === "GET" && path === "/api/me"
                ? json({
                      ...ACCOUNT.me,
                      account: { ...ACCOUNT.me.account, role: "write" },
                      accounts: [{ ...ACCOUNT.me.account, role: "write" }],
                      usage: { plan: "trial", state: "ok" },
                      billing: { stage: "off", until: null, pastDue: false },
                      productNews: false,
                  })
                : undefined;
        const api = withMembers(asWriter);
        const data = await loader(get("u2"));
        api.restore();
        expect(data.member).toBeNull();
        expect(api.calls.some((call) => call.includes("/members"))).toBe(false);
    });

    it("sends the role and the switch in one change, then goes back to Members", async () => {
        const sent: { path: string; body: unknown }[] = [];
        const api = withMembers((method, path, init) => {
            if (method !== "PATCH") return undefined;
            sent.push({ path, body: JSON.parse(String(init?.body)) });
            return json({ userId: "u2", role: "write", tokensAllowed: true });
        });
        const result = (await action(
            post({ role: "write", tokensAllowed: "yes", projects: ["p-site", "p-ext"] }),
        )) as Response;
        api.restore();
        expect(sent).toEqual([
            {
                path: "/api/accounts/a1/members/u2",
                body: { role: "write", tokensAllowed: true, projects: ["p-site", "p-ext"] },
            },
        ]);
        expect(result.status).toBe(302);
        expect(result.headers.get("location")).toBe("/account/members");
    });

    it("sends a switch left off as off, which is what deletes the member's tokens", async () => {
        let body: unknown = null;
        const api = withMembers((method, _path, init) => {
            if (method !== "PATCH") return undefined;
            body = JSON.parse(String(init?.body));
            return json({ userId: "u2" });
        });
        await action(post({ role: "read", projects: "p-site" }));
        api.restore();
        expect(body).toEqual({ role: "read", tokensAllowed: false, projects: ["p-site"] });
    });

    it("sends only the role for an Admin, who needs no switch", async () => {
        let body: unknown = null;
        const api = withMembers((method, _path, init) => {
            if (method !== "PATCH") return undefined;
            body = JSON.parse(String(init?.body));
            return json({ userId: "u2" });
        });
        await action(post({ role: "admin", projects: "p-site" }));
        api.restore();
        expect(body).toEqual({ role: "admin" });
    });

    it("shows the API's reason when the change is refused, and the page's own words when it gives none", async () => {
        const refuse = (body: unknown) =>
            withMembers((method) => (method === "PATCH" ? json(body, 409) : undefined));
        let api = refuse({
            error: "Acme needs at least one admin. Make someone else an admin first.",
        });
        expect(await action(post({ role: "read", projects: "p-site" }, "u1"))).toEqual({
            error: "Acme needs at least one admin. Make someone else an admin first.",
        });
        api.restore();
        api = refuse({});
        expect(await action(post({ role: "read", projects: "p-site" }))).toEqual({
            error: "That could not be changed.",
        });
        api.restore();
    });
});

describe("a member's projects, on their page", () => {
    it("starts from the projects the member has now", () => {
        view(SAM);
        const group = within(screen.getByRole("group", { name: "Projects" }));
        expect(group.getByRole("checkbox", { name: "My Site" })).toBeChecked();
        expect(group.getByRole("checkbox", { name: "My Extension" })).not.toBeChecked();
        expect(
            screen.getByText(
                "Ticks every project there is now. Projects created later are added by an Admin.",
            ),
        ).toBeInTheDocument();
    });

    it("ticks every project for an Admin, which is what a change from Admin keeps", () => {
        view({ ...FOUNDER, userId: "u9" });
        const group = within(screen.getByRole("group", { name: "Projects" }));
        expect(group.getByRole("checkbox", { name: "My Site" })).toBeChecked();
        expect(group.getByRole("checkbox", { name: "My Extension" })).toBeChecked();
        expect(screen.getByText("Admins see every project.")).toBeInTheDocument();
    });

    it("ticks every project at the press of All projects", async () => {
        const user = userEvent.setup();
        view(SAM);
        await user.click(screen.getByRole("button", { name: "All projects" }));
        const group = within(screen.getByRole("group", { name: "Projects" }));
        expect(group.getByRole("checkbox", { name: "My Extension" })).toBeChecked();
    });

    it("sends nothing when no project is ticked for a Read or Write member, and says why", async () => {
        const api = withMembers((method) =>
            method === "PATCH" ? json({ error: "should not be sent" }, 500) : undefined,
        );
        const result = await action(post({ role: "write", tokensAllowed: "yes" }));
        api.restore();
        expect(api.calls.some((call) => call.startsWith("PATCH"))).toBe(false);
        expect(result).toEqual({ projectsError: "Choose at least one project in this account." });
    });

    it("shows that refusal on the projects", () => {
        renderRoute(
            <EditMemberView
                context={ACCOUNT}
                member={{ ...SAM, projects: [] }}
                soleAdmin={false}
                error={null}
                projectsError="Choose at least one project in this account."
            />,
        );
        expect(screen.getByRole("group", { name: "Projects" })).toHaveTextContent(
            "Choose at least one project in this account.",
        );
    });
});
