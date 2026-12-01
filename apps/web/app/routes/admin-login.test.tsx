import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNotFoundToNonOperators, OPERATOR, post } from "../lib/admin-test-fixtures.ts";
import type { HistoryRow, LoginRow } from "../lib/admin-email.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRecording, renderRoute } from "../lib/render.tsx";
import { accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";
import { action, loader, LoginView } from "./admin-login.tsx";

const LOGIN: LoginRow = {
    id: "u1",
    email: "alone@x.test",
    createdAt: "2026-10-02T09:00:00.000Z",
    emailConfirmedAt: null,
    isOperator: false,
    accounts: [],
    confirmation: { status: "logged", at: "2026-10-04T09:00:00.000Z", error: null },
    reset: null,
    waiting: true,
    twoFactor: "on",
};

const HISTORY: HistoryRow[] = [
    {
        kind: "confirmation",
        outcome: "sent",
        late: true,
        error: null,
        operatorEmail: "op@analyticstrend.test",
        at: "2026-10-05T09:00:00.000Z",
    },
    {
        kind: "confirmation",
        outcome: "logged",
        late: false,
        error: null,
        operatorEmail: null,
        at: "2026-10-04T09:00:00.000Z",
    },
];

type Props = Parameters<typeof LoginView>[0];
const element = (overrides: Partial<Props> = {}) => (
    <LoginView context={OPERATOR} login={LOGIN} history={HISTORY} notice={null} {...overrides} />
);
const renderView = (overrides: Partial<Props> = {}) => renderRoute(element(overrides));

async function openActions(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Actions" }));
    // Named by the button that opens it; the login is the page's own title.
    const menu = within(await screen.findByRole("menu", { name: "Actions" }));
    return { menu, items: menu.getAllByRole("menuitem").map((item) => item.textContent) };
}

describe("LoginView", () => {
    it("names the login, with the way back to every login, and sums up its emails", () => {
        renderView();
        expect(screen.getByRole("heading", { level: 1, name: "alone@x.test" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "All logins" })).toHaveAttribute("href", "/admin");
        expect(screen.getByText("Not confirmed")).toBeTruthy();
        expect(screen.getByText("Not sent: mail was off, Oct 4, 2026, 9:00 AM UTC")).toBeTruthy();
    });

    it("lists every recorded email, newest first, with who sent it by hand", () => {
        renderView();
        const rows = within(screen.getByRole("grid", { name: /Emails sent to alone@x\.test/ }))
            .getAllByRole("row")
            .slice(1);
        expect(within(rows[0]!).getByText("Confirmation, with an apology")).toBeTruthy();
        expect(within(rows[0]!).getByText("Sent")).toBeTruthy();
        expect(within(rows[0]!).getByText("op@analyticstrend.test")).toBeTruthy();
        expect(within(rows[1]!).getByText("Not sent: mail was off")).toBeTruthy();
        expect(within(rows[1]!).getByText("AnalyticsTrend")).toBeTruthy();
    });

    it("says so when nothing was recorded", () => {
        renderView({ history: [] });
        expect(screen.getByText("No email recorded in the last 90 days.")).toBeTruthy();
    });

    it("keeps what can be done to the login in one menu: both sends while unconfirmed, the reset, and Delete", async () => {
        const user = userEvent.setup();
        const { unmount } = renderView();
        expect((await openActions(user)).items).toEqual([
            "Resend confirmation",
            "Send password reset",
            "Reset two-factor sign-in",
            "Delete login",
        ]);
        unmount();
        renderView({
            login: { ...LOGIN, emailConfirmedAt: "2026-10-03T10:00:00.000Z", twoFactor: "none" },
        });
        expect((await openActions(user)).items).toEqual(["Send password reset", "Delete login"]);
    });

    it("sends an email at once, without asking", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(element(), { path: "/admin/logins/u1" });
        await user.click(
            (await openActions(user)).menu.getByRole("menuitem", { name: "Resend confirmation" }),
        );
        await waitFor(() => expect(sent).toEqual([{ intent: "confirmation", userId: "u1" }]));
    });

    it("asks before deleting the login, and deletes it once answered", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(element(), { path: "/admin/logins/u1" });
        await user.click(
            (await openActions(user)).menu.getByRole("menuitem", { name: "Delete login" }),
        );
        const question = within(
            await screen.findByRole("alertdialog", { name: "Delete alone@x.test?" }),
        );
        expect(question.getByText(/cannot be undone/)).toBeTruthy();
        expect(sent).toEqual([]);
        await user.click(question.getByRole("button", { name: "Delete login" }));
        await waitFor(() => expect(sent).toEqual([{ intent: "delete-login" }]));
    });

    it("is marked under Logins in the operator menu", () => {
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

describe("the login loader", () => {
    it("reads the login and its history", async () => {
        const api = mockApi((method, path) =>
            path === "/api/admin/logins/u1"
                ? json({ login: LOGIN, history: HISTORY })
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/admin/logins/u1"),
            params: { userId: "u1" },
        });
        api.restore();
        expect(data.login).toEqual(LOGIN);
        expect(data.history).toEqual(HISTORY);
    });

    it("is a 404 to anyone but an operator, and for an unknown login", async () => {
        await expectNotFoundToNonOperators(loader, "http://localhost/admin/logins/u1", {
            userId: "u1",
        });
    });
});

describe("the login action", () => {
    it("sends a reset for this login", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/logins/u1/reset"
                ? json({ ok: true, outcome: "sent", error: null, to: "alone@x.test" })
                : undefined,
        );
        const result = await action({
            request: post("/admin/logins/u1", { intent: "reset" }),
            params: { userId: "u1" },
        });
        api.restore();
        expect(result).toEqual({ notice: { text: "Sent to alone@x.test." } });
    });
});

