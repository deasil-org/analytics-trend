import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent, type UserEvent } from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute, withMessages } from "../lib/render.tsx";
import {
    ACCOUNT,
    accountRoutes,
    accountRoutesAs,
    asRole,
    json,
    mockApi,
} from "../lib/test-fixtures.ts";
import {
    action,
    loader,
    MembersView,
    type MembersData,
    type MembersResult,
} from "./account-members.tsx";

const DATA: MembersData = {
    domains: ["acme.test"],
    members: [
        {
            userId: "u1",
            email: "founder@acme.test",
            role: "admin",
            joinedAt: "2026-09-01T00:00:00.000Z",
            external: false,
            tokensAllowed: false,
            twoFactor: "on",
            projects: "all",
        },
        {
            userId: "u2",
            email: "sam@gmail.com",
            role: "read",
            joinedAt: "2026-09-10T00:00:00.000Z",
            external: true,
            tokensAllowed: false,
            twoFactor: "on",
            projects: [{ id: "p1", name: "Acme Shop" }],
        },
        {
            userId: "u3",
            email: "kim@acme.test",
            role: "write",
            joinedAt: "2026-09-12T00:00:00.000Z",
            external: false,
            tokensAllowed: true,
            twoFactor: "on",
            projects: [
                { id: "p1", name: "Acme Shop" },
                { id: "p2", name: "Tab Tidy" },
            ],
        },
    ],
    invitations: [
        {
            id: "i1",
            email: "bob@acme.test",
            role: "write",
            invitedByEmail: "founder@acme.test",
            expiresAt: "2026-09-28T00:00:00.000Z",
            external: false,
            projects: [{ id: "p2", name: "Tab Tidy" }],
        },
    ],
};

const READER = asRole(ACCOUNT, "read");

const view = (result: MembersResult = null, data = DATA, context = ACCOUNT) =>
    renderRoute(<MembersView context={context} data={data} result={result} />);

