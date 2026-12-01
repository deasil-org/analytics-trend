import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { API_DIR, DATABASE_NAME, MAINTENANCE_URL, apiEnv } from "./env.ts";

// The API for the browser tests, on a database made fresh for the run: dropped,
// created and migrated, then the API itself, in this same process so that
// stopping this stops the server. Playwright runs it from apps/api with tsx
// loaded (playwright.config.ts), as `pnpm --filter api dev` runs the API.

Object.assign(process.env, apiEnv);

// The API's own Postgres driver, rather than a second copy in the web app.
type Client = {
    connect(): Promise<void>;
    query(sql: string): Promise<unknown>;
    end(): Promise<void>;
};
const require = createRequire(path.join(API_DIR, "package.json"));
const pg = require("pg") as { Client: new (options: { connectionString: string }) => Client };

const admin = new pg.Client({ connectionString: MAINTENANCE_URL });
await admin.connect();
try {
    // FORCE ends any connection a run cut short left open.
    await admin.query(`DROP DATABASE IF EXISTS ${DATABASE_NAME} WITH (FORCE)`);
    await admin.query(`CREATE DATABASE ${DATABASE_NAME}`);
} finally {
    await admin.end();
}

execFileSync(
    process.execPath,
    [path.join(API_DIR, "node_modules/prisma/build/index.js"), "migrate", "deploy"],
    {
        cwd: API_DIR,
        env: process.env,
        stdio: "inherit",
    },
);

// By URL, so the web app's typecheck does not follow it into the API's sources.
await import(pathToFileURL(path.join(API_DIR, "src/index.ts")).href);
