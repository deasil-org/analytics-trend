// @vitest-environment node
import { createRequestHandler, type ServerBuild } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as entry from "./entry.server.tsx";
import * as root from "./root.tsx";

// One installed plug-in whose page posts to another site, as a checkout does.
vi.mock("./plugins.ts", () => ({
    webPlugins: [
        {
            name: "billing",
            formActions: [{ path: "/pay", origins: ["https://checkout.example.com"] }],
        },
    ],
}));

// A real document, rendered through React Router's own request handler with
// this app's entry and root, in Node with no window.
const page = { default: () => <p>Hello</p> };
const routeAssets = {
    hasAction: false,
    hasLoader: false,
    hasClientAction: false,
    hasClientLoader: false,
    hasClientMiddleware: false,
    hasErrorBoundary: false,
    imports: [],
    css: [],
};

const build = {
    entry: { module: entry },
    routes: {
        root: { id: "root", path: "", module: root },
        page: { id: "page", parentId: "root", index: true, module: page },
    },
    assets: {
        entry: { module: "/assets/entry.js", imports: [] },
        routes: {
            root: { id: "root", path: "", module: "/assets/root.js", ...routeAssets },
            page: {
                id: "page",
                parentId: "root",
                index: true,
                module: "/assets/page.js",
                ...routeAssets,
            },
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

const environment = process.env.NODE_ENV;
afterEach(() => {
    process.env.NODE_ENV = environment;
});

async function render(path = "/"): Promise<{ policy: string | null; html: string }> {
    process.env.NODE_ENV = "production";
    const response = await createRequestHandler(
        build,
        "production",
    )(new Request(`http://localhost${path}`));
    return { policy: response.headers.get("content-security-policy"), html: await response.text() };
}

describe("the server entry", () => {
    it("sends a Content Security Policy naming this request's nonce, for scripts and styles", async () => {
        const { policy } = await render();
        const nonce = /script-src 'self' 'nonce-([^']+)'/.exec(policy ?? "")?.[1];
        expect(nonce).toBeTruthy();
        expect(policy).toContain(`style-src 'self' 'nonce-${nonce}'`);
    });

    it("puts that nonce on every script it renders, and where React Aria looks for it", async () => {
        const { policy, html } = await render();
        const nonce = /'nonce-([^']+)'/.exec(policy ?? "")?.[1];
        const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map(([tag]) => tag);
        expect(scripts.length).toBeGreaterThan(0);
        for (const tag of scripts) expect(tag).toContain(`nonce="${nonce}"`);
        expect(html).toContain(`<meta property="csp-nonce" nonce="${nonce}"/>`);
    });

    it("widens form-action for an installed plug-in's page, and only there", async () => {
        expect((await render("/pay")).policy).toContain(
            "form-action 'self' https://checkout.example.com;",
        );
        expect((await render("/")).policy).toContain("form-action 'self';");
    });

    it("uses a new nonce for every request", async () => {
        const [a, b] = [await render(), await render()];
        expect(a.policy).not.toBe(b.policy);
    });

    it("sends no policy in development, where Vite injects scripts of its own", async () => {
        process.env.NODE_ENV = "development";
        const response = await createRequestHandler(
            build,
            "development",
        )(new Request("http://localhost/"));
        expect(response.headers.get("content-security-policy")).toBeNull();
    });

    // RFC 9110 §9.3.2: a HEAD answer carries the headers its GET would. A
    // scanner or cache that checks the policy with HEAD otherwise sees none.
    it("sends the same policy and content type on HEAD as on GET", async () => {
        process.env.NODE_ENV = "production";
        const response = await createRequestHandler(
            build,
            "production",
        )(new Request("http://localhost/", { method: "HEAD" }));
        expect(response.headers.get("content-security-policy")).toMatch(
            /script-src 'self' 'nonce-[^']+'/,
        );
        expect(response.headers.get("content-type")).toBe("text/html");
        expect(await response.text()).toBe("");
    });
});
