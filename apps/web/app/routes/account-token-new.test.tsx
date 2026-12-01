import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { DOCS_URL } from "../lib/seo.ts";
import { ACCOUNT, accountRoutes, asRole, json, mockApi } from "../lib/test-fixtures.ts";
import { action, headers, loader, NewTokenView } from "./account-token-new.tsx";
import type { AccessToken } from "./account-tokens.tsx";

// Account → Access tokens → New token: the form that makes a token, on a page of its own, where the new
// token's secret is then shown once.

const LAPTOP: AccessToken = {
    id: "t1",
    name: "Laptop",
    kind: "read",
    source: "pasted",
    last4: "abcd",
    expiresAt: "2026-10-17T12:00:00.000Z",
    lastUsedAt: null,
    createdAt: "2026-10-10T12:00:00.000Z",
    expired: false,
};
const AS_WRITER = asRole(ACCOUNT, "write");
const WRITER = {
    ...AS_WRITER,
    me: { ...AS_WRITER.me, account: { ...AS_WRITER.me.account, tokensAllowed: true } },
};
const MAY = { allowed: true, canManage: true };

function post(fields: Record<string, string>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request("http://localhost/account/tokens/new", { method: "POST", body: form });
}

describe("NewTokenView", () => {
    it("is the form alone, under the way back and the page's heading", () => {
        renderRoute(<NewTokenView context={WRITER} may={MAY} result={null} />);
        expect(screen.getByRole("link", { name: "Back to access tokens" })).toHaveAttribute(
            "href",
            "/account/tokens",
        );
        expect(
            screen.getByRole("heading", { level: 1, name: "Create a token" }),
        ).toBeInTheDocument();
        const form = within(screen.getByRole("form", { name: "Create a token" }));
        expect(form.getByLabelText(/^Name/)).toBeRequired();
        expect(form.getByLabelText(/^Name/)).toHaveAttribute("maxlength", "60");
        expect(form.getByRole("button", { name: "Create token" })).toHaveAttribute(
            "type",
            "submit",
        );
        expect(form.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/account/tokens",
        );
        expect(screen.queryByRole("table")).toBeNull();
    });

    it("offers 1 week, 2 weeks, 1 month and 6 months, 1 week chosen", () => {
        renderRoute(<NewTokenView context={WRITER} may={MAY} result={null} />);
        const expiry = document.querySelector<HTMLSelectElement>('select[name="expiry"]')!;
        expect(
            [...expiry.options]
                .filter((option) => option.value)
                .map((option) => [option.value, option.text]),
        ).toEqual([
            ["1w", "1 week"],
            ["2w", "2 weeks"],
            ["1m", "1 month"],
            ["6m", "6 months"],
        ]);
        expect(expiry.value).toBe("1w");
        expect(screen.getByRole("button", { name: /Expires after$/ })).toHaveTextContent("1 week");
    });

    it("starts on reading reports, and offers the kind that changes goals and funnels only to someone who may make it", () => {
        const { unmount } = renderRoute(<NewTokenView context={WRITER} may={MAY} result={null} />);
        expect(screen.getByRole("radio", { name: "Read reports" })).toBeChecked();
        expect(
            screen.getByRole("radio", { name: /create and change goals and funnels/ }),
        ).not.toBeChecked();
        unmount();
        renderRoute(
            <NewTokenView
                context={WRITER}
                may={{ allowed: true, canManage: false }}
                result={null}
            />,
        );
        expect(screen.getByRole("radio", { name: "Read reports" })).toBeChecked();
        expect(
            screen.queryByRole("radio", { name: /create and change goals and funnels/ }),
        ).toBeNull();
    });

    it("tells a member without permission who can give it, in place of a form", () => {
        renderRoute(
            <NewTokenView
                context={WRITER}
                may={{ allowed: false, canManage: false }}
                result={null}
            />,
        );
        expect(
            screen.getByText("An Admin can allow you access tokens on Account → Members."),
        ).toBeInTheDocument();
        expect(screen.queryByRole("form")).toBeNull();
        expect(screen.getByRole("link", { name: "Back to access tokens" })).toBeInTheDocument();
    });

    it("shows the API's refusal above the form, keeping the form", () => {
        renderRoute(
            <NewTokenView
                context={WRITER}
                may={MAY}
                result={{ error: "Expiry must be 1w, 2w, 1m or 6m." }}
            />,
        );
        expect(screen.getByRole("alert")).toHaveTextContent("Expiry must be 1w, 2w, 1m or 6m.");
        expect(screen.getByRole("form", { name: "Create a token" })).toBeInTheDocument();
    });

    it("shows a new token's secret once, in place of the form, with how to use it and the way back", () => {
        renderRoute(
            <NewTokenView
                context={WRITER}
                may={MAY}
                result={{ created: { secret: "at_pat_SECRET", token: LAPTOP } }}
            />,
        );
        expect(
            screen.getByRole("heading", { level: 1, name: "Laptop is ready" }),
        ).toBeInTheDocument();
        expect(screen.queryByRole("form")).toBeNull();
        const status = within(screen.getByRole("status", { name: "Laptop is ready" }));
        expect(status.getByText("at_pat_SECRET")).toBeInTheDocument();
        expect(status.getByRole("button", { name: "Copy token" })).toBeInTheDocument();
        expect(status.getByText(/This is the only time it is shown\./)).toBeInTheDocument();
        expect(status.getByRole("link", { name: /Connect an AI assistant/ })).toHaveAttribute(
            "href",
            `${DOCS_URL}guide/connect-ai`,
        );
        expect(
            screen
                .getAllByRole("link", { name: "Back to access tokens" })
                .every((link) => link.getAttribute("href") === "/account/tokens"),
        ).toBe(true);
    });

    it("has no accessibility violations, with the form and with a new token's secret", async () => {
        const form = renderRoute(<NewTokenView context={WRITER} may={MAY} result={null} />);
        await expectNoAxeViolations(form.container);
        form.unmount();
        const made = renderRoute(
            <NewTokenView
                context={WRITER}
                may={MAY}
                result={{ created: { secret: "at_pat_SECRET", token: LAPTOP } }}
            />,
        );
        await expectNoAxeViolations(made.container);
    });
});