// The page in a route whose action records what it is sent, as the real one's would be.
function viewSending() {
    const sent: Record<string, string>[] = [];
    const router = createMemoryRouter(
        [
            {
                path: "*",
                element: withMessages(<MembersView context={ACCOUNT} data={DATA} result={null} />),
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
        { initialEntries: ["/account/members"] },
    );
    render(<RouterProvider router={router} />);
    return sent;
}

const people = () => within(screen.getByRole("grid", { name: /people/i }));

async function openMenu(user: UserEvent, name: string) {
    await user.click(screen.getByRole("button", { name: `Actions for ${name}` }));
    return within(await screen.findByRole("menu", { name: `Actions for ${name}` }));
}

describe("MembersView", () => {
    it("lists members with their roles and marks the viewer", () => {
        view();
        expect(people().getByRole("row", { name: /founder@acme\.test \(you\)/ })).toBeTruthy();
        expect(people().getByRole("row", { name: /sam@gmail.com/ })).toBeTruthy();
    });

    it("sends an admin to a page of its own to invite someone, and keeps no form here", () => {
        view();
        expect(screen.getByRole("link", { name: "Invite someone" })).toHaveAttribute(
            "href",
            "/account/members/invite",
        );
        expect(screen.queryByLabelText("Email")).toBeNull();
        expect(screen.queryByRole("button", { name: "Create invitation" })).toBeNull();
    });

    it("offers no invitation until the admin's address is confirmed, which the notice above says", () => {
        view(null, DATA, { ...ACCOUNT, me: { ...ACCOUNT.me, emailConfirmed: false } });
        expect(screen.queryByRole("link", { name: "Invite someone" })).toBeNull();
        expect(screen.getAllByText(/Confirm your email address to invite people/)).toHaveLength(1);
    });

    it("says each member's role in words, with nothing to change in the row", () => {
        view();
        expect(
            within(people().getByRole("row", { name: /sam@gmail\.com/ })).getByText("Read"),
        ).toBeTruthy();
        expect(
            within(people().getByRole("row", { name: /kim@acme\.test/ })).getByText("Write"),
        ).toBeTruthy();
        expect(screen.queryByRole("combobox")).toBeNull();
        expect(screen.queryByRole("button", { name: /change|allow|turn off/i })).toBeNull();
    });

    it("opens a member's menu on Edit, a link to their page, the two-factor reset and Remove", async () => {
        const user = userEvent.setup();
        view();
        const menu = await openMenu(user, "sam@gmail.com");
        expect(menu.getByRole("menuitem", { name: "Edit" })).toHaveAttribute(
            "href",
            "/account/members/u2/edit",
        );
        expect(menu.getByRole("menuitem", { name: "Reset two-factor sign-in" })).toBeTruthy();
        expect(menu.getByRole("menuitem", { name: "Remove" })).toHaveAttribute(
            "data-tone",
            "danger",
        );
        expect(menu.getAllByRole("menuitem")).toHaveLength(3);
    });

    it("offers the only admin nothing to edit on their own row, only the way to leave", async () => {
        const user = userEvent.setup();
        view();
        const menu = await openMenu(user, "founder@acme.test");
        expect(menu.getByRole("menuitem", { name: "Leave this account" })).toHaveAttribute(
            "href",
            "/account#leave",
        );
        expect(menu.getAllByRole("menuitem")).toHaveLength(1);
    });

    it("offers an admin Edit on their own row when another admin exists", async () => {
        const user = userEvent.setup();
        const two = {
            ...DATA,
            members: DATA.members.map((member) =>
                member.userId === "u3" ? { ...member, role: "admin" as const } : member,
            ),
        };
        view(null, two);
        const menu = await openMenu(user, "founder@acme.test");
        expect(menu.getByRole("menuitem", { name: "Edit" })).toHaveAttribute(
            "href",
            "/account/members/u1/edit",
        );
        expect(menu.getByRole("menuitem", { name: "Leave this account" })).toBeTruthy();
        // Nobody removes themselves here, or resets their own two-factor sign-in.
        expect(menu.getAllByRole("menuitem")).toHaveLength(2);
    });

    it("asks before removing, saying what it costs, and starts on the harmless answer", async () => {
        const user = userEvent.setup();
        const sent = viewSending();
        const menu = await openMenu(user, "sam@gmail.com");
        await user.click(menu.getByRole("menuitem", { name: "Remove" }));
        const dialog = within(
            await screen.findByRole("alertdialog", { name: "Remove sam@gmail.com from Acme?" }),
        );
        expect(
            dialog.getByText("They lose access to Acme's projects. An admin can invite them back."),
        ).toBeInTheDocument();
        await waitFor(() => expect(dialog.getByRole("button", { name: "Cancel" })).toHaveFocus());
        await user.click(dialog.getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
        expect(sent).toEqual([]);
    });

    it("removes the member once the question is answered", async () => {
        const user = userEvent.setup();
        const sent = viewSending();
        const menu = await openMenu(user, "sam@gmail.com");
        await user.click(menu.getByRole("menuitem", { name: "Remove" }));
        await user.click(
            within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remove" }),
        );
        await waitFor(() => expect(sent).toEqual([{ intent: "remove", userId: "u2" }]));
    });

    it("opens an invitation's menu on Renew link and Revoke, and sends the one chosen", async () => {
        const user = userEvent.setup();
        const sent = viewSending();
        let menu = await openMenu(user, "bob@acme.test");
        expect(menu.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
            "Renew link",
            "Revoke",
        ]);
        await user.click(menu.getByRole("menuitem", { name: "Renew link" }));
        await waitFor(() => expect(sent).toEqual([{ intent: "renew", invitationId: "i1" }]));
        menu = await openMenu(user, "bob@acme.test");
        await user.click(menu.getByRole("menuitem", { name: "Revoke" }));
        await waitFor(() => expect(sent[1]).toEqual({ intent: "revoke", invitationId: "i1" }));
    });

    it("shows a reader the lists and no controls", () => {
        view(null, DATA, READER);
        expect(screen.getByRole("grid", { name: /open invitations/i })).toBeTruthy();
        expect(screen.queryByRole("link", { name: "Invite someone" })).toBeNull();
        expect(screen.queryByRole("button", { name: /^Actions for / })).toBeNull();
        expect(screen.queryByRole("columnheader", { name: "Actions" })).toBeNull();
    });

    it("shows a renewed link once, with the address it is for and how long it lasts", () => {
        view({
            link: { email: "bob@acme.test", url: "https://x.test/invitations/abc", emailed: false },
        });
        // Titled, since the page's heading is Members.
        expect(
            within(screen.getByRole("status", { name: "Invitation link" })).getByText(
                "Invitation link",
            ),
        ).toBeTruthy();
        expect(screen.getByText("https://x.test/invitations/abc")).toBeTruthy();
        expect(screen.getByText(/Send this link to/)).toBeTruthy();
        expect(screen.getByText(/7 days/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
    });

    it("says when the link was emailed, and still offers it to copy", () => {
        view({
            link: { email: "bob@acme.test", url: "https://x.test/invitations/abc", emailed: true },
        });
        expect(screen.getByText(/We emailed this link to/)).toBeTruthy();
        expect(screen.queryByText(/Send this link to/)).toBeNull();
        expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
    });

    it("says what an action answered: a refusal at once, a change politely", () => {
        const refused = view({
            error: "Acme needs at least one admin. Make someone else an admin first.",
        });
        expect(screen.getByRole("alert")).toHaveTextContent("Acme needs at least one admin.");
        refused.unmount();
        view({ notice: "Member removed." });
        expect(screen.getByRole("status")).toHaveTextContent("Member removed.");
    });

    it("labels someone outside the domain in words, not colour", () => {
        view();
        expect(
            within(people().getByRole("row", { name: /sam@gmail\.com/ })).getByText(
                "External · outside acme.test",
            ),
        ).toBeTruthy();
        expect(
            within(people().getByRole("row", { name: /founder@acme\.test/ })).queryByText(
                /External/,
            ),
        ).toBeNull();
    });

    it("shows each row as a card at phone width, the library table's own layout", () => {
        // The library's table names each value on a card by its column.
        view();
        expect(
            screen.getByRole("grid", { name: /people/i }).closest("[data-layout]"),
        ).toHaveAttribute("data-layout", "scroll");
    });

    it("has no accessibility violations for an admin or a reader, with the question before a removal open too", async () => {
        const user = userEvent.setup();
        const admin = view({ error: "x" });
        await expectNoAxeViolations(admin.container);
        const menu = await openMenu(user, "sam@gmail.com");
        await user.click(menu.getByRole("menuitem", { name: "Remove" }));
        await expectNoAxeViolations(await screen.findByRole("alertdialog"));
        admin.unmount();
        const reader = view(null, DATA, READER);
        await expectNoAxeViolations(reader.container);
    });
});

describe("members action", () => {
    function post(fields: Record<string, string>) {
        const form = new FormData();
        for (const [key, value] of Object.entries(fields)) form.set(key, value);
        return new Request("http://localhost/account/members", { method: "POST", body: form });
    }

    it("renews an invitation and hands back its new link", async () => {
        const api = mockApi((method, path) => {
            if (method === "POST" && path === "/api/accounts/a1/invitations/i1/renew") {
                return json(
                    {
                        invitation: DATA.invitations[0],
                        link: "https://x.test/invitations/abc",
                        emailed: true,
                    },
                    201,
                );
            }
            return accountRoutes(method, path);
        });
        const result = await action({ request: post({ intent: "renew", invitationId: "i1" }) });
        api.restore();

        expect(result).toEqual({
            link: { email: "bob@acme.test", url: "https://x.test/invitations/abc", emailed: true },
        });
    });

    it("revokes an invitation and says so", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" && path === "/api/accounts/a1/invitations/i1"
                ? new Response(null, { status: 204 })
                : accountRoutes(method, path),
        );
        const result = await action({ request: post({ intent: "revoke", invitationId: "i1" }) });
        api.restore();
        expect(result).toEqual({ notice: "Invitation revoked." });
    });

    it("removes a member and says so", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" && path === "/api/accounts/a1/members/u2"
                ? new Response(null, { status: 204 })
                : accountRoutes(method, path),
        );
        const result = await action({ request: post({ intent: "remove", userId: "u2" }) });
        api.restore();
        expect(result).toEqual({ notice: "Member removed." });
    });

    it("shows the API's reason when a removal is refused", async () => {
        const api = mockApi((method, path) => {
            if (method === "DELETE") {
                return json(
                    { error: "Acme needs at least one admin. Make someone else an admin first." },
                    409,
                );
            }
            return accountRoutes(method, path);
        });
        const result = await action({ request: post({ intent: "remove", userId: "u1" }) });
        api.restore();

        expect(result).toEqual({
            error: "Acme needs at least one admin. Make someone else an admin first.",
        });
    });

    it("leaves inviting and changing a member to their own pages", async () => {
        const api = mockApi((method, path) => accountRoutes(method, path));
        expect(
            await action({
                request: post({ intent: "invite", email: "bob@acme.test", role: "write" }),
            }),
        ).toBeNull();
        expect(
            await action({ request: post({ intent: "role", userId: "u2", role: "admin" }) }),
        ).toBeNull();
        expect(
            await action({ request: post({ intent: "tokens", userId: "u2", value: "true" }) }),
        ).toBeNull();
        api.restore();
        expect(api.calls.filter((call) => !call.startsWith("GET "))).toEqual([]);
    });
});

