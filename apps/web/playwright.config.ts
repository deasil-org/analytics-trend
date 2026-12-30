import { defineConfig } from "@playwright/test";
import { API_DIR, API_URL, WEB_PORT, WEB_URL } from "./e2e/env.ts";

// The browser tests (`pnpm test:browser`), kept apart from Vitest so that
// `pnpm test` needs no browser. They start their own API and web server on
// ports of their own, against a database of their own (e2e/env.ts).
//
// The browser is Playwright's Chromium, fetched once with
// `pnpm --filter web exec playwright install chromium`. To use one already on
// the machine instead, set E2E_BROWSER_CHANNEL (chrome, msedge) or
// E2E_BROWSER_PATH (the executable).

export default defineConfig({
    testDir: "e2e",
    testMatch: "*.spec.ts",
    // One login, signed in again and again: the tests run in order, one at a time.
    workers: 1,
    fullyParallel: false,
    // A retry would hide exactly the kind of failure these exist to catch.
    retries: 0,
    // A sign-in may wait out a 30-second code step first.
    timeout: 90_000,
    globalTimeout: 15 * 60_000,
    forbidOnly: Boolean(process.env.CI),
    reporter: "list",
    use: {
        baseURL: WEB_URL,
        locale: "en-US",
        channel: process.env.E2E_BROWSER_CHANNEL || undefined,
        launchOptions: { executablePath: process.env.E2E_BROWSER_PATH || undefined },
    },
    webServer: [
        {
            // From apps/api, where tsx resolves, with the flags the API's own dev script runs
            // with: the source condition runs the mailer package from src, not a build.
            command:
                "node --conditions=@analytics-trend/source --import tsx ../web/e2e/start-api.ts",
            cwd: API_DIR,
            url: `${API_URL}/health`,
            // Never someone else's server: a port in use fails the run instead.
            reuseExistingServer: false,
            // Generous: a cold start compiles the API and migrates a new database.
            timeout: 300_000,
        },
        {
            command: `node node_modules/@react-router/dev/bin.cjs dev --port ${WEB_PORT} --strictPort`,
            url: WEB_URL,
            env: { API_BASE_URL: API_URL },
            reuseExistingServer: false,
            timeout: 300_000,
        },
    ],
});
