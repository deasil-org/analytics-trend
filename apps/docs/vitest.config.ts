import { defineConfig } from "vitest/config";

export default defineConfig({
    // These tests read constants from the API's source, which imports the
    // mailer package; run that from its source, not its build, as the API does.
    ssr: { resolve: { conditions: ["@analytics-trend/source"] } },
    test: { environment: "node" },
});