describe("dates on the members page", () => {
    it("shows them in the account's zone", () => {
        const toronto = {
            ...ACCOUNT,
            me: { ...ACCOUNT.me, account: { ...ACCOUNT.me.account, timeZone: "America/Toronto" } },
        };
        const data = {
            ...DATA,
            invitations: [{ ...DATA.invitations[0]!, expiresAt: "2026-07-01T03:30:00.000Z" }],
        };
        view(null, data, toronto);
        expect(screen.getByText("June 30, 2026")).toBeTruthy();
    });
});

describe("the Access tokens column", () => {
    it("tells an Admin whether each member may use access tokens, and Always for Admins", () => {
        view();
        expect(people().getByRole("columnheader", { name: "Access tokens" })).toBeTruthy();
        expect(
            within(people().getByRole("row", { name: /founder@acme.test/ })).getByText("Always"),
        ).toBeTruthy();
        expect(
            within(people().getByRole("row", { name: /sam@gmail.com/ })).getByText("Not allowed"),
        ).toBeTruthy();
        expect(
            within(people().getByRole("row", { name: /kim@acme.test/ })).getByText("Allowed"),
        ).toBeTruthy();
    });

    it("is not shown to anyone but an Admin", () => {
        view(null, DATA, READER);
        expect(screen.queryByRole("columnheader", { name: "Access tokens" })).toBeNull();
    });
});

