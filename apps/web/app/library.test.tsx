import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { Button, Heading } from "deasil-components";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

// How deasil-components is wired into the app. The library ships TypeScript
// and CSS source with no build of its own, so the app's bundler compiles it,
// for the browser and for the server render alike.
const WEB = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(WEB, path), "utf8");

describe("the component library", () => {
    it("renders here, in a browser and on the server", () => {
        render(<Button>Save</Button>);
        expect(screen.getByRole("button", { name: "Save" })).toHaveClass("dc-button");
        expect(renderToString(<Heading level={2}>Goals</Heading>)).toContain("dc-heading");
    });

    it("is drawn with its own structure and AnalyticsTrend's theme", () => {
        const root = read("app/root.tsx");
        expect(root).toContain('import "deasil-components/base.css";');
        expect(root).toContain('import "deasil-components/themes/analyticstrend.css";');
        // The app bundles the same two faces itself, with their fallbacks
        // (styles/font-fallbacks.css), and preloads them; the theme's own fonts
        // file would declare every face a second time.
        expect(root).not.toContain("analyticstrend-fonts.css");
    });

    it("is compiled for the server render, where a dependency is otherwise loaded as it is", () => {
        expect(read("vite.config.ts")).toMatch(/noExternal:\s*\["deasil-components"\]/);
    });

    it("is compiled the same way in Storybook, which leaves a dependency's JSX to the compiler's default", () => {
        // Without it the stories build, and every one that draws a library component stops with "React is not defined".
        expect(read(".storybook/main.ts")).toContain(
            'config.esbuild = { ...config.esbuild, jsx: "automatic" };',
        );
    });

    it("is compiled the same way in the dev server's browser, which Vite would pre-bundle on its own terms", () => {
        // Pre-bundled, the library's JSX is written the old way, and every page
        // that draws a library component stops in the browser with "React is not
        // defined"; the server's render hides it. Kept out, it is compiled as our
        // own code is.
        expect(read("vite.config.ts")).toContain(
            'optimizeDeps: { exclude: ["deasil-components"] },',
        );
    });

    it("lets Storybook load a route's stories, whose module reads the server's environment", () => {
        // Without it every story of a route stops in the browser with "process is
        // not defined". The stories' own test runs in jsdom, which has a process,
        // and passes all the same.
        expect(read(".storybook/main.ts")).toContain(
            'config.define = { ...config.define, "process.env": "{}" };',
        );
    });

    it("is compiled the same way when this package's tests run on their own", () => {
        // `pnpm --filter web test` runs on this package's own Vite, which leaves a
        // dependency's JSX to the compiler's default: every test that draws a
        // library component then stops with "React is not defined". The root's
        // `pnpm test` hides it, since it runs every package on the root's Vite.
        expect(read("vitest.config.ts")).toContain('esbuild: { jsx: "automatic" },');
    });

    it("comes from a release tag, never a branch", () => {
        const { dependencies } = JSON.parse(read("package.json")) as {
            dependencies: Record<string, string>;
        };
        expect(dependencies["deasil-components"]).toMatch(
            /^github:deasil-org\/deasil-components#v\d+\.\d+\.\d+$/,
        );
    });
});