describe("the new token page's headers", () => {
    // A just-made secret is on this page once; the back button must not bring
    // it back from a cache.
    it("are never cached", () => {
        expect(headers()).toEqual({ "Cache-Control": "no-store" });
    });
});

describe("the new token page's loader and action", () => {
    it("reads what the member may make, and none of the tokens", async () => {
        const api = mockApi((method, path) =>
            path === "/api/accounts/a1/tokens"
                ? json({ allowed: true, canManage: false, own: [LAPTOP], members: [] })
                : accountRoutes(method, path),
        );
        const data = await loader({ request: new Request("http://localhost/account/tokens/new") });
        api.restore();
        expect(data.may).toEqual({ allowed: true, canManage: false });
        expect(JSON.stringify(data)).not.toContain("Laptop");
    });

    it("makes a token and keeps its secret on the page, rather than redirecting it away", async () => {
        let body: unknown = null;
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/accounts/a1/tokens") {
                body = JSON.parse(String(init?.body));
                return json({ token: LAPTOP, secret: "at_pat_SECRET" }, 201);
            }
            return accountRoutes(method, path);
        });
        const result = await action({
            request: post({ name: "Laptop", kind: "read", expiry: "1w" }),
        });
        api.restore();
        expect(body).toEqual({ name: "Laptop", kind: "read", expiry: "1w" });
        expect(result).toEqual({ created: { secret: "at_pat_SECRET", token: LAPTOP } });
    });

    it("shows the API's reason when a token cannot be made, and the page's own words when it gives none", async () => {
        const refuse = (body: unknown) =>
            mockApi((method, path) =>
                method === "POST" && path === "/api/accounts/a1/tokens"
                    ? json(body, 400)
                    : accountRoutes(method, path),
            );
        let api = refuse({ error: "Expiry must be 1w, 2w, 1m or 6m." });
        expect(
            await action({ request: post({ name: "Laptop", kind: "read", expiry: "3w" }) }),
        ).toEqual({ error: "Expiry must be 1w, 2w, 1m or 6m." });
        api.restore();
        api = refuse({});
        expect(
            await action({ request: post({ name: "Laptop", kind: "read", expiry: "1w" }) }),
        ).toEqual({ error: "That token could not be made." });
        api.restore();
    });
});