describe("the Projects column", () => {
    it("says All for an Admin and how many projects anyone else sees", () => {
        view();
        expect(people().getByRole("columnheader", { name: "Projects" })).toBeTruthy();
        expect(
            within(people().getByRole("row", { name: /founder@acme.test/ })).getByText("All"),
        ).toBeTruthy();
        expect(
            within(people().getByRole("row", { name: /sam@gmail.com/ })).getByText("1 project"),
        ).toBeTruthy();
        expect(
            within(people().getByRole("row", { name: /kim@acme.test/ })).getByText("2 projects"),
        ).toBeTruthy();
        const invitations = within(screen.getByRole("grid", { name: /open invitations/i }));
        expect(
            within(invitations.getByRole("row", { name: /bob@acme.test/ })).getByText("1 project"),
        ).toBeTruthy();
    });
});

describe("the members page's loader", () => {
    it("sends a member who is not an Admin to their projects, without asking for members", async () => {
        for (const role of ["read", "write"] as const) {
            const api = mockApi(accountRoutesAs(role));
            try {
                const thrown = await loader({
                    request: new Request("http://localhost/account/members"),
                }).catch((error: unknown) => error);
                expect(thrown).toBeInstanceOf(Response);
                expect((thrown as Response).headers.get("Location")).toBe("/projects");
                expect(api.calls).not.toContain("GET /api/accounts/a1/members");
            } finally {
                api.restore();
            }
        }
    });
});
