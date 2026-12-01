// @vitest-environment node
import { createRequestHandler, type ServerBuild } from "react-router";
import { describe, expect, it, vi } from "vitest";
import * as entry from "../entry.server.tsx";
import * as root from "../root.tsx";
import routes from "../routes.ts";
import * as notFound from "../routes/not-found.tsx";
import { LOCALES } from "./locales.ts";
import { DEMO_SCREENS, LOCALIZED_PATHS, LOCALIZED_ROUTES, hasAlternates } from "./public-routes.ts";

const translated = LOCALES.filter((locale) => locale !== "en");
const pathOf = (entry: { index?: boolean; path?: string }) =>
    entry.index ? "/" : `/${entry.path}`;

describe("the routes in every language", () => {
    it("are the English public pages, under each language's prefix, from the same modules", () => {
        for (const { path, file } of LOCALIZED_ROUTES) {
            const english = routes.find((entry) => pathOf(entry) === (path ? `/${path}` : "/"));
            expect(english?.file, path).toBe(file);
            for (const locale of translated) {
                const copy = routes.find(
                    (entry) => entry.path === (path ? `${locale}/${path}` : locale),
                );
                expect(copy?.file, `${locale}/${path}`).toBe(file);
            }
        }
    });

    // The dashboard is behind a session and follows the login's language, not
    // its address. Only the demo's screens are under a
    // language, and their loader sends a real project back to its own address.
    it("never put the dashboard under a language, but for the demo's screens", () => {
        const demo = new Set<string>(DEMO_SCREENS);
        const prefixed = routes.filter((entry) => /^(fr|es|pt|de)(\/|$)/.test(entry.path ?? ""));
        for (const entry of prefixed) {
            if (demo.has(entry.path!.slice(3))) continue;
            expect(entry.path).not.toMatch(
                /^\w\w\/(projects|account|accounts|admin|switch-account)/,
            );
        }
    });

    it("answer an address no page has with a 404 in that language", () => {
        for (const locale of translated) {
            expect(routes.find((entry) => entry.path === `${locale}/*`)?.file).toBe(
                "routes/not-found.tsx",
            );
        }
    });

    it("know which paths have a page in every language", () => {
        expect(LOCALIZED_PATHS).toContain("/");
        expect(LOCALIZED_PATHS).toContain("/pricing");
        expect(hasAlternates("/pricing")).toBe(true);
        expect(hasAlternates("/two-factor-reset/abc123")).toBe(true);
        expect(hasAlternates("/projects/abc")).toBe(false);
        expect(hasAlternates("/demo")).toBe(false);
    });

    // The API puts an email's link to a public page under the recipient's
    // language (its i18n/links.ts); each of those pages has to exist in every
    // language here. Loaded by a computed path, as the API loads the web's
    // scanner, so neither app's build compiles the other.
    it("have every public page an email links to", async () => {
        const links = new URL("../../../api/src/i18n/links.ts", import.meta.url).href;
        const { EMAIL_PUBLIC_PATHS } = (await import(/* @vite-ignore */ links)) as {
            EMAIL_PUBLIC_PATHS: readonly string[];
        };
        expect(EMAIL_PUBLIC_PATHS.length).toBeGreaterThan(0);
        for (const path of EMAIL_PUBLIC_PATHS) {
            const concrete = path.endsWith("/") ? `${path}x` : path;
            expect(hasAlternates(concrete), concrete).toBe(true);
        }
    });
});

// A real document through React Router's request handler, as
// entry.server.test.tsx renders one, so <html lang> is what a crawler gets.
const assets = {
    hasAction: false,
    hasLoader: true,
    hasClientAction: false,
    hasClientLoader: false,
    hasClientMiddleware: false,
    hasErrorBoundary: false,
    imports: [],
    css: [],
};
const page = { default: () => <p>Page</p> };

function handler(path: string, module: object = page) {
    const build = {
        entry: { module: entry },
        routes: {
            root: { id: "root", path: "", module: root },
            page: { id: "page", parentId: "root", path, module },
        },
        assets: {
            entry: { module: "/assets/entry.js", imports: [] },
            routes: {
                root: {
                    id: "root",
                    path: "",
                    module: "/assets/root.js",
                    ...assets,
                    hasErrorBoundary: true,
                },
                page: { id: "page", parentId: "root", path, module: "/assets/page.js", ...assets },
            },
            url: "/assets/manifest.js",
            version: "test",
        },
        publicPath: "/",
        assetsBuildDirectory: "build/client",
        future: {},
        ssr: true,
        isSpaMode: false,
        prerender: [],
        routeDiscovery: { mode: "initial", manifestPath: "/__manifest" },
    } as unknown as ServerBuild;
    return createRequestHandler(build, "test");
}

describe("the document's language", () => {
    it("is the address's language", async () => {
        const html = await (
            await handler("fr/pricing")(new Request("https://analyticstrend.com/fr/pricing"))
        ).text();
        expect(html).toMatch(/<html lang="fr"/);
    });

    it("is English without a prefix", async () => {
        const html = await (
            await handler("pricing")(new Request("https://analyticstrend.com/pricing"))
        ).text();
        expect(html).toMatch(/<html lang="en"/);
    });

    it("is the address's language on a 404 too", async () => {
        const response = await handler(
            "de/*",
            notFound,
        )(new Request("https://analyticstrend.com/de/nope"));
        expect(response.status).toBe(404);
        expect(await response.text()).toMatch(/<html lang="de"/);
    });
});

// The landing script is served only where it can do
// something: an English page that has translations, to a browser rather than
// a crawler.
describe("the landing script", () => {
    const BROWSER =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
    const served = async (path: string, url: string, userAgent = BROWSER, cookie?: string) =>
        (
            await (
                await handler(path)(
                    new Request(url, {
                        headers: { "user-agent": userAgent, ...(cookie ? { cookie } : {}) },
                    }),
                )
            ).text()
        ).includes("analyticstrend.language");

    it("is on an English page that has translations", async () => {
        expect(await served("pricing", "https://analyticstrend.com/pricing")).toBe(true);
    });

    it("is not on a translated page", async () => {
        expect(await served("fr/pricing", "https://analyticstrend.com/fr/pricing")).toBe(false);
    });

    it("is not served to a crawler", async () => {
        expect(
            await served(
                "pricing",
                "https://analyticstrend.com/pricing",
                "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
            ),
        ).toBe(false);
    });

    it("is not on a page only English has", async () => {
        expect(await served("admin", "https://analyticstrend.com/admin")).toBe(false);
    });

    // Signed out, the project screen that opens is the demo's, whose language
    // is its address's: a choice made in the docs or on the site follows a
    // visitor into it.
    it("is on the demo's English screens, for a visitor nobody signed in", async () => {
        expect(
            await served("projects/:projectId", "https://analyticstrend.com/projects/demo-web"),
        ).toBe(true);
        expect(
            await served(
                "de/projects/:projectId",
                "https://analyticstrend.com/de/projects/demo-web",
            ),
        ).toBe(false);
    });

    // Signed in, a project screen is in the login's language, the one setting
    // that wins, and has no address in another to be moved to.
    it("is not on a signed-in project screen", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => new Response(JSON.stringify({ locale: "en" }))),
        );
        try {
            expect(
                await served(
                    "projects/:projectId",
                    "https://analyticstrend.com/projects/abc",
                    BROWSER,
                    "session=x",
                ),
            ).toBe(false);
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
