import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "../lib/axe.ts";
import { renderRoute } from "../lib/render.tsx";
import { scriptTag } from "../lib/script-tag.ts";
import { APP, EXTENSION, SITE, projectContext } from "../lib/test-fixtures.ts";
import { SetupGuide, type Install } from "../components/install-snippet.tsx";
import { SetupView, loader } from "./setup.tsx";
import { accountRoutes, json, mockApi } from "../lib/test-fixtures.ts";

const WRITE_KEY = "wk_0123456789abcdef0123456789abcdef";

describe("SetupView", () => {
    it("gives a website the web package, with its own key in the snippet", () => {
        renderRoute(<SetupView context={projectContext(SITE)} writeKey={WRITE_KEY} />);

        expect(screen.getByText("npm install @analyticstrend/web")).toBeTruthy();
        expect(
            screen.getByText(/init\(\{ writeKey: "wk_0123456789abcdef0123456789abcdef" \}\)/),
        ).toBeTruthy();
        expect(screen.getByRole("link", { name: /website install guide/i })).toBeTruthy();
    });

    it("gives an extension the extension package and both browser guides", () => {
        renderRoute(<SetupView context={projectContext(EXTENSION)} writeKey={WRITE_KEY} />);

        expect(screen.getByText("npm install @analyticstrend/extension")).toBeTruthy();
        expect(screen.getByRole("link", { name: /chrome install guide/i })).toBeTruthy();
        expect(screen.getByRole("link", { name: /firefox install guide/i })).toBeTruthy();
    });

    it("reports whether the first event has arrived", () => {
        renderRoute(<SetupView context={projectContext(EXTENSION)} writeKey={WRITE_KEY} />);

        // The code panels have a status of their own, for a copy.
        expect(document.querySelector('.setup-listen[role="status"]')?.textContent).toMatch(
            /waiting for first event/i,
        );
    });

    it("offers a copy button for the key, the command and the code", () => {
        renderRoute(<SetupView context={projectContext(SITE)} writeKey={WRITE_KEY} />);

        expect(screen.getByRole("button", { name: /copy key/i })).toBeTruthy();
        expect(screen.getByRole("button", { name: /copy command/i })).toBeTruthy();
        expect(screen.getByRole("button", { name: /copy code/i })).toBeTruthy();
    });

    it("offers a website the npm package and a script tag, as tabs that are links", () => {
        renderRoute(<SetupView context={projectContext(SITE)} writeKey={WRITE_KEY} />);
        const tabs = within(screen.getByRole("navigation", { name: "Install with" }));
        expect(tabs.getByRole("link", { name: "npm package" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(tabs.getByRole("link", { name: "Script tag" })).toHaveAttribute(
            "href",
            "/projects/p-site/setup?install=script",
        );
    });

    it("shows the script tag with the project's key on its tab, and no npm steps", () => {
        renderRoute(
            <SetupView context={projectContext(SITE)} writeKey={WRITE_KEY} install="script" />,
        );
        const tabs = within(screen.getByRole("navigation", { name: "Install with" }));
        expect(tabs.getByRole("link", { name: "Script tag" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(
            screen.getByText(/data-write-key="wk_0123456789abcdef0123456789abcdef"/),
        ).toBeTruthy();
        expect(screen.getByText(/integrity="sha384-/)).toBeTruthy();
        expect(screen.queryByText(/npm install/)).toBeNull();
        expect(screen.getByText(/on every route change/)).toBeTruthy();
    });

    it("tells a single-page app to count route changes with pageViews", () => {
        renderRoute(<SetupView context={projectContext(SITE)} writeKey={WRITE_KEY} />);
        expect(screen.getByText(/A single-page app\?/).textContent).toMatch(
            /Add pageViews: "history" to init and route changes count as page views/,
        );
    });

    it("gives an extension the manifest step, with Firefox's data-collection block, and no script tag", () => {
        renderRoute(<SetupView context={projectContext(EXTENSION)} writeKey={WRITE_KEY} />);
        expect(screen.queryByRole("navigation", { name: "Install with" })).toBeNull();
        const headings = screen
            .getAllByRole("heading", { level: 3 })
            .map((heading) => heading.textContent);
        expect(headings).toEqual([
            "Install the package",
            "Declare it in your manifest",
            "Add it to your background script",
            "Check that it works",
        ]);
        const manifest = screen.getByRole("region", {
            name: "Declare it in your manifest: manifest.json",
        }).textContent;
        expect(manifest).toContain('"permissions": ["storage"]');
        expect(manifest).toContain('"required": ["none"]');
        expect(manifest).toContain('"optional": ["technicalAndInteraction", "locationInfo"]');
        expect(screen.getByRole("button", { name: "Copy manifest" })).toBeTruthy();
        expect(manifest).toContain('"id": "your-extension@example.com"');
        expect(screen.getByText(/Replace the id with your own/)).toBeTruthy();
        for (const name of ["WXT", "Plasmo", "CRXJS"])
            expect(screen.getByRole("link", { name })).toBeTruthy();
    });

    // Named by CodePanel as "<step>: <what the code is>", where they were "<step> code".
    it("lets a keyboard reach and scroll each code block, named for its step", () => {
        renderRoute(<SetupView context={projectContext(EXTENSION)} writeKey={WRITE_KEY} />);
        const regions = screen.getAllByRole("region", { name: /: / });
        expect(regions.map((region) => region.getAttribute("aria-label"))).toEqual([
            "Install the package: terminal",
            "Declare it in your manifest: manifest.json",
            "Add it to your background script: JavaScript",
        ]);
        for (const region of regions) expect(region).toHaveAttribute("tabindex", "0");
    });

    it("points to the script tag from a guide shown without tabs", () => {
        renderRoute(
            <SetupGuide project={SITE} writeKey={WRITE_KEY} now={projectContext(SITE).now} />,
        );
        expect(screen.queryByRole("navigation", { name: "Install with" })).toBeNull();
        expect(screen.getByRole("link", { name: "Use the script tag" })).toHaveAttribute(
            "href",
            "/projects/p-site/setup?install=script",
        );
    });

    it("has no accessibility violations on the script tag tab", async () => {
        const { container } = renderRoute(
            <SetupView context={projectContext(SITE)} writeKey={WRITE_KEY} install="script" />,
        );
        await expectNoAxeViolations(container);
    });

    it("has no accessibility violations", async () => {
        const { container } = renderRoute(
            <SetupView context={projectContext(EXTENSION)} writeKey={WRITE_KEY} />,
        );

        await expectNoAxeViolations(container);
    });

    it("keeps the range and filters in the menu, for the way back to a report", () => {
        const scope = {
            range: { kind: "preset", days: 7 } as const,
            filters: [{ dimension: "country" as const, value: "CA" }],
        };
        renderRoute(
            <SetupView context={projectContext(SITE)} writeKey={WRITE_KEY} scope={scope} />,
        );
        const sections = within(screen.getByRole("list", { name: "Reports" }));
        expect(sections.getByRole("link", { name: "Overview" })).toHaveAttribute(
            "href",
            "/projects/p-site?range=7&filter=country%3ACA",
        );
    });
});

describe("SetupView, the platform tabs", () => {
    const NOTHING_LISTED = { wordpress: false, gtm: false, webflow: false, ghost: false };
    const ALL_LISTED = { wordpress: true, gtm: true, webflow: true, ghost: true };
    const view = (install: Install, listed = NOTHING_LISTED) =>
        renderRoute(
            <SetupView
                context={projectContext(SITE)}
                writeKey={WRITE_KEY}
                install={install}
                listed={listed}
            />,
        );
    const tabs = () => within(screen.getByRole("navigation", { name: "Install with" }));
    const steps = () =>
        screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);

    it("offers six install tabs for a website", () => {
        view("npm");
        expect(
            tabs()
                .getAllByRole("link")
                .map((link) => link.textContent),
        ).toEqual([
            "npm package",
            "Script tag",
            "WordPress",
            "Google Tag Manager",
            "Webflow",
            "Ghost",
        ]);
        expect(tabs().getByRole("link", { name: "Google Tag Manager" })).toHaveAttribute(
            "href",
            "/projects/p-site/setup?install=gtm",
        );
        expect(tabs().getByRole("link", { name: "npm package" })).toHaveAttribute(
            "href",
            "/projects/p-site/setup",
        );
    });

    it("WordPress by hand: upload the zip, paste the key", () => {
        view("wordpress");
        expect(tabs().getByRole("link", { name: "WordPress" })).toHaveAttribute(
            "aria-current",
            "page",
        );
        expect(steps()).toEqual([
            "Install the plugin",
            "Paste your write key",
            "Check that it works",
        ]);
        expect(screen.getByText(/Upload Plugin/)).toBeTruthy();
        expect(screen.queryByText(/search for AnalyticsTrend/)).toBeNull();
        expect(screen.getByRole("link", { name: "latest release" })).toHaveAttribute(
            "href",
            "https://github.com/deasil-org/analytics-trend-integrations/releases/latest",
        );
        expect(screen.getByRole("link", { name: "WordPress install guide" })).toHaveAttribute(
            "href",
            "https://analyticstrend.com/docs/guide/install-wordpress",
        );
        expect(
            screen.getByRole("region", { name: "Paste your write key: Write key" }).textContent,
        ).toContain(WRITE_KEY);
        expect(screen.getAllByRole("button", { name: "Copy key" }).length).toBe(2);
        expect(screen.queryByText(/npm install/)).toBeNull();
    });

    it("WordPress from the store once it is listed", () => {
        view("wordpress", ALL_LISTED);
        expect(screen.getByText(/search for AnalyticsTrend/).textContent).toMatch(
            /Plugins → Add New Plugin/,
        );
        expect(screen.getByRole("link", { name: "latest release" })).toBeTruthy();
    });

    it("GTM by hand and from the gallery", () => {
        view("gtm");
        expect(steps()).toEqual(["Add the template", "Add the tag", "Check that it works"]);
        expect(screen.getByRole("link", { name: "template.tpl" })).toHaveAttribute(
            "href",
            "https://github.com/deasil-org/analytics-trend-gtm/blob/main/template.tpl",
        );
        expect(screen.queryByText(/Search Gallery/)).toBeNull();
        expect(screen.getByText(/Initialization - All Pages/)).toBeTruthy();
        expect(
            screen.getByRole("region", { name: "Add the tag: Write key" }).textContent,
        ).toContain(WRITE_KEY);
        expect(
            screen.getByRole("link", { name: "Google Tag Manager install guide" }),
        ).toHaveAttribute("href", "https://analyticstrend.com/docs/guide/install-gtm");

        cleanup();
        view("gtm", ALL_LISTED);
        expect(screen.getByText(/Search Gallery/)).toBeTruthy();
        expect(screen.getByRole("link", { name: "template.tpl" })).toBeTruthy();
    });

    it("Webflow by hand says a paid plan is needed and gives the tag", () => {
        view("webflow");
        expect(screen.getByText(/paid site plan/)).toBeTruthy();
        expect(steps()).toEqual([
            "Add the tag to every page",
            "Publish your site",
            "Check that it works",
        ]);
        const tag = screen.getByRole("region", {
            name: "Add the tag to every page: HTML",
        }).textContent;
        expect(tag).toContain(scriptTag(WRITE_KEY).split("\n")[1].trim());
        expect(tag).toContain(`data-write-key="${WRITE_KEY}"`);
        expect(screen.getByText(/Site settings → Custom code/)).toBeTruthy();
        expect(screen.getByRole("link", { name: "Webflow install guide" })).toHaveAttribute(
            "href",
            "https://analyticstrend.com/docs/guide/install-webflow",
        );
    });

    it("Webflow from the Marketplace once it is listed, still naming the paid plan", () => {
        view("webflow", ALL_LISTED);
        expect(steps()).toEqual([
            "Add the AnalyticsTrend app",
            "Publish your site",
            "Check that it works",
        ]);
        expect(screen.getByText(/paid site plan/)).toBeTruthy();
        expect(
            screen.getByRole("region", { name: "Add the AnalyticsTrend app: Write key" })
                .textContent,
        ).toContain(WRITE_KEY);
    });

    it("Ghost: the tag for Code injection → Site header", () => {
        view("ghost");
        expect(steps()).toEqual(["Add the tag to every page", "Check that it works"]);
        expect(screen.getByText(/Code injection/).textContent).toMatch(/Site header/);
        expect(
            screen.getByRole("region", { name: "Add the tag to every page: HTML" }).textContent,
        ).toContain(`data-write-key="${WRITE_KEY}"`);
        expect(screen.getByRole("link", { name: "Ghost install guide" })).toBeTruthy();
    });

    it("every platform tab keeps the listening status", () => {
        for (const install of ["wordpress", "gtm", "webflow", "ghost"] as const) {
            view(install);
            // The site fixture has had events, so the status says so.
            expect(document.querySelector('.setup-listen[role="status"]')?.textContent).toMatch(
                /receiving events/i,
            );
            cleanup();
        }
    });

    it("links each platform's guide in the viewer's language", () => {
        renderRoute(
            <SetupView
                context={projectContext(SITE)}
                writeKey={WRITE_KEY}
                install="ghost"
                listed={NOTHING_LISTED}
            />,
            { locale: "fr" },
        );
        const guide = screen
            .getAllByRole("link")
            .find((link) => link.getAttribute("href")?.includes("install-ghost"));
        expect(guide).toHaveAttribute(
            "href",
            "https://analyticstrend.com/docs/fr/guide/install-ghost",
        );
    });

    it("has no accessibility violations on a platform tab", async () => {
        const { container } = view("wordpress");
        await expectNoAxeViolations(container);
    });
});

describe("the setup loader", () => {
    it("opens a platform's tab, and falls back to npm for an unknown one", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects" && method === "GET"
                ? json([{ id: "p-site", writeKey: WRITE_KEY }])
                : accountRoutes(method, path),
        );
        const open = (install: string) =>
            loader({
                request: new Request(`http://localhost/projects/p-site/setup?install=${install}`),
                params: { projectId: "p-site" },
            });
        expect((await open("webflow")).install).toBe("webflow");
        expect((await open("squarespace")).install).toBe("npm");
        api.restore();
    });

    it("opens the script tag tab when the address asks for it", async () => {
        const api = mockApi((method, path) =>
            path === "/api/projects" && method === "GET"
                ? json([{ id: "p-site", writeKey: WRITE_KEY }])
                : accountRoutes(method, path),
        );
        const data = await loader({
            request: new Request("http://localhost/projects/p-site/setup?install=script"),
            params: { projectId: "p-site" },
        });
        api.restore();
        expect(data.install).toBe("script");
    });
});

describe("SetupView, for an app", () => {
    it("shows the request in six languages, each with the project's key and the app client", () => {
        renderRoute(<SetupView context={projectContext(APP)} writeKey={WRITE_KEY} />);
        const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
        expect(tabs).toEqual(["Swift", "Kotlin", "Rust", "JavaScript", "Python", "C#"]);
        for (const tab of screen.getAllByRole("tab")) {
            fireEvent.click(tab);
            const panel = screen.getByRole("tabpanel", { name: tab.textContent! });
            expect(panel).not.toHaveAttribute("inert");
            expect(panel.textContent).toContain(WRITE_KEY);
            expect(panel.textContent).toMatch(/"?client"?\s*[:=,]\s*"app"/);
        }
    });

    // So the code is there without the page's script, and for a search of it.
    it("keeps every language's code in the page, only the chosen one in use", () => {
        renderRoute(<SetupView context={projectContext(APP)} writeKey={WRITE_KEY} />);
        const blocks = [...document.querySelectorAll("pre")];
        expect(blocks).toHaveLength(6);
        for (const block of blocks) expect(block.textContent).toContain(WRITE_KEY);
        // Only the chosen one is a tab panel; the rest are inert and hidden.
        expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
        expect(blocks.filter((block) => block.closest("[inert]"))).toHaveLength(5);
    });

    it("leaves location out in the server example, and links the guide and the full examples", () => {
        renderRoute(<SetupView context={projectContext(APP)} writeKey={WRITE_KEY} />);
        const python = screen.getByRole("tab", { name: "Python" });
        fireEvent.click(python);
        expect(python).toHaveAttribute("aria-selected", "true");
        expect(screen.getByRole("tabpanel").textContent).toMatch(/"location": False/);
        expect(screen.getByRole("link", { name: /app install guide/i })).toHaveAttribute(
            "href",
            expect.stringContaining("guide/install-app"),
        );
        expect(screen.getByRole("link", { name: /Python example/i })).toHaveAttribute(
            "href",
            "https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-python",
        );
    });
});
