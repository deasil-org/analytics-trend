import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNotFoundToNonOperators, OPERATOR, post } from "../lib/admin-test-fixtures.ts";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRecording, renderRoute } from "../lib/render.tsx";
import { accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";
import { action, loader, ProtectedDomainsView } from "./admin-protected-domains.tsx";
import {
    action as protectAction,
    loader as protectLoader,
    ProtectDomainView,
} from "./admin-protected-domain-new.tsx";

function renderView(overrides: Partial<Parameters<typeof ProtectedDomainsView>[0]> = {}) {
    return renderRoute(
        <ProtectedDomainsView
            context={OPERATOR}
            protectedDomains={["gmail.com"]}
            notice={null}
            {...overrides}
        />,
    );
}

const CLAIMS = {
    domain: "mail.example",
    claims: [{ accountName: "Acme", domain: "team.mail.example", status: "verified" }],
};

describe("ProtectedDomainsView", () => {
    it("lists protected domains with a way to remove each, and sends the operator to a page of its own to add one", () => {
        renderView();
        expect(screen.getByRole("button", { name: "Remove gmail.com" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Protect a domain" })).toHaveAttribute(
            "href",
            "/admin/protected-domains/new",
        );
        expect(screen.queryByRole("textbox")).toBeNull();
    });

    it("says a domain was protected, and how many claims that rejected", () => {
        renderView({ notice: { text: "mail.example is protected; 1 claim(s) rejected." } });
        expect(screen.getByRole("status")).toHaveTextContent(
            "mail.example is protected; 1 claim(s) rejected.",
        );
    });

    it("is marked in the operator menu", () => {
        renderView();
        expect(screen.getByRole("link", { name: "Protected domains" })).toHaveAttribute(
            "aria-current",
            "page",
        );
    });

    it("has no accessibility violations", async () => {
        const { container } = renderView();
        await expectNoAxeViolations(container);
    });
});

describe("the protected domains action", () => {
    it("removes a domain and says so", async () => {
        const api = mockApi((method, path) =>
            method === "DELETE" && path === "/api/admin/protected-domains/gmail.com"
                ? json({ ok: true })
                : undefined,
        );
        const result = await action({
            request: post("/admin/protected-domains", { intent: "unprotect", domain: "gmail.com" }),
        });
        api.restore();
        expect(result).toEqual({ notice: { text: "gmail.com is no longer protected." } });
    });
});

describe("the protected domains loader", () => {
    it("is a 404 to anyone but an operator", async () => {
        await expectNotFoundToNonOperators(loader, "http://localhost/admin/protected-domains");
    });

    it("says what the page that protects one sent back with", async () => {
        const api = mockApi((method, path) =>
            path === "/api/admin/protected-domains"
                ? json({ domains: ["gmail.com", "mail.example"] })
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request(
                "http://localhost/admin/protected-domains?protected=mail.example&rejected=1",
            ),
        });
        api.restore();
        expect(data.notice).toEqual({ text: "mail.example is protected; 1 claim(s) rejected." });
    });
});

describe("the page that protects a domain", () => {
    it("asks for the domain, with the way back and Cancel", () => {
        renderRoute(<ProtectDomainView context={OPERATOR} result={null} />);
        expect(screen.getByRole("heading", { level: 1, name: "Protect a domain" })).toBeTruthy();
        expect(screen.getByRole("link", { name: "Back to protected domains" })).toHaveAttribute(
            "href",
            "/admin/protected-domains",
        );
        expect(screen.getByRole("textbox", { name: "Domain" })).toBeRequired();
        expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
            "href",
            "/admin/protected-domains",
        );
    });

    it("names the claims a new protected domain would reject, and asks to confirm", async () => {
        const user = userEvent.setup();
        const sent = renderRecording(
            <ProtectDomainView context={OPERATOR} result={{ pendingClaims: CLAIMS }} />,
            { path: "/admin/protected-domains/new" },
        );
        const question = within(screen.getByRole("alert"));
        expect(question.getByText("Acme: team.mail.example (verified)")).toBeTruthy();
        expect(screen.getByRole("textbox", { name: "Domain" })).toHaveValue("mail.example");
        await user.click(question.getByRole("button", { name: "Protect anyway" }));
        await waitFor(() => expect(sent).toEqual([{ domain: "mail.example", confirm: "yes" }]));
    });

    it("has no accessibility violations with pending claims", async () => {
        const { container } = renderRoute(
            <ProtectDomainView context={OPERATOR} result={{ pendingClaims: CLAIMS }} />,
        );
        await expectNoAxeViolations(container);
    });

    it("turns a protect refused over existing claims into a question", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/protected-domains"
                ? json({ error: "1 account has claimed mail.example.", claims: CLAIMS.claims }, 409)
                : undefined,
        );
        const result = await protectAction({
            request: post("/admin/protected-domains/new", { domain: "mail.example" }),
        });
        api.restore();
        expect(result).toEqual({
            error: "1 account has claimed mail.example.",
            pendingClaims: CLAIMS,
        });
    });

    it("goes back to the list once protected, saying how many claims it rejected", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/admin/protected-domains"
                ? json({ ok: true, domain: "mail.example", rejectedClaims: 1 })
                : undefined,
        );
        const result = (await protectAction({
            request: post("/admin/protected-domains/new", {
                domain: "mail.example",
                confirm: "yes",
            }),
        })) as Response;
        api.restore();
        expect(result.headers.get("location")).toBe(
            "/admin/protected-domains?protected=mail.example&rejected=1",
        );
    });

    it("is a 404 to anyone but an operator", async () => {
        await expectNotFoundToNonOperators(
            protectLoader,
            "http://localhost/admin/protected-domains/new",
        );
    });
});
