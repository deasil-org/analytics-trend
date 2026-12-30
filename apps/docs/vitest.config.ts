import { defineConfig } from "vitest/config";

export default defineConfig({
    // These tests read constants from the API's source, which imports the
    // mailer package; run that from its source, not its build, as the API does.
    // Vitest merges this with its own server conditions (checked: node and
    // development|production stay), so it adds ours rather than replacing them.
    ssr: { resolve: { conditions: ["@analytics-trend/source"] } },
    test: { environment: "node" },
});
