import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import {
    EXTENSION,
    SITE,
    accountRoutes,
    json,
    mockApi,
    projectContext,
} from "../lib/test-fixtures.ts";
import { action, ImportView, loader, type ImportItem } from "./import.tsx";
import { loader as googleCallback } from "./import-google.ts";

// The import page: an Admin of a website project picks a
// source, chooses what to import and starts it, and sees each import's
// progress; the page says what comes in and how its numbers read.

const params = { projectId: SITE.id };
const RUNNING: ImportItem = {
    id: "i1",
    source: "ga4",
    status: "running",
    label: "Blog GA4",
    hostname: null,
    from: "2021-01-01",
    to: "2024-01-31",
    progress: 40,
    error: null,
    withheld: false,
    truncated: false,
    createdAt: "2026-09-20T10:00:00.000Z",
};

function renderImport(overrides: Partial<Parameters<typeof ImportView>[0]> = {}) {
    return renderRoute(
        <ImportView
            context={projectContext(SITE)}
            imports={[]}
            google
            connecting={null}
            outcome={null}
            {...overrides}
        />,
    );
}

function post(fields: Record<string, string>): Request {
    return new Request(`http://localhost/projects/${SITE.id}/import`, {
        method: "POST",
        body: new URLSearchParams(fields),
    });
}

