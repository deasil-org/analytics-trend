import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { json, mockApi } from "../lib/test-fixtures.ts";
import { action, NewAccountView } from "./account-new.tsx";

function post(fields: Record<string, string>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request("http://localhost/accounts/new", { method: "POST", body: form });
}

describe("NewAccountView", () => {
    it("has a hidden field for the browser's time zone", () => {
        const { container } = renderRoute(
            <NewAccountView error={null} hasAccounts={false} inviteRequired />,
        );
        expect(container.querySelector('input[type="hidden"][name="timeZone"]')).not.toBeNull();
    });

    it("explains the situation to someone in no account", () => {
        renderRoute(<NewAccountView inviteRequired hasAccounts={false} error={null} />);
        expect(screen.getByRole("heading", { name: "You're not in any account" })).toBeTruthy();
        expect(screen.getByText(/invitation link/i)).toBeTruthy();
    });

    it("offers a way back to someone who already has accounts", () => {
        renderRoute(<NewAccountView inviteRequired hasAccounts={true} error={null} />);
        expect(screen.getByRole("heading", { name: "Create an account" })).toBeTruthy();
        expect(screen.getByRole("link", { name: /back to your projects/i })).toHaveAttribute(
            "href",
            "/projects",
        );
    });

    it("asks for a name and a beta invite code", () => {
        renderRoute(<NewAccountView inviteRequired hasAccounts={true} error={null} />);
        expect(screen.getByLabelText("Account name")).toBeRequired();
        expect(screen.getByLabelText("Invite code")).toBeRequired();
    });

    it("asks for no code when signup is open, and says how to get in", () => {
        renderRoute(<NewAccountView inviteRequired={false} hasAccounts={false} error={null} />);
        expect(screen.getByLabelText("Account name")).toBeRequired();
        expect(screen.queryByLabelText("Invite code")).toBeNull();
        expect(screen.getByText(/Create one, or open an invitation link/)).toBeTruthy();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <NewAccountView
                inviteRequired
                hasAccounts={false}
                error="That invite code is not valid"
            />,
        );
        await expectNoAxeViolations(container);
    });
});

describe("account-new action", () => {
    it("creates the account and signs into it", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/accounts"
                ? new Response(JSON.stringify({ id: "a9", name: "New", role: "admin" }), {
                      status: 201,
                      headers: {
                          "content-type": "application/json",
                          "set-cookie": "analyticstrend_session=new",
                      },
                  })
                : undefined,
        );
        const response = (await action({
            request: post({ name: "New", inviteCode: "ABCD-EFGH" }),
        })) as Response;
        api.restore();

        expect(response.status).toBe(302);
        expect(response.headers.get("location")).toBe("/projects");
        expect(response.headers.get("set-cookie")).toContain("new");
    });

    it("sends no code when the form had none", async () => {
        let body = "";
        const original = globalThis.fetch;
        globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
            body = String(init?.body);
            return json({ id: "a9", name: "New", role: "admin" }, 201);
        }) as typeof fetch;
        await action({ request: post({ name: "New" }) });
        globalThis.fetch = original;

        expect(JSON.parse(body)).toEqual({ name: "New" });
    });

    it("carries the browser's time zone to the API", async () => {
        let body: Record<string, unknown> = {};
        const api = mockApi((_method, _path, init) => {
            body = JSON.parse(String(init?.body));
            return json({ id: "a9", name: "New", role: "admin" }, 201);
        });
        await action({ request: post({ name: "New", timeZone: "Europe/Lisbon" }) });
        api.restore();
        expect(body).toEqual({ name: "New", timeZone: "Europe/Lisbon" });
    });

    it("shows the API's reason when it refuses", async () => {
        const api = mockApi(() => json({ error: "That invite code is not valid" }, 403));
        const result = await action({ request: post({ name: "New", inviteCode: "NOPE" }) });
        api.restore();

        expect(result).toEqual({ error: "That invite code is not valid" });
    });
});
