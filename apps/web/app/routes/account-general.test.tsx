import { screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { SiteProvider } from "../lib/site.tsx";
import {
    ACCOUNT,
    accountRoutes,
    asRole,
    json,
    mockApi,
    SELF_HOSTED_SITE,
} from "../lib/test-fixtures.ts";
import { action, GeneralView, loader } from "./account-general.tsx";

function post(fields: Record<string, string>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request("http://localhost/account", { method: "POST", body: form });
}

describe("General's buttons", () => {
    it("makes Rename and Save time zone the panels' main actions, and Leave secondary", () => {
        renderRoute(<GeneralView context={ACCOUNT} error={null} zones={["UTC"]} />);
        expect(screen.getByRole("button", { name: "Rename" })).toHaveAttribute(
            "data-variant",
            "solid",
        );
        expect(screen.getByRole("button", { name: "Save time zone" })).toHaveAttribute(
            "data-variant",
            "solid",
        );
        expect(screen.getByRole("button", { name: /^Leave/ })).toHaveAttribute(
            "data-variant",
            "outlined",
        );
    });

    it("can be linked to its Leave panel", () => {
        renderRoute(<GeneralView context={ACCOUNT} error={null} zones={["UTC"]} />);
        expect(screen.getByRole("region", { name: "Leave" })).toHaveAttribute("id", "leave");
    });
});

describe("GeneralView", () => {
    // There is no founding-member offer.
    it("shows no founding-member panel", () => {
        renderRoute(<GeneralView context={ACCOUNT} error={null} zones={["UTC"]} />);
        expect(screen.queryByRole("region", { name: /founding/i })).toBeNull();
        expect(document.body.textContent).not.toMatch(/founding/i);
    });

    it("lets an admin rename and delete the account", () => {
        renderRoute(<GeneralView context={ACCOUNT} error={null} zones={["UTC"]} />);
        expect(screen.getByRole("button", { name: "Rename" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Delete this account" })).toBeTruthy();
    });

    it("lets anyone leave, and shows a reader nothing else to change", () => {
        renderRoute(<GeneralView context={asRole(ACCOUNT, "read")} error={null} zones={["UTC"]} />);
        expect(screen.getByRole("button", { name: "Leave Acme" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Rename" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Delete this account" })).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <GeneralView context={ACCOUNT} error="x" zones={["UTC"]} />,
        );
        await expectNoAxeViolations(container);
    });
});

describe("general action", () => {
    it("leaves the account and goes back to the projects of whichever account is next", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" && path === "/api/accounts/a1/members/u1"
                ? new Response(null, { status: 204 })
                : accountRoutes(method, path),
        );
        const response = (await action({ request: post({ intent: "leave" }) })) as Response;
        api.restore();

        expect(response.status).toBe(302);
        expect(response.headers.get("location")).toBe("/projects");
    });

    it("deletes the account once its name is typed exactly", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" && path === "/api/accounts/a1"
                ? new Response(null, { status: 204 })
                : accountRoutes(method, path),
        );
        const response = (await action({
            request: post({ intent: "delete", confirmName: "Acme" }),
        })) as Response;
        api.restore();

        expect(response.headers.get("location")).toBe("/projects");
        expect(api.calls).toContain("DELETE /api/accounts/a1");
    });

    it("refuses to delete without the name typed exactly", async () => {
        const api = mockApi(accountRoutes);
        const result = await action({ request: post({ intent: "delete", confirmName: "acme" }) });
        api.restore();

        expect(result).toEqual({ error: "Type Acme exactly to delete it." });
        expect(api.calls.some((call) => call.startsWith("DELETE"))).toBe(false);
    });
});

describe("the time zone panel", () => {
    it("lets an admin choose from every zone, with the current one chosen", async () => {
        const user = userEvent.setup();
        const { container } = renderRoute(
            <GeneralView context={ACCOUNT} error={null} zones={["America/Toronto", "UTC"]} />,
        );
        // What the form posts, from the select behind the list.
        expect(container.querySelector<HTMLSelectElement>('select[name="timeZone"]')?.value).toBe(
            "UTC",
        );
        expect(screen.getByRole("button", { name: "Save time zone" })).toBeTruthy();
        await user.click(screen.getByRole("button", { name: /Time zone/ }));
        expect(await screen.findByRole("option", { name: "America/Toronto" })).toBeTruthy();
    });

    it("shows other roles the zone as text", () => {
        renderRoute(<GeneralView context={asRole(ACCOUNT, "read")} error={null} zones={["UTC"]} />);
        expect(screen.queryByRole("button", { name: /Time zone/ })).toBeNull();
        expect(screen.getByRole("region", { name: "Time zone" }).textContent).toContain(
            "Times are shown in UTC.",
        );
    });

    it("saves the choice through the API", async () => {
        const sent: { method: string; path: string; body: unknown }[] = [];
        const api = mockApi((method, path, init) => {
            if (method !== "GET") sent.push({ method, path, body: JSON.parse(String(init?.body)) });
            return method === "PATCH"
                ? json({ id: "a1", name: "Acme", timeZone: "America/Toronto" })
                : accountRoutes(method, path);
        });
        const result = (await action({
            request: post({ intent: "time-zone", timeZone: "America/Toronto" }),
        })) as Response;
        api.restore();
        expect(sent).toEqual([
            { method: "PATCH", path: "/api/accounts/a1", body: { timeZone: "America/Toronto" } },
        ]);
        expect(result.status).toBe(302);
    });

    it("shows the API's reason when it refuses", async () => {
        const api = mockApi((method, path) =>
            method === "PATCH"
                ? json({ error: "Choose a time zone from the list" }, 400)
                : accountRoutes(method, path),
        );
        const result = await action({
            request: post({ intent: "time-zone", timeZone: "Mars/Olympus" }),
        });
        api.restore();
        expect(result).toEqual({ error: "Choose a time zone from the list" });
    });

    it("offers the zones from the server, UTC among them", async () => {
        const status = {
            enabledAt: "2026-10-03T10:00:00.000Z",
            recoveryCodesLeft: 8,
            waitingReset: null,
        };
        const api = mockApi(
            (method, path) =>
                accountRoutes(method, path) ??
                (path === "/api/two-factor" ? json(status) : undefined),
        );
        const data = await loader({ request: new Request("http://localhost/account") });
        api.restore();
        expect(data.twoFactor).toEqual(status);
        expect(data.zones).toContain("UTC");
        expect(data.zones).toContain("America/Toronto");
    });

    it("passes axe", async () => {
        const { container } = renderRoute(
            <GeneralView context={ACCOUNT} error={null} zones={["UTC"]} />,
        );
        await expectNoAxeViolations(container);
    });
});

