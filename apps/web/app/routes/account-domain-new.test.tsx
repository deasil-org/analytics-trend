import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, accountRoutes, asRole, json, mockApi } from "../lib/test-fixtures.ts";
import { action, loader, NewDomainView } from "./account-domain-new.tsx";

// Account → Domains → Add a domain: the form that
// adds one, on a page of its own.

function post(fields: Record<string, string>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request("http://localhost/account/domains/new", { method: "POST", body: form });
}

describe("NewDomainView", () => {
    it("is the form alone, under the way back and the page's heading", () => {
        renderRoute(<NewDomainView context={ACCOUNT} error={null} />);
        expect(screen.getByRole("link", { name: "Back to domains" })).toHaveAttribute(
            "href",
            "/account/domains",
        );
        expect(screen.getByRole("heading", { level: 1, name: "Add a domain" })).toBeInTheDocument();
        const form = within(screen.getByRole("form", { name: "Add a domain" }));
        expect(form.getByLabelText(/^Domain/)).toBeRequired();
        expect(form.getByLabelText(/^Domain/)).toHaveAttribute("placeholder", "acme.com");
        expect(form.getByRole("button", { name: "Add domain" })).toHaveAttribute("type", "submit");
        expect(form.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/account/domains",
        );
    });

    it("tells a non-admin this is an admin's to do, in place of a form", () => {
        renderRoute(<NewDomainView context={asRole(ACCOUNT, "write")} error={null} />);
        expect(screen.getByText(/only admins manage domains/i)).toBeInTheDocument();
        expect(screen.queryByRole("form")).toBeNull();
        expect(screen.getByRole("link", { name: "Back to domains" })).toBeInTheDocument();
    });

    it("shows the API's refusal above the form, keeping the form", () => {
        renderRoute(
            <NewDomainView
                context={ACCOUNT}
                error="gmail.com is a public email provider and can't belong to an organization."
            />,
        );
        expect(screen.getByRole("alert")).toHaveTextContent("gmail.com is a public email provider");
        expect(screen.getByRole("form", { name: "Add a domain" })).toBeInTheDocument();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(<NewDomainView context={ACCOUNT} error={null} />);
        await expectNoAxeViolations(container);
    });
});

describe("the new domain page's loader and action", () => {
    it("needs only who is asking", async () => {
        const api = mockApi((method, path) => accountRoutes(method, path));
        const data = await loader({ request: new Request("http://localhost/account/domains/new") });
        api.restore();
        expect(data.context.me.account.id).toBe("a1");
        expect(api.calls.some((call) => call.includes("/domains"))).toBe(false);
    });

    it("adds the domain through the API, then goes back to Domains, which says so", async () => {
        let body: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/accounts/a1/domains") {
                body = JSON.parse(String(init?.body));
                return json({ domain: { domain: "acme.test" } }, 201);
            }
            return accountRoutes(method, path);
        });
        const result = (await action({ request: post({ domain: "Acme.test" }) })) as Response;
        api.restore();
        expect(body).toEqual({ domain: "Acme.test" });
        expect(result.status).toBe(302);
        // The domain as the API stored it, not as it was typed.
        expect(result.headers.get("location")).toBe("/account/domains?added=acme.test");
    });

    it("shows the API's reason for a refused domain, and the page's own words when it gives none", async () => {
        const refuse = (body: unknown) =>
            mockApi((method, path) =>
                method === "POST" && path === "/api/accounts/a1/domains"
                    ? json(body, 409)
                    : accountRoutes(method, path),
            );
        let api = refuse({
            error: "gmail.com is a public email provider and can't belong to an organization.",
        });
        expect(await action({ request: post({ domain: "gmail.com" }) })).toEqual({
            error: "gmail.com is a public email provider and can't belong to an organization.",
        });
        api.restore();
        api = refuse({});
        expect(await action({ request: post({ domain: "x" }) })).toEqual({
            error: "That domain could not be added.",
        });
        api.restore();
    });
});
