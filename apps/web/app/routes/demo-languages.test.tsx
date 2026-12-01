import { screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { englishLeft } from "../i18n/english-left.ts";
import { loader as rootLoader } from "../root.tsx";
import { LanguageSelect } from "../components/language-select.tsx";
import { loadProjectContext } from "../lib/dashboard.server.ts";
import { mockOverview } from "../lib/mocks/overview.ts";
import { renderRoute } from "../lib/render.tsx";
import { privateMeta } from "../lib/seo.ts";
import routes from "../routes.ts";
import { loader as demoLoader } from "./demo.tsx";
import { OverviewView } from "./overview.tsx";

// The live demo in every language: /fr/demo opens the
// demo's dashboard in French, its links stay in French, and a real project
// under a language prefix goes back to its own address, because a signed-in
// dashboard follows its login. The demo stays out of the sitemap and every
// hreflang set, and its rate limit counts every language together.

const DEMO = {
    id: "demo-web",
    name: "Demo site",
    kind: "web",
    createdAt: "2026-01-01T00:00:00.000Z",
    lastEventAt: "2026-09-21T11:00:00.000Z",
};

function api(signedIn = false) {
    return vi.fn(async (input: string | URL | Request) => {
        const path = new URL(String(input)).pathname;
        if (path === "/api/demo/projects")
            return new Response(JSON.stringify({ projects: [DEMO] }), { status: 200 });
        if (!signedIn) return new Response("{}", { status: 401 });
        if (path === "/api/me") {
            return new Response(
                JSON.stringify({
                    userId: "u1",
                    email: "a@b.test",
                    isOperator: false,
                    locale: "en",
                    account: { id: "a1", name: "Acme", role: "admin" },
                    accounts: [],
                    pendingDomains: null,
                    emailConfirmed: true,
                }),
                { status: 200 },
            );
        }
        if (path === "/api/projects/summary")
            return new Response(JSON.stringify({ projects: [{ ...DEMO, id: "p-real" }] }), {
                status: 200,
            });
        return new Response("{}", { status: 404 });
    });
}

const request = (path: string, address = "203.0.113.9") =>
    new Request(`http://localhost${path}`, { headers: { "x-forwarded-for": address } });

beforeEach(() => vi.stubEnv("TRUST_PROXY_HOPS", "1"));
afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe("the demo under a language", () => {
    it("has its addresses in every language", () => {
        const paths = JSON.stringify(routes);
        for (const locale of ["fr", "es", "pt", "de"]) {
            expect(paths).toContain(`"${locale}/demo"`);
            expect(paths).toContain(`"${locale}/projects/:projectId/pages"`);
        }
    });

    it("opens the demo's first website in the same language", async () => {
        vi.stubGlobal("fetch", api());
        const response = (await demoLoader({ request: request("/fr/demo") })) as Response;
        expect(response.headers.get("location")).toBe("/fr/projects/demo-web");
    });

    it("is written in the address's language", async () => {
        vi.stubGlobal("fetch", api());
        const context = await loadProjectContext(
            request("/de/projects/demo-web", "203.0.113.10"),
            "demo-web",
        );
        expect(context.demo).toBe(true);
        expect(context.me.locale).toBe("de");
    });

    it("sends a real project back to its own address, query kept", async () => {
        vi.stubGlobal("fetch", api(true));
        await expect(
            loadProjectContext(request("/fr/projects/p-real/pages?range=7"), "p-real"),
        ).rejects.toMatchObject({
            status: 302,
            headers: expect.objectContaining({}),
        });
        try {
            await loadProjectContext(request("/fr/projects/p-real/pages?range=7"), "p-real");
        } catch (thrown) {
            expect((thrown as Response).headers.get("location")).toBe(
                "/projects/p-real/pages?range=7",
            );
        }
    });

    it("is never indexed", () => {
        expect(privateMeta("x")).toContainEqual({ name: "robots", content: "noindex, nofollow" });
    });
});

// The demo's English screens, signed out, are nobody's login's: their
// language is their address's, so the switcher opens the same screen in the
// language chosen rather than asking a login that is not there.
describe("the demo's language switcher, signed out", () => {
    it("opens the same demo screen in each language", async () => {
        vi.stubGlobal("fetch", api());
        const root = await rootLoader({ request: request("/projects/demo-web/pages?range=7") });
        expect(root.source).toBe("url");
        renderRoute(<LanguageSelect placement="sidebar" />, {
            path: "/projects/demo-web/pages?range=7",
            locale: root.locale,
            source: root.source,
        });
        await userEvent.click(screen.getByRole("button", { name: "Language: English" }));
        const items = within(await screen.findByRole("menu")).getAllByRole("menuitem");
        expect(items.map((item) => item.getAttribute("href"))).toEqual([
            "/projects/demo-web/pages?range=7",
            "/fr/projects/demo-web/pages?range=7",
            "/es/projects/demo-web/pages?range=7",
            "/pt/projects/demo-web/pages?range=7",
            "/de/projects/demo-web/pages?range=7",
        ]);
    });
});

describe("the demo's Overview in French", () => {
    it("keeps its links in French and its words in French", async () => {
        const props = mockOverview("many");
        const { container } = renderRoute(
            <OverviewView
                {...props}
                context={{
                    ...props.context,
                    demo: true,
                    me: { ...props.context.me, locale: "fr" },
                }}
            />,
            {
                locale: "fr",
                path: `/fr/projects/${props.context.project.id}`,
                source: "url",
            },
        );
        await waitFor(() =>
            expect(container.querySelectorAll('a[href^="/projects/"]').length).toBe(0),
        );
        expect(container.querySelectorAll('a[href^="/fr/projects/"]').length).toBeGreaterThan(0);
        expect(englishLeft(container, "fr", ["reports", "dashboard"])).toEqual([]);
    });

    // The links moved into French are the screens', never the switcher's: its
    // English item is the way back to the English demo.
    it("still offers the English demo in its language switcher", async () => {
        const props = mockOverview("many");
        const id = props.context.project.id;
        renderRoute(
            <OverviewView
                {...props}
                context={{
                    ...props.context,
                    demo: true,
                    me: { ...props.context.me, locale: "fr" },
                }}
            />,
            {
                locale: "fr",
                path: `/fr/projects/${id}`,
                source: "url",
            },
        );
        const [switcher] = screen.getAllByRole("button", { name: /^Langue.*Français$/ });
        await userEvent.click(switcher!);
        const items = within(await screen.findByRole("menu")).getAllByRole("menuitem");
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(items.map((item) => item.getAttribute("href"))).toEqual([
            `/projects/${id}`,
            `/fr/projects/${id}`,
            `/es/projects/${id}`,
            `/pt/projects/${id}`,
            `/de/projects/${id}`,
        ]);
    });
});
