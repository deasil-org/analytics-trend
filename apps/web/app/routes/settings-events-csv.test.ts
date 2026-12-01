import { describe, expect, it } from "vitest";
import { accountRoutes, mockApi } from "../lib/test-fixtures.ts";
import { loader } from "./settings.events.csv.ts";

// The raw events download: the API's stream and its
// headers, passed through to the browser as they are.

describe("settings/events.csv", () => {
    it("passes the API's file through, with its headers", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/p-site/export/events.csv?range=30"
                ? new Response("\uFEFFtime,event\r\n", {
                      headers: {
                          "content-type": "text/csv; charset=utf-8",
                          "content-disposition": 'attachment; filename="my-site-events.csv"',
                          "cache-control": "no-store",
                      },
                  })
                : accountRoutes(method, path),
        );
        const response = await loader({
            request: new Request("http://localhost/projects/p-site/settings/events.csv?range=30"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(response.status).toBe(200);
        expect(response.headers.get("content-disposition")).toBe(
            'attachment; filename="my-site-events.csv"',
        );
        expect(response.headers.get("content-type")).toBe("text/csv; charset=utf-8");
        expect(await response.text()).toContain("time,event");
    });

    it("asks for 90 days when no range is given, and passes a refusal through", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects/p-site/export/events.csv?range=90"
                ? new Response(JSON.stringify({ error: "An export is already running." }), {
                      status: 409,
                      headers: { "content-type": "application/json" },
                  })
                : accountRoutes(method, path),
        );
        const response = await loader({
            request: new Request("http://localhost/projects/p-site/settings/events.csv"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(response.status).toBe(409);
        expect(await response.text()).toBe("An export is already running.");
    });
});
