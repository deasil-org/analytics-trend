import { configDefaults, defineConfig } from "vitest/config";

// jsdom rather than node: this package's units are components and browser
// helpers, and the accessibility assertions run the real axe engine against
// rendered DOM.
//
// Fifteen seconds rather than Vitest's five. The heaviest of these, such as
// axe over a table of hundreds of rows, take nearly four seconds alone, and
// `pnpm test` runs every project at once, so five failed them on load rather
// than on anything they test. Fifteen still catches a test that hangs.
//
// Not e2e/: those run in a real browser, under Playwright (`pnpm test:browser`).
//
// JSX compiled for React 17 and later in every file, deasil-components' too.
// The app's own files take it from tsconfig.json, but a dependency's are left
// to the compiler's default, which calls a React that is not there.
export default defineConfig({
    esbuild: { jsx: "automatic" },
    test: {
        environment: "jsdom",
        setupFiles: ["./vitest.setup.ts"],
        testTimeout: 15_000,
        exclude: [...configDefaults.exclude, "e2e/**"],
    },
});
