import { defineConfig } from "vitest/config";

export default defineConfig({
    // Run the mailer package from its source, not its build, so a test never
    // sees stale output (see packages/mailer/README.md).
    // Vitest merges this with its own server conditions (checked: node and
    // development|production stay), so it adds ours rather than replacing them.
    ssr: { resolve: { conditions: ["@analytics-trend/source"] } },
    test: {
        environment: "node",
        setupFiles: ["./vitest.setup.ts"],
        // These are integration tests against one shared Postgres, run by many
        // workers at once. The rollup takes a database-wide advisory lock, so a
        // test can spend seconds queued behind another file's rollup before its
        // own work starts. Five seconds measured the queue, not the code, and a
        // test abandoned at five kept running and pruned the next test's rows.
        // Twenty became too few once the goal, funnel and export suites joined
        // the queue: a test doing a second's work was seen waiting longer.
        testTimeout: 60_000,
    },
});