// Deleting one's own login.
describe("deleting your login", () => {
    it("asks you to type your email, beside what it removes", () => {
        renderRoute(<GeneralView context={ACCOUNT} error={null} zones={["UTC"]} />);
        const panel = screen.getByRole("region", { name: "Delete your login" });
        expect(within(panel).getByLabelText("Type founder@acme.test to confirm")).toBeTruthy();
        expect(within(panel).getByRole("button", { name: "Delete my login" })).toBeTruthy();
    });

    it("names the accounts to delete first, each with a way to open it", () => {
        renderRoute(
            <GeneralView
                context={ACCOUNT}
                error="Delete these accounts first: you are their only admin"
                zones={["UTC"]}
                blocking={[{ id: "a9", name: "Side Project" }]}
            />,
        );
        const list = screen.getByRole("list", { name: "Accounts to delete first" });
        expect(list.textContent).toContain("Side Project");
        expect(within(list).getByRole("button", { name: "Open Side Project" })).toBeTruthy();
    });

    it("deletes the login and signs out, passing the cookie on", async () => {
        let body: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "DELETE" && path === "/api/me") {
                body = JSON.parse(String(init?.body));
                return new Response(null, {
                    status: 204,
                    headers: { "set-cookie": "analyticstrend_session=; Max-Age=0; Path=/" },
                });
            }
            return accountRoutes(method, path);
        });
        const result = (await action({
            request: post({ intent: "delete-login", confirmEmail: "founder@acme.test" }),
        })) as Response;
        api.restore();
        expect(body).toEqual({ confirmEmail: "founder@acme.test" });
        expect(result.headers.get("location")).toBe("/");
        expect(result.headers.get("set-cookie")).toContain("analyticstrend_session=");
    });

    it("brings back the accounts to delete first", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" && path === "/api/me"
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
            request: post({ intent: "delete-login", confirmEmail: "founder@acme.test" }),
        });
        api.restore();
        expect(result).toEqual({
            error: "Delete these accounts first: you are their only admin",
            accounts: [{ id: "a1", name: "Acme" }],
        });
    });
});

describe("the Language panel", () => {
    // The login's own language, each name written in
    // its own language, and the one setting the dashboard, the emails and
    // Stripe all follow.
    it("offers the five languages, with the login's selected", async () => {
        const user = userEvent.setup();
        const { container } = renderRoute(
            <GeneralView
                context={{ ...ACCOUNT, me: { ...ACCOUNT.me, locale: "pt" } }}
                error={null}
                zones={["UTC"]}
            />,
            { locale: "pt", source: "login" },
        );
        expect(container.querySelector<HTMLSelectElement>('select[name="locale"]')?.value).toBe(
            "pt",
        );
        // Named value first, as React Aria names a dropdown.
        await user.click(screen.getByRole("button", { name: "Português Idioma" }));
        const options = await screen.findAllByRole("option");
        expect(options.map((option) => option.textContent)).toEqual([
            "English",
            "Français",
            "Español",
            "Português",
            "Deutsch",
        ]);
        // Each name is written in its own language, and marked so.
        expect(options.map((option) => option.getAttribute("lang"))).toEqual([
            "en",
            "fr",
            "es",
            "pt",
            "de",
        ]);
    });

    it("saves the choice through the API", async () => {
        const sent: { method: string; path: string; body: unknown }[] = [];
        const api = mockApi((method, path, init) => {
            if (method !== "GET") sent.push({ method, path, body: JSON.parse(String(init?.body)) });
            return method === "PUT" ? json({ locale: "de" }) : accountRoutes(method, path);
        });
        const result = (await action({
            request: post({ intent: "locale", locale: "de" }),
        })) as Response;
        api.restore();
        expect(sent).toEqual([{ method: "PUT", path: "/api/me/locale", body: { locale: "de" } }]);
        expect(result.status).toBe(302);
    });
});

describe("the feature-request notice", () => {
    it("tells a self-hosted copy's users where to ask for a feature", () => {
        renderRoute(
            <SiteProvider site={SELF_HOSTED_SITE}>
                <GeneralView context={ACCOUNT} error={null} zones={["UTC"]} />
            </SiteProvider>,
        );
        const panel = screen.getByRole("region", { name: "Missing something?" });
        expect(panel.textContent).toContain(
            "Ask for a feature by writing to info@analyticstrend.com.",
        );
        expect(
            within(panel)
                .getByRole("link", { name: "info@analyticstrend.com" })
                .getAttribute("href"),
        ).toBe("mailto:info@analyticstrend.com");
    });

    it("is not on analyticstrend.com", () => {
        renderRoute(<GeneralView context={ACCOUNT} error={null} zones={["UTC"]} />);
        expect(screen.queryByRole("region", { name: "Missing something?" })).toBeNull();
    });
});
