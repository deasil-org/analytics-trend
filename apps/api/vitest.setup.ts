import { fileURLToPath } from "node:url";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({
    path: path.join(path.dirname(fileURLToPath(import.meta.url)), ".env"),
});

// buildApp() registers the session plugin, which refuses to start without a
// key. A fixed all-zero value is the right one for tests: it keeps a
// developer's real secret out of the test environment, and nothing here
// depends on the cookie being unguessable.
process.env.SESSION_SECRET ??= "0".repeat(64);
// The same for the key second factors are sealed with.
process.env.TWO_FACTOR_KEY ??= "1".repeat(64);

// Set unconditionally, over whatever .env holds: tests invite, reset and
// notify made-up addresses, and a developer's real mail provider must never
// be handed them. A test that checks mail injects a sender of its own.
process.env.SMTP_URL = "";

// The suite describes analyticstrend.com: hosted, with the demo on, over
// whatever .env or a shell says. A test about a self-hosted copy sets EDITION
// (or DEMO) itself and puts it back afterwards.
process.env.EDITION = "hosted";
process.env.DEMO = "on";

// Unset the same way, before any file builds its app: the tests expect links
// and addresses on the default, https://analyticstrend.com, and APP_URL from
// .env (.env.example sets one) or a developer's shell would change them all.
// A test about another address passes its own appUrl.
delete process.env.APP_URL;

// Open the connection before any test runs, so the first test in a worker does
// not pay for it inside its own timeout. Against a cold Postgres — the first
// run after starting Docker, or after a long install — that first connect can
// exceed Vitest's 5 second default, and it surfaces as several unrelated
// database tests timing out at once rather than as anything about connecting.
// It has cost real debugging time twice.
const { prisma } = await import("./src/db.ts");
await prisma.$connect();
