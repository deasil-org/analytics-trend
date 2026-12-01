import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [reactRouter()],
    // deasil-components ships TypeScript and CSS source with no build of its
    // own. The server render would load a dependency as it is, and Node runs
    // neither a .tsx file nor a stylesheet, so it is compiled like our own code.
    ssr: { noExternal: ["deasil-components"] },
    // In the browser the dev server pre-bundles a dependency on its own terms,
    // which writes the library's JSX the old way: every page that draws one of
    // its components then stops with "React is not defined". Kept out, it is
    // compiled as our own code is.
    optimizeDeps: { exclude: ["deasil-components"] },
    build: {
        // Fonts are always files, never data: URLs. Vite inlines assets under
        // 4 KiB, which caught a few small font subsets, and the Content Security
        // Policy's font-src 'self' refuses a data: font on every page load.
        // Everything else keeps Vite's default.
        assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
    },
});
