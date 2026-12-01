import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNotFoundToNonOperators, OPERATOR, post } from "../lib/admin-test-fixtures.ts";
import type { LoginRow } from "../lib/admin-email.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { openMenu } from "../lib/menus.ts";
import { renderRecording, renderRoute } from "../lib/render.tsx";
import { accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";
import { action, loader, LoginsView } from "./admin.tsx";

const ALONE: LoginRow = {
    id: "u1",
    email: "alone@x.test",
    createdAt: "2026-10-02T09:00:00.000Z",
    emailConfirmedAt: null,
    isOperator: false,
    accounts: [],
    confirmation: { status: "not-recorded", at: "2026-10-02T09:00:00.000Z", error: null },
    reset: null,
    waiting: true,
    twoFactor: "on",
};

const MEMBER: LoginRow = {
    id: "u2",
    email: "member@acme.test",
    createdAt: "2026-10-03T09:00:00.000Z",
    emailConfirmedAt: "2026-10-03T10:00:00.000Z",
    isOperator: false,
    accounts: [{ name: "Acme", role: "admin" }],
    confirmation: { status: "sent", at: "2026-10-03T09:00:01.000Z", error: null },
    reset: { status: "failed", at: "2026-10-04T20:00:01.000Z", error: "550 no" },
    waiting: true,
    twoFactor: "on",
};

const FILTERS = { search: "", waiting: false, page: 1 };

type Props = Parameters<typeof LoginsView>[0];
const element = (overrides: Partial<Props> = {}) => (
    <LoginsView
        context={OPERATOR}
        logins={[MEMBER, ALONE]}
        hasMore={false}
        filters={FILTERS}
        notice={null}
        {...overrides}
    />
);
const renderView = (overrides: Partial<Props> = {}) => renderRoute(element(overrides));

describe("LoginsView", () => {
    it("lists every login with its accounts and the state of its emails", () => {
        renderView();
        const alone = screen.getByRole("row", { name: /alone@x\.test/ });
        expect(within(alone).getByText("None")).toBeTruthy();
        expect(within(alone).getByText("Not confirmed")).toBeTruthy();
        expect(within(alone).getByText("Not recorded")).toBeTruthy();
        expect(within(alone).getByRole("link", { name: "alone@x.test" })).toHaveAttribute(
            "href",
            "/admin/logins/u1",
        );

        const member = screen.getByRole("row", { name: /member@acme\.test/ });
        expect(within(member).getByText("Acme (admin)")).toBeTruthy();
        expect(within(member).getByText("Confirmed October 3, 2026")).toBeTruthy();
        expect(within(member).getByText("Sent Oct 3, 2026, 9:00 AM UTC")).toBeTruthy();
        expect(within(member).getByText("Failed Oct 4, 2026, 8:00 PM UTC: 550 no")).toBeTruthy();
    });

    it("offers a resend in a login's menu only while the address is unconfirmed, and a reset always", async () => {
        const user = userEvent.setup();
        renderView();
        expect((await openMenu(user, "alone@x.test")).items).toEqual([
            "Resend confirmation",
            "Send password reset",
        ]);
        await user.keyboard("{Escape}");
        expect((await openMenu(user, "member@acme.test")).items).toEqual(["Send password reset"]);
    });

    it("posts the email chosen, for the login it was chosen on", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(element(), { path: "/admin" });
        const { menu } = await openMenu(user, "member@acme.test");
        await user.click(menu.getByRole("menuitem", { name: "Send password reset" }));
        await waitFor(() => expect(sent).toEqual([{ intent: "reset", userId: "u2" }]));
    });

    it("filters and searches with a plain GET form", () => {
        renderView({ filters: { search: "acme", waiting: true, page: 1 } });
        const search = screen.getByRole("searchbox", { name: "Search logins" }) as HTMLInputElement;
        expect(search.value).toBe("acme");
        expect(search).toHaveAttribute("name", "search");
        expect(screen.getByRole("checkbox", { name: "Waiting on an email" })).toBeChecked();
        expect(search.closest("form")).toHaveAttribute("method", "get");
    });

    it("pages with Older and Newer, keeping the filters", () => {
        renderView({ hasMore: true, filters: { search: "acme", waiting: true, page: 2 } });
        const pages = within(screen.getByRole("navigation", { name: "Pages of logins" }));
        expect(pages.getByRole("link", { name: "Older" })).toHaveAttribute(
            "href",
            "/admin?search=acme&waiting=1&page=3",
        );
        expect(pages.getByRole("link", { name: "Newer" })).toHaveAttribute(
            "href",
            "/admin?search=acme&waiting=1&page=1",
        );
    });

    it("says so when nothing matches", () => {
        renderView({ logins: [] });
        expect(screen.getByText("No logins match.")).toBeTruthy();
    });

    it("says what an action answered: a refusal at once, a send politely", () => {
        const { unmount } = renderView({ notice: { text: "Sent to alone@x.test." } });
        expect(screen.getByRole("status")).toHaveTextContent("Sent to alone@x.test.");
        unmount();
        renderView({ notice: { text: "No such login", failed: true } });
        expect(screen.getByRole("alert")).toHaveTextContent("No such login");
    });

    it("is marked in the operator menu", () => {
        renderView();
        expect(screen.getByRole("link", { name: "Logins" })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderView({ notice: { text: "Sent to alone@x.test." } });
        await expectNoAxeViolations(container);
    });
});

describe("the logins loader", () => {
    it("passes the search, the filter and the page to the API", async () => {
        const api = mockApi((method, path) =>
            path.startsWith("/api/admin/logins")
                ? json({ logins: [ALONE], hasMore: false })
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/admin?search=Alone&waiting=1&page=2"),
        });
        api.restore();
        expect(api.calls).toContain("GET /api/admin/logins?search=Alone&waiting=1&page=2");
        expect(data.filters).toEqual({ search: "Alone", waiting: true, page: 2 });
        expect(data.logins).toEqual([ALONE]);
    });

    it("is a 404 to anyone but an operator", async () => {
        await expectNotFoundToNonOperators(loader, "http://localhost/admin");
    });
});

describe("the logins action", () => {
    it("sends a confirmation and says what happened", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/logins/u1/confirmation"
                ? json({ ok: true, outcome: "logged", error: null, to: "alone@x.test" })
                : undefined,
        );
        const result = await action({
            request: post("/admin", { intent: "confirmation", userId: "u1" }),
        });
        api.restore();
        expect(result).toEqual({
            notice: { text: "Not sent: mail is off. The link is in the server log." },
        });
    });

    it("sends a reset, and gives the API's reason when it refuses", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/logins/gone/reset"
                ? json({ error: "No such login" }, 404)
                : undefined,
        );
        const result = await action({
            request: post("/admin", { intent: "reset", userId: "gone" }),
        });
        api.restore();
        expect(result).toEqual({ notice: { text: "No such login", failed: true } });
    });
});
