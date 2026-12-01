import { describe, expect, it } from "vitest";
import { apiJson, ensureOk } from "./api.ts";
import { loadAccountContext, loadProjectContext } from "./dashboard.server.ts";
import { accountRoutes, json, mockApi, SITE } from "./test-fixtures.ts";

describe("loadAccountContext", () => {
    it("sends someone in no account to create one", async () => {
        const api = mockApi((method, path) => {
            if (path === "/api/me") {
                return json({
                    userId: "u1",
                    email: "x@acme.test",
                    isOperator: false,
                    account: null,
                    accounts: [],
                });
            }
            if (path === "/api/projects/summary")
                return json({ error: "You're not in any account" }, 409);
            return undefined;
        });
        const thrown = await loadAccountContext(new Request("http://localhost/projects")).catch(
            (error: unknown) => error,
        );
        api.restore();

        expect((thrown as Response).status).toBe(302);
        expect((thrown as Response).headers.get("location")).toBe("/accounts/new");
    });
});

describe("loadProjectContext", () => {
    it("switches to the project's account and reloads when the project is in another of yours", async () => {
        const api = mockApi((method, path) => {
            if (method === "POST" && path === "/api/session/account") {
                return new Response(null, {
                    status: 204,
                    headers: { "set-cookie": "analyticstrend_session=switched" },
                });
            }
            return accountRoutes(method, path);
        });
        const thrown = await loadProjectContext(
            new Request("http://localhost/projects/p-other/events?range=7"),
            "p-other",
        ).catch((error: unknown) => error);
        api.restore();

        expect((thrown as Response).status).toBe(302);
        expect((thrown as Response).headers.get("location")).toBe(
            "/projects/p-other/events?range=7",
        );
        expect((thrown as Response).headers.get("set-cookie")).toContain("switched");
    });

    it("is a 404 when the project is in none of your accounts", async () => {
        // The switch POST falls through the router to a 404.
        const api = mockApi(accountRoutes);
        const thrown = await loadProjectContext(
            new Request("http://localhost/projects/p-nope"),
            "p-nope",
        ).catch((error: unknown) => error);
        api.restore();

        expect((thrown as Response).status).toBe(404);
    });

    it("finds a project in the current account without switching", async () => {
        const api = mockApi(accountRoutes);
        const context = await loadProjectContext(
            new Request("http://localhost/projects/p-site"),
            SITE.id,
        );
        api.restore();

        expect(context.project.id).toBe(SITE.id);
        expect(api.calls.some((call) => call.startsWith("POST"))).toBe(false);
    });
});

describe("the demo", () => {
    const DEMO = { ...SITE, id: "p-demo", name: "Recipe Box" };
    const demoRoutes = (signedIn: boolean) => (method: string, path: string) => {
        if (path === "/api/demo/projects") return json({ projects: [DEMO] });
        if (!signedIn && (path === "/api/me" || path === "/api/projects/summary"))
            return json({ error: "Not signed in" }, 401);
        return accountRoutes(method, path);
    };

    it("opens a demo project for someone signed out, reading the demo routes", async () => {
        const api = mockApi(demoRoutes(false));
        const context = await loadProjectContext(
            new Request("http://localhost/projects/p-demo"),
            "p-demo",
        );
        api.restore();
        expect(context).toMatchObject({
            demo: true,
            apiBase: "/api/demo/projects/p-demo",
            project: { id: "p-demo" },
            projects: [DEMO],
        });
        expect(context.me.account.role).toBe("read");
    });

    it("opens a demo project for a signed-in member too, without switching their account", async () => {
        const api = mockApi(demoRoutes(true));
        const context = await loadProjectContext(
            new Request("http://localhost/projects/p-demo"),
            "p-demo",
        );
        api.restore();
        expect(context.demo).toBe(true);
        expect(api.calls.some((call) => call.startsWith("POST"))).toBe(false);
    });

    it("still sends someone signed out to sign in for a project that is not a demo", async () => {
        const api = mockApi(demoRoutes(false));
        const thrown = await loadProjectContext(
            new Request("http://localhost/projects/p-site"),
            "p-site",
        ).catch((error: unknown) => error);
        api.restore();
        expect((thrown as Response).headers.get("location")).toBe("/login");
    });

    it("reads a member's own project through the member routes", async () => {
        const api = mockApi(accountRoutes);
        const context = await loadProjectContext(
            new Request("http://localhost/projects/p-site"),
            SITE.id,
        );
        api.restore();
        expect(context.apiBase).toBe("/api/projects/p-site");
        expect(context.demo).toBeUndefined();
    });

    // The demo's limits are asked at the door, before a request reaches a
    // loader (demo-door.server.ts). Asked here, a refusal came after three API
    // calls and before a rendered error page, and on 2026-11-13 the refusals
    // took the site down.
    it("does not count: the door does", async () => {
        const hops = process.env.TRUST_PROXY_HOPS;
        process.env.TRUST_PROXY_HOPS = "1";
        const api = mockApi(demoRoutes(false));

        for (let page = 0; page < 300; page++) {
            const request = new Request("http://localhost/projects/p-demo", {
                headers: { "x-forwarded-for": "203.0.113.50" },
            });
            const context = await loadProjectContext(request, "p-demo");
            expect(context.demo).toBe(true);
        }
        api.restore();
        process.env.TRUST_PROXY_HOPS = hops;
    });

    it("says the demo is busy when the API does, rather than sending anyone to sign in", async () => {
        const api = mockApi((method, path) =>
            path === "/api/demo/projects"
                ? json({ error: "The demo is busy" }, 503)
                : demoRoutes(false)(method, path),
        );
        const thrown = await loadProjectContext(
            new Request("http://localhost/projects/p-demo"),
            "p-demo",
        ).catch((error: unknown) => error);
        api.restore();

        expect((thrown as Response).status).toBe(503);
        expect((thrown as Response).headers.get("retry-after")).toBe("30");
    });
});

describe("apiJson", () => {
    it("passes a busy API on as a 503, so a report under load is not a server error", async () => {
        const api = mockApi(() => json({ error: "The demo is busy" }, 503));
        const thrown = await apiJson("/api/demo/projects/p-demo/pages?range=7").catch(
            (error: unknown) => error,
        );
        api.restore();

        expect(thrown).toBeInstanceOf(Response);
        expect((thrown as Response).status).toBe(503);
        expect((thrown as Response).headers.get("retry-after")).toBe("30");
    });
});

describe("ensureOk", () => {
    const thrownBy = (run: () => void): unknown => {
        try {
            run();
        } catch (error) {
            return error;
        }
        return undefined;
    };

    it("passes a busy answer on as a 503 with its retry-after", () => {
        const thrown = thrownBy(() =>
            ensureOk("Goals", json({}, 200), json({ error: "The demo is busy" }, 503)),
        );
        expect(thrown).toBeInstanceOf(Response);
        expect((thrown as Response).status).toBe(503);
        expect((thrown as Response).headers.get("retry-after")).toBe("30");
    });

    it("fails with every status otherwise", () => {
        const thrown = thrownBy(() => ensureOk("Goals", json({}, 500), null));
        expect(thrown).toBeInstanceOf(Error);
        expect((thrown as Error).message).toBe("Goals responded 500/-");
    });

    it("does nothing when every answer is ok", () => {
        expect(thrownBy(() => ensureOk("Goals", json({}, 200), undefined))).toBeUndefined();
    });
});
