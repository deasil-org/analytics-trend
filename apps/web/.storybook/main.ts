import type { StorybookConfig } from "@storybook/react-vite";
import type { Plugin } from "vite";

const config: StorybookConfig = {
    framework: "@storybook/react-vite",
    stories: ["../app/**/*.stories.tsx"],
    addons: ["@storybook/addon-a11y"],
    // AnalyticsTrend collects nothing it does not need, and neither do its tools.
    core: { disableTelemetry: true },
    // The app's Vite config carries React Router's plugin, which expects a route
    // tree and a server entry; stories are plain React.
    async viteFinal(config) {
        const plugins = (config.plugins ?? []).flat(Number.POSITIVE_INFINITY);
        config.plugins = plugins.filter(
            (plugin) =>
                !(
                    plugin &&
                    typeof plugin === "object" &&
                    "name" in plugin &&
                    String(plugin.name).startsWith("react-router")
                ),
        );
        // That plugin is also what told the compiler to write JSX against React's
        // own runtime everywhere. deasil-components ships .tsx source, which
        // Storybook's React plugin leaves alone as a dependency; without this its
        // components are compiled to React.createElement and every story that
        // draws one stops with "React is not defined".
        config.esbuild = { ...config.esbuild, jsx: "automatic" };
        // Vite pre-bundles a dependency on its own terms, and wrote the library's
        // JSX the old way there too: kept out, it is compiled as the line above
        // says, like the app's own code.
        config.optimizeDeps = {
            ...config.optimizeDeps,
            exclude: [...(config.optimizeDeps?.exclude ?? []), "deasil-components"],
        };
        // A story imports a whole route module, and with it the loaders and
        // actions that read the server's environment (lib/api.ts). The browser has
        // no process; an empty environment lets the module load, and a story never
        // calls a loader.
        config.define = { ...config.define, "process.env": "{}" };
        // React Router keeps every .server module out of the browser's bundle;
        // Storybook would load them, and with them Node's own modules. Each is
        // drawn here as stubs of the same names, which only a loader or an
        // action would call, and a story calls neither.
        config.plugins = [...(config.plugins ?? []), serverModulesStayOnTheServer()];
        return config;
    },
};

export default config;

function serverModulesStayOnTheServer(): Plugin {
    return {
        name: "server-modules-stay-on-the-server",
        enforce: "pre",
        transform(code, id) {
            // Only those that load Node's own modules: the catalogs' loader is a
            // .server module too, and the preview reads the words from it.
            if (!/\.server\.tsx?$/.test(id.split("?")[0] ?? "") || !/from\s+"node:/.test(code))
                return null;
            const names = [
                ...code.matchAll(
                    /export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z0-9_$]+)/g,
                ),
            ].map((match) => match[1]);
            return (
                names
                    .map(
                        (name) =>
                            `export const ${name} = () => { throw new Error("${name} runs on the server"); };`,
                    )
                    .join("\n") || "export {};"
            );
        },
    };
}