// The operator deletes a login.
describe("deleting a login as the operator", () => {
    it("deletes it and goes back to all logins", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" && path === "/api/admin/logins/u1"
                ? new Response(null, { status: 204 })
                : accountRoutes(method, path),
        );
        const result = (await action({
            request: post("/admin/logins/u1", { intent: "delete-login" }),
            params: { userId: "u1" },
        })) as Response;
        api.restore();
        expect(result.headers.get("location")).toBe("/admin");
    });

    it("says which accounts block it", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" && path === "/api/admin/logins/u1"
                ? json(
                      {
                          error: "Delete these accounts first: you are their only admin",
                          accounts: [{ id: "a1", name: "Acme" }],
                      },
                      409,
                  )
                : accountRoutes(method, path),
        );
        const result = await action({
            request: post("/admin/logins/u1", { intent: "delete-login" }),
            params: { userId: "u1" },
        });
        api.restore();
        expect(result).toEqual({
            notice: {
                text: "This login is the only admin of Acme. Delete that account first.",
                failed: true,
            },
        });
    });
});

// The last resort for a lost authenticator: here only.
describe("the operator's two-factor reset", () => {
    it("shows the login's state and a reset that asks first", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(element(), { path: "/admin/logins/u1" });
        expect(screen.getByText("Two-factor sign-in")).toBeTruthy();
        await user.click(
            (await openActions(user)).menu.getByRole("menuitem", {
                name: "Reset two-factor sign-in",
            }),
        );
        const question = within(
            await screen.findByRole("alertdialog", { name: "Reset two-factor sign-in?" }),
        );
        expect(question.getByText(/signed out everywhere/)).toBeTruthy();
        await user.click(question.getByRole("button", { name: "Reset two-factor sign-in" }));
        await waitFor(() => expect(sent).toEqual([{ intent: "two-factor-reset" }]));
    });

    it("says when a reset is due", () => {
        renderView({ login: { ...LOGIN, twoFactor: { resetDue: "2026-11-08T12:00:00.000Z" } } });
        expect(screen.getByText(/Reset on November 8/)).toBeTruthy();
    });

    it("posts the reset to the API", async () => {
        const api = mockApi(
            (method, path) =>
                accountRoutes(method, path) ??
                (method === "POST" && path === "/api/admin/logins/u1/two-factor-reset"
                    ? new Response(null, { status: 204 })
                    : undefined),
        );
        const result = await action({
            request: post("/admin/logins/u1", { intent: "two-factor-reset" }),
            params: { userId: "u1" },
        });
        api.restore();
        expect(api.calls).toContain("POST /api/admin/logins/u1/two-factor-reset");
        expect(result).toEqual({
            notice: {
                text: "Two-factor sign-in was reset. They set it up again at their next sign-in.",
            },
        });
    });
});
