import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { DOCS_URL } from "../lib/seo.ts";
import { ACCOUNT, accountRoutes, asRole, json, mockApi } from "../lib/test-fixtures.ts";
import {
    action,
    headers,
    loader,
    TokensView,
    type TokensData,
    type AccessToken,
} from "./account-tokens.tsx";

// Account → Access tokens: a member's own tokens and, for an
// Admin, every member's. Making one is a page of its own
// (account-token-new.test.tsx).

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
const OLD: AccessToken = {
    ...LAPTOP,
    id: "t2",
    name: "Old",
    kind: "manage",
    expiresAt: "2026-09-01T00:00:00.000Z",
    expired: true,
};
const DATA: TokensData = { allowed: true, canManage: true, own: [LAPTOP, OLD], members: [] };
const AS_WRITER = asRole(ACCOUNT, "write");
const WRITER = {
    ...AS_WRITER,
    me: { ...AS_WRITER.me, account: { ...AS_WRITER.me.account, tokensAllowed: true } },
};

function post(fields: Record<string, string>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request("http://localhost/account/tokens", { method: "POST", body: form });
}

describe("TokensView", () => {
    it("tells a member without permission who can give it, and offers no form", () => {
        renderRoute(
            <TokensView
                context={WRITER}
                data={{ allowed: false, canManage: false, own: [], members: [] }}
                result={null}
            />,
        );
        expect(
            screen.getByText("An Admin can allow you access tokens on Account → Members."),
        ).toBeTruthy();
        expect(screen.queryByRole("link", { name: "New token" })).toBeNull();
    });

    it("offers a new token on a page of its own, and nothing to fill in here", () => {
        renderRoute(<TokensView context={WRITER} data={DATA} result={null} />);
        expect(screen.getByRole("link", { name: "New token" })).toHaveAttribute(
            "href",
            "/account/tokens/new",
        );
        expect(screen.queryByRole("form")).toBeNull();
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(screen.queryByRole("radio")).toBeNull();
    });

    it("lists your tokens with their kind, end, expiry and last use, each revocable", () => {
        renderRoute(<TokensView context={WRITER} data={DATA} result={null} />);
        const table = within(screen.getByRole("grid", { name: "Your tokens" }));
        const laptop = within(table.getByRole("row", { name: /Laptop/ }));
        expect(laptop.getByText("Read reports")).toBeTruthy();
        expect(laptop.getByText("…abcd")).toBeTruthy();
        expect(laptop.getByText("Never")).toBeTruthy();
        expect(laptop.getByRole("button", { name: "Revoke Laptop" })).toBeTruthy();
        expect(
            within(table.getByRole("row", { name: /Old/ })).getByText(/Expired on/),
        ).toBeTruthy();
    });

    it("shows Connected app for a connection, and the last four for a pasted token", () => {
        const app: AccessToken = {
            ...LAPTOP,
            id: "t3",
            name: "Claude",
            source: "oauth",
            last4: "",
        };
        renderRoute(
            <TokensView context={WRITER} data={{ ...DATA, own: [LAPTOP, app] }} result={null} />,
        );
        const table = within(screen.getByRole("grid", { name: "Your tokens" }));
        const claude = within(table.getByRole("row", { name: /Claude/ }));
        expect(claude.getByText("Connected app")).toBeTruthy();
        expect(claude.queryByText("…")).toBeNull();
        // The label sits beside the name, never under the Ends column, which is
        // empty: a connection has no pasted secret to end in.
        expect(claude.getByRole("rowheader").textContent).toContain("Connected app");
        const ends = claude.getAllByRole("gridcell")[1]!;
        expect(ends.textContent).toBe("");
        expect(
            within(table.getByRole("row", { name: /Laptop/ })).getByRole("rowheader").textContent,
        ).not.toContain("Connected app");
        expect(claude.getByRole("button", { name: "Revoke Claude" })).toBeTruthy();
        expect(claude.getByText("Never")).toBeTruthy();
        expect(within(table.getByRole("row", { name: /Laptop/ })).getByText("…abcd")).toBeTruthy();
        expect(table.queryAllByText("Connected app")).toHaveLength(1);
    });

    it("shows every member's tokens to an Admin, and to nobody else", () => {
        const members = [{ ...LAPTOP, id: "t9", name: "Sam's laptop", email: "sam@acme.test" }];
        const { unmount } = renderRoute(
            <TokensView context={ACCOUNT} data={{ ...DATA, members }} result={null} />,
        );
        const theirs = within(screen.getByRole("grid", { name: "Members' tokens" }));
        expect(theirs.getByText("sam@acme.test")).toBeTruthy();
        expect(theirs.getByRole("button", { name: "Revoke Sam's laptop" })).toBeTruthy();
        unmount();

        renderRoute(<TokensView context={WRITER} data={DATA} result={null} />);
        expect(screen.queryByRole("grid", { name: "Members' tokens" })).toBeNull();
    });

    it("says where an AI client connects, with a way to copy it and the guide", () => {
        renderRoute(
            <TokensView
                context={WRITER}
                data={DATA}
                result={null}
                mcpUrl="https://analyticstrend.com/mcp"
            />,
        );
        const panel = within(screen.getByRole("region", { name: "Connect an AI client" }));
        expect(panel.getByText("https://analyticstrend.com/mcp")).toBeTruthy();
        expect(panel.getByRole("button", { name: "Copy address" })).toBeTruthy();
        expect(panel.getByRole("link", { name: "Connect an AI assistant" })).toHaveAttribute(
            "href",
            `${DOCS_URL}guide/connect-ai`,
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <TokensView context={ACCOUNT} data={DATA} result={null} />,
        );
        await expectNoAxeViolations(container);
    });
});

describe("the access tokens page's headers", () => {
    // A just-made secret is on this page once; the back button must not bring
    // it back from a cache.
    it("are never cached", () => {
        expect(headers()).toEqual({ "Cache-Control": "no-store" });
    });
});

describe("the access tokens loader and action", () => {
    it("gives the page its own MCP address", async () => {
        const api = mockApi((method, path) =>
            path.endsWith("/tokens") ? json(DATA) : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("https://analyticstrend.com/account/tokens"),
        });
        api.restore();
        expect(data.mcpUrl).toBe("https://analyticstrend.com/mcp");
    });

    it("reads the tokens of the current account, which never carry a secret", async () => {
        const api = mockApi((method, path) =>
            path === "/api/accounts/a1/tokens" ? json(DATA) : accountRoutes(method, path),
        );
        const data = await loader({ request: new Request("http://localhost/account/tokens") });
        api.restore();
        expect(data.data).toEqual(DATA);
        expect(JSON.stringify(data)).not.toContain("secret");
    });

    it("makes no token: that is its own page's to send", async () => {
        const api = mockApi((method, path) => accountRoutes(method, path));
        const result = await action({
            request: post({ intent: "create", name: "Laptop", kind: "read", expiry: "1w" }),
        });
        api.restore();
        expect(result).toBeNull();
        expect(api.calls.filter((call) => call.startsWith("POST "))).toEqual([]);
    });

    it("revokes a token and comes back to the page", async () => {
        let deleted = "";
        const api = mockApi((method, path) => {
            if (method === "DELETE") {
                deleted = path;
                return new Response(null, { status: 204 });
            }
            return accountRoutes(method, path);
        });
        const result = (await action({
            request: post({ intent: "revoke", tokenId: "t1" }),
        })) as Response;
        api.restore();
        expect(deleted).toBe("/api/accounts/a1/tokens/t1");
        expect(result.headers.get("location")).toBe("/account/tokens");
    });
});
