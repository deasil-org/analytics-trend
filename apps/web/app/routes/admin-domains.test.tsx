import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNotFoundToNonOperators, OPERATOR, post } from "../lib/admin-test-fixtures.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { openMenu } from "../lib/menus.ts";
import { renderRecording, renderRoute } from "../lib/render.tsx";
import { accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";
import { action, DomainRequestsView, loader, type DomainRequest } from "./admin-domains.tsx";
import {
    action as declineAction,
    DeclineDomainView,
    loader as declineLoader,
} from "./admin-domain-decline.tsx";

const REQUEST: DomainRequest = {
    accountId: "a1",
    accountName: "Acme",
    domain: "acme.test",
    requestedByEmail: "founder@acme.test",
    requestedAt: "2026-09-27T10:00:00.000Z",
    members: 3,
    membersAtDomain: 2,
};

const element = (requests: DomainRequest[] = [REQUEST]) => (
    <DomainRequestsView context={OPERATOR} requests={requests} notice={null} />
);
const renderView = (requests: DomainRequest[] = [REQUEST]) => renderRoute(element(requests));

describe("DomainRequestsView", () => {
    it("lists each request with who asked and how many members are already there", () => {
        renderView();
        const row = within(screen.getByRole("grid", { name: /domain requests/i })).getByRole(
            "row",
            { name: /acme\.test/ },
        );
        expect(within(row).getByText("founder@acme.test")).toBeTruthy();
        expect(within(row).getByText("2 of 3")).toBeTruthy();
    });

    it("keeps the decision in each request's menu, with nothing to type in the row", async () => {
        const user = userEvent.setup();
        renderView();
        expect(screen.queryByRole("textbox")).toBeNull();
        const { menu, items } = await openMenu(user, "acme.test");
        expect(items).toEqual(["Approve", "Decline"]);
        expect(menu.getByRole("menuitem", { name: "Decline" })).toHaveAttribute(
            "href",
            "/admin/domains/a1/decline?domain=acme.test",
        );
    });

    it("approves from the menu at once", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(element(), { path: "/admin/domains" });
        await user.click(
            (await openMenu(user, "acme.test")).menu.getByRole("menuitem", { name: "Approve" }),
        );
        await waitFor(() =>
            expect(sent).toEqual([{ intent: "approve", accountId: "a1", domain: "acme.test" }]),
        );
    });

    it("says so when nothing is waiting", () => {
        renderView([]);
        expect(screen.getByText("Nothing waiting.")).toBeTruthy();
    });

    it("is marked in the operator menu", () => {
        renderView();
        expect(screen.getByRole("link", { name: /^Domain requests/ })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderView();
        await expectNoAxeViolations(container);
    });
});

describe("the domain requests action", () => {
    it("approves a request", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/domains/a1/acme.test/approve"
                ? json({ ok: true })
                : undefined,
        );
        const result = await action({
            request: post("/admin/domains", {
                intent: "approve",
                accountId: "a1",
                domain: "acme.test",
            }),
        });
        api.restore();
        expect(result).toEqual({ notice: { text: "acme.test approved." } });
    });
});

describe("the domain requests loader", () => {
    it("is a 404 to anyone but an operator", async () => {
        await expectNotFoundToNonOperators(loader, "http://localhost/admin/domains");
    });

    it("says a request was declined when the page that declines it sends the operator back", async () => {
        const api = mockApi((method, path) =>
            path === "/api/admin/domains" ? json({ requests: [] }) : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/admin/domains?declined=acme.test"),
        });
        api.restore();
        expect(data.notice).toEqual({ text: "acme.test declined." });
    });
});

describe("the page that declines a domain request", () => {
    it("names the request, the way back, and asks for the reason the admin will read", () => {
        renderRoute(<DeclineDomainView context={OPERATOR} request={REQUEST} />);
        expect(screen.getByRole("heading", { level: 1, name: "Decline acme.test" })).toBeTruthy();
        expect(
            screen.getByText(
                /Asked for by Acme, from founder@acme\.test\. 2 of its 3 members are at the domain\./,
            ),
        ).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to domain requests" })).toHaveAttribute(
            "href",
            "/admin/domains",
        );
        const reason = screen.getByRole("textbox", { name: "Reason" });
        expect(reason).toBeRequired();
        expect(reason).toHaveAttribute("maxlength", "200");
        expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/admin/domains",
        );
    });

    it("sends the reason", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(<DeclineDomainView context={OPERATOR} request={REQUEST} />, {
            path: "/admin/domains/a1/decline?domain=acme.test",
        });
        await user.type(screen.getByRole("textbox", { name: "Reason" }), "Not your domain");
        await user.click(screen.getByRole("button", { name: "Decline request" }));
        await waitFor(() => expect(sent).toEqual([{ reason: "Not your domain" }]));
    });

    it("has no accessibility violations, with a refusal shown", async () => {
        const { container } = renderRoute(
            <DeclineDomainView
                context={OPERATOR}
                request={REQUEST}
                error="Give a reason the admin will see"
            />,
        );
        expect(screen.getByRole("alert")).toHaveTextContent("Give a reason the admin will see");
        await expectNoAxeViolations(container);
    });

    it("declines the request in the address with the reason, then goes back with word of it", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/domains/a1/acme.test/reject"
                ? json({ ok: true })
                : undefined,
        );
        const result = (await declineAction({
            request: post("/admin/domains/a1/decline?domain=acme.test", { reason: "Not yours" }),
            params: { accountId: "a1" },
        })) as Response;
        api.restore();
        expect(api.calls).toContain("POST /api/admin/domains/a1/acme.test/reject");
        expect(result.headers.get("location")).toBe("/admin/domains?declined=acme.test");
    });

    it("gives the API's reason when it refuses", async () => {
        const api = mockApi(() =>
            json({ error: "Give a reason the admin will see, up to 200 characters" }, 400),
        );
        const result = await declineAction({
            request: post("/admin/domains/a1/decline?domain=acme.test", { reason: " " }),
            params: { accountId: "a1" },
        });
        api.restore();
        expect(result).toEqual({ error: "Give a reason the admin will see, up to 200 characters" });
    });

    it("is a 404 once the request is no longer waiting, and to anyone but an operator", async () => {
        const api = mockApi((method, path) =>
            path === "/api/admin/domains" ? json({ requests: [] }) : accountRoutes(method, path),
        );
        const thrown = await declineLoader({
            request: new Request("http://localhost/admin/domains/a1/decline?domain=acme.test"),
            params: { accountId: "a1" },
        }).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).status).toBe(404);
        await expectNotFoundToNonOperators(
            declineLoader,
            "http://localhost/admin/domains/a1/decline?domain=acme.test",
            { accountId: "a1" },
        );
    });
});