describe("ImportView", () => {
    it("offers the three sources, and says what comes in and how it counts", async () => {
        const { container } = renderImport();
        expect(screen.getByRole("heading", { name: "Google Analytics" })).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Plausible" })).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Fathom" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeTruthy();
        expect(screen.getByText(/funnels, journeys, retention/i)).toBeTruthy();
        expect(screen.getByText(/daily totals added up/i)).toBeTruthy();
        expect(screen.getByText(/never count toward your monthly events/i)).toBeTruthy();
        expect(screen.getByText(/counts toward your Fathom pageviews/i)).toBeTruthy();
        await expectNoAxeViolations(container);
    });

    it("says Google is not available when the server has no Google client", () => {
        renderImport({ google: false });
        expect(screen.queryByRole("button", { name: "Sign in with Google" })).toBeNull();
        expect(screen.getByText("Not available on this server yet.")).toBeTruthy();
    });

    it("says when Fathom left out the smallest rows of its busiest days", () => {
        renderImport({
            imports: [
                { ...RUNNING, source: "fathom", status: "done", progress: 100, truncated: true },
            ],
        });
        expect(screen.getByText(/Fathom answers at most 1,000 rows a day/)).toBeTruthy();
    });

    it("shows each import with its days and progress", () => {
        renderImport({
            imports: [
                RUNNING,
                {
                    ...RUNNING,
                    id: "i2",
                    source: "plausible",
                    status: "done",
                    progress: 100,
                    label: null,
                },
            ],
        });
        expect(screen.getByText("Importing, 40% done")).toBeTruthy();
        expect(screen.getByText("Imported")).toBeTruthy();
    });

    it("asks for a property, then a site when the property saw several", () => {
        renderImport({
            connecting: {
                id: "c1",
                source: "ga4",
                properties: [{ id: "11", name: "Blog GA4", account: "Blog" }],
                property: "11",
                hostnames: ["blog.example", "shop.example"],
            },
        });
        expect(screen.getByLabelText("GA4 property")).toBeTruthy();
        expect(screen.getByLabelText("Site to import")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Start the import" })).toBeTruthy();
    });

    it("offers to replace an overlapping import, keeping what was chosen", () => {
        renderImport({
            outcome: {
                overlap: {
                    source: "plausible",
                    replay: { intent: "start", importId: "c1", siteId: "SITE" },
                },
            },
        });
        expect(
            screen.getByText("These days overlap your Plausible import. Replace it?"),
        ).toBeTruthy();
        const replace = screen.getByRole("button", { name: "Replace it" });
        const form = replace.closest("form")!;
        expect(new FormData(form).get("replace")).toBe("true");
        expect(new FormData(form).get("siteId")).toBe("SITE");
    });
});

describe("loader", () => {
    it("sends anyone but an Admin of a website back to the settings", async () => {
        const reader = mockApi((method, path) => accountRoutes(method, path) ?? undefined);
        const forReader = await loader({
            request: new Request(`http://localhost/projects/${EXTENSION.id}/import`),
            params: { projectId: EXTENSION.id },
        }).catch((thrown: unknown) => thrown);
        reader.restore();
        expect(forReader).toBeInstanceOf(Response);
        expect((forReader as Response).headers.get("location")).toBe(
            `/projects/${EXTENSION.id}/settings`,
        );
    });
});

describe("action", () => {
    it("sends the person to Google with the session cookie the API set", async () => {
        const api = mockApi((method, path) => {
            if (method === "POST" && path === `/api/projects/${SITE.id}/imports/google`) {
                const response = json({
                    url: "https://accounts.google.com/o/oauth2/v2/auth?state=s",
                });
                response.headers.append("set-cookie", "session=new; Path=/; HttpOnly");
                return response;
            }
            return accountRoutes(method, path);
        });
        const result = (await action({ request: post({ intent: "google" }), params })) as Response;
        api.restore();
        expect(result.status).toBe(302);
        expect(result.headers.get("location")).toBe(
            "https://accounts.google.com/o/oauth2/v2/auth?state=s",
        );
        expect(result.headers.get("set-cookie")).toContain("session=new");
    });

    it("starts an import, and on an overlap returns what to replay", async () => {
        let body: Record<string, unknown> = {};
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === `/api/projects/${SITE.id}/imports/c1/start`) {
                body = JSON.parse(String(init?.body)) as Record<string, unknown>;
                return body.replace === true
                    ? json({ id: "c1" })
                    : json(
                          {
                              error: "These days overlap an import already there",
                              overlaps: { id: "old", source: "plausible" },
                          },
                          409,
                      );
            }
            return accountRoutes(method, path);
        });
        const refused = await action({
            request: post({
                intent: "start",
                importId: "c1",
                siteId: "SITE",
                firstDay: "2023-01-01",
            }),
            params,
        });
        expect(body).toEqual({ siteId: "SITE", firstDay: "2023-01-01" });
        expect(refused).toEqual({
            overlap: {
                source: "plausible",
                replay: { intent: "start", importId: "c1", siteId: "SITE", firstDay: "2023-01-01" },
            },
        });
        const started = (await action({
            request: post({
                intent: "start",
                importId: "c1",
                siteId: "SITE",
                firstDay: "2023-01-01",
                replace: "true",
            }),
            params,
        })) as Response;
        api.restore();
        expect(body.replace).toBe(true);
        expect(started.headers.get("location")).toBe(`/projects/${SITE.id}/import?started=1`);
    });

    it("connects Fathom and returns its sites", async () => {
        const api = mockApi((method, path) =>
            method === "POST" && path === `/api/projects/${SITE.id}/imports/fathom`
                ? json({ id: "f1", sites: [{ id: "SITE", name: "Blog" }] })
                : accountRoutes(method, path),
        );
        const result = await action({ request: post({ intent: "fathom", token: "tok" }), params });
        api.restore();
        expect(result).toEqual({
            connecting: { id: "f1", source: "fathom", sites: [{ id: "SITE", name: "Blog" }] },
        });
    });
});

describe("the Google callback page", () => {
    it("hands the code to the API and opens the import page", async () => {
        let body: Record<string, unknown> = {};
        const api = mockApi((method, path, init) => {
            if (method === "POST" && path === "/api/imports/google/callback") {
                body = JSON.parse(String(init?.body)) as Record<string, unknown>;
                return json({ projectId: SITE.id, importId: "c1" });
            }
            return undefined;
        });
        const result = (await googleCallback({
            request: new Request("http://localhost/import/google?code=abc&state=st"),
        }).catch((thrown: unknown) => thrown)) as Response;
        api.restore();
        expect(body).toEqual({ code: "abc", state: "st" });
        expect(result.headers.get("location")).toBe(`/projects/${SITE.id}/import?import=c1`);
    });

    it("returns to the import page saying Google refused", async () => {
        const api = mockApi((method, path) =>
            path === "/api/imports/google/callback"
                ? json({ error: "x", projectId: SITE.id }, 400)
                : undefined,
        );
        const result = (await googleCallback({
            request: new Request("http://localhost/import/google?error=access_denied&state=st"),
        }).catch((thrown: unknown) => thrown)) as Response;
        api.restore();
        expect(result.headers.get("location")).toBe(`/projects/${SITE.id}/import?refused=1`);
    });
});
