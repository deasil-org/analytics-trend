import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { ACCOUNT, accountRoutes, asRole, json, mockApi } from "../lib/test-fixtures.ts";
import { action, DomainsView, loader, type DomainView } from "./account-domains.tsx";

const RECORD = {
    name: "_analyticstrend.acme.test",
    value: "analyticstrend-verify=0123456789abcdef0123456789abcdef",
};
const DOMAINS: DomainView[] = [
    {
        domain: "acme.test",
        status: "unverified",
        method: null,
        dnsRecord: RECORD,
        rejectedReason: null,
        requestedAt: null,
        verifiedAt: null,
    },
    {
        domain: "acme.example",
        status: "verified",
        method: "dns",
        dnsRecord: RECORD,
        rejectedReason: null,
        requestedAt: null,
        verifiedAt: "2026-09-27T00:00:00.000Z",
    },
    {
        domain: "old.example",
        status: "rejected",
        method: null,
        dnsRecord: RECORD,
        rejectedReason: "Nobody here uses it",
        requestedAt: "2026-09-26T00:00:00.000Z",
        verifiedAt: null,
    },
];

function post(fields: Record<string, string>) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return new Request("http://localhost/account/domains", { method: "POST", body: form });
}

describe("adding a domain", () => {
    it("is a page of its own, offered to an admin from the header, with nothing to fill in here", () => {
        renderRoute(<DomainsView context={ACCOUNT} domains={DOMAINS} result={null} />);
        expect(screen.getByRole("link", { name: "Add domain" })).toHaveAttribute(
            "href",
            "/account/domains/new",
        );
        expect(screen.queryByRole("textbox")).toBeNull();
        expect(screen.queryByRole("heading", { name: "Add a domain" })).toBeNull();
    });

    it("says a domain was added once its page sends the admin back, and only for a domain that is there", async () => {
        const api = mockApi((method, path) =>
            path === "/api/accounts/a1/domains"
                ? json({ domains: DOMAINS })
                : accountRoutes(method, path),
        );
        const added = await loader({
            request: new Request("http://localhost/account/domains?added=acme.test"),
        });
        const absent = await loader({
            request: new Request("http://localhost/account/domains?added=nope.test"),
        });
        const plain = await loader({ request: new Request("http://localhost/account/domains") });
        api.restore();
        expect(added.notice).toBe("acme.test added. Publish its TXT record, or request approval.");
        expect(absent.notice).toBeNull();
        expect(plain.notice).toBeNull();
    });

    it("shows that notice as a status, until something newer is said", () => {
        const { unmount } = renderRoute(
            <DomainsView
                context={ACCOUNT}
                domains={DOMAINS}
                notice="acme.test added."
                result={null}
            />,
        );
        expect(screen.getByRole("status")).toHaveTextContent("acme.test added.");
        unmount();
        renderRoute(
            <DomainsView
                context={ACCOUNT}
                domains={DOMAINS}
                notice="acme.test added."
                result={{ notice: "Domain removed." }}
            />,
        );
        expect(screen.getByRole("status")).toHaveTextContent("Domain removed.");
    });
});

describe("DomainsView", () => {
    it("shows an unverified domain's record to publish, with Check and Request approval", () => {
        renderRoute(<DomainsView context={ACCOUNT} domains={DOMAINS} result={null} />);
        const panel = within(screen.getByRole("region", { name: "acme.test" }));
        expect(panel.getByText("Not verified yet")).toBeTruthy();
        expect(panel.getByText(RECORD.name)).toBeTruthy();
        expect(panel.getByText(RECORD.value)).toBeTruthy();
        expect(panel.getByRole("button", { name: "Check DNS" })).toBeTruthy();
        expect(panel.getByRole("button", { name: "Request approval" })).toBeTruthy();
    });

    it("links to the step-by-step DNS instructions while a domain is unverified", () => {
        renderRoute(<DomainsView context={ACCOUNT} domains={DOMAINS} result={null} />);
        const unverified = within(screen.getByRole("region", { name: "acme.test" }));
        const verified = within(screen.getByRole("region", { name: "acme.example" }));

        expect(unverified.getByRole("link", { name: "How to add a TXT record" })).toHaveAttribute(
            "href",
            "/docs/guide/organizations#verify-by-dns",
        );
        expect(verified.queryByRole("link", { name: "How to add a TXT record" })).toBeNull();
    });

    it("says how a verified domain was verified, and offers only Remove", () => {
        renderRoute(<DomainsView context={ACCOUNT} domains={DOMAINS} result={null} />);
        const panel = within(screen.getByRole("region", { name: "acme.example" }));
        expect(panel.getByText("Verified by DNS")).toBeTruthy();
        expect(panel.queryByRole("button", { name: "Check DNS" })).toBeNull();
        expect(panel.getByRole("button", { name: "Remove acme.example" })).toBeTruthy();
    });

    it("shows a rejection's reason, and still offers DNS", () => {
        renderRoute(<DomainsView context={ACCOUNT} domains={DOMAINS} result={null} />);
        const panel = within(screen.getByRole("region", { name: "old.example" }));
        expect(panel.getByText(/Nobody here uses it/)).toBeTruthy();
        expect(panel.getByRole("button", { name: "Check DNS" })).toBeTruthy();
    });

    it("tells a non-admin this is an admin's screen", () => {
        renderRoute(<DomainsView context={asRole(ACCOUNT, "write")} domains={[]} result={null} />);
        expect(screen.getByText(/only admins manage domains/i)).toBeTruthy();
        expect(screen.queryByRole("link", { name: "Add domain" })).toBeNull();
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <DomainsView context={ACCOUNT} domains={DOMAINS} result={{ notice: "x" }} />,
        );
        await expectNoAxeViolations(container);
    });
});

describe("domains action", () => {
    it("reports a check that found nothing yet in plain words", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === "/api/accounts/a1/domains/acme.test/check"
                ? json({ outcome: "not-found", domain: DOMAINS[0] })
                : accountRoutes(method, path),
        );
        const result = await action({ request: post({ intent: "check", domain: "acme.test" }) });
        api.restore();

        expect(result).toEqual({
            notice: "No matching TXT record at _analyticstrend.acme.test yet. DNS changes can take a while to appear; check again in a few minutes.",
        });
    });

    it("adds no domain: that is its own page's to send", async () => {
        const api = mockApi((method, path) => accountRoutes(method, path));
        const result = await action({ request: post({ intent: "add", domain: "acme.test" }) });
        api.restore();
        expect(result).toBeNull();
        expect(api.calls.filter((call) => call.startsWith("POST "))).toEqual([]);
    });
});
