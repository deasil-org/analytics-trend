import { describe, expect, it } from "vitest";
import { json, mockApi, APP, EXTENSION, SITE } from "../lib/test-fixtures.ts";
import { loader } from "./demo.tsx";

// analyticstrend.com/demo opens the demo's website.

describe("/demo", () => {
    it("opens the demo's website", async () => {
        const api = mockApi((_method, path) =>
            path === "/api/demo/projects"
                ? json({
                      projects: [
                          { ...APP, id: "p-app" },
                          { ...EXTENSION, id: "p-ext" },
                          { ...SITE, id: "p-web" },
                      ],
                  })
                : undefined,
        );
        const response = (await loader({
            request: new Request("http://localhost/demo"),
        })) as Response;
        api.restore();
        expect(response.status).toBe(302);
        expect(response.headers.get("location")).toBe("/projects/p-web");
    });

    it("is a 404 when the demo has not been set up", async () => {
        const api = mockApi(() => json({ projects: [] }));
        const thrown = await loader({ request: new Request("http://localhost/demo") }).catch(
            (error: unknown) => error,
        );
        api.restore();
        expect((thrown as Response).status).toBe(404);
    });

    // The demo is there and cannot be shown just now, which is not "not found":
    // that tells a person the demo is gone, and a search engine to forget it.
    it("says the demo is busy when the API does, and when to come back", async () => {
        const api = mockApi(
            () =>
                new Response("The demo is busy", { status: 503, headers: { "retry-after": "12" } }),
        );
        const thrown = await loader({ request: new Request("http://localhost/demo") }).catch(
            (error: unknown) => error,
        );
        api.restore();
        expect((thrown as Response).status).toBe(503);
        expect((thrown as Response).headers.get("retry-after")).toBe("12");
    });

    it.each([
        [
            "does not answer",
            () => {
                throw new Error("connect ECONNREFUSED");
            },
        ],
        ["fails", () => json({ error: "Internal Server Error" }, 500)],
    ])("says the demo is busy when the API %s", async (_what, answer) => {
        const api = mockApi(answer);
        const thrown = await loader({ request: new Request("http://localhost/demo") }).catch(
            (error: unknown) => error,
        );
        api.restore();
        expect((thrown as Response).status).toBe(503);
        expect((thrown as Response).headers.get("retry-after")).toBe("30");
    });
});
