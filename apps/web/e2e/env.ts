import path from "node:path";

// Where the browser tests run, shared by the Playwright config, the script that
// starts the API and the tests themselves. Ports of their own, so the tests run
// beside a developer's API on 8000 and web on 5173 without touching either.

export const API_PORT = Number(process.env.E2E_API_PORT ?? 8003);
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 5176);
export const API_URL = `http://localhost:${API_PORT}`;
export const WEB_URL = `http://localhost:${WEB_PORT}`;

export const API_DIR = path.resolve(import.meta.dirname, "../../api");

// The development Postgres from docker-compose.override.yml, but a database of
// its own, dropped and made again on every run. A fixed name, never read from
// the environment, so no setting can point the drop at the development data.
const POSTGRES_URL = (
    process.env.E2E_POSTGRES_URL ?? "postgresql://analyticstrend:analyticstrend@localhost:5434"
).replace(/\/$/, "");
export const DATABASE_NAME = "analytics_e2e";
export const DATABASE_URL = `${POSTGRES_URL}/${DATABASE_NAME}`;
export const MAINTENANCE_URL = `${POSTGRES_URL}/postgres`;

// Everything the API reads, set here over whatever the shell holds, so a
// developer's own DATABASE_URL or mail provider never reaches these runs.
export const apiEnv = {
    DATABASE_URL,
    PORT: String(API_PORT),
    // Fixed test keys, as the unit tests use (apps/api/vitest.setup.ts).
    SESSION_SECRET: "0".repeat(64),
    TWO_FACTOR_KEY: "1".repeat(64),
    // Emails go to the log, never to a real provider.
    SMTP_URL: "",
    APP_URL: WEB_URL,
    // As production ships: sign-up needs an invite code.
    SIGNUP: "invite",
    // analyticstrend.com: hosted, with the demo on.
    EDITION: "hosted",
    DEMO: "on",
    TRUST_PROXY_HOPS: "0",
};
