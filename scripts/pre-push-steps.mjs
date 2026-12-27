// What scripts/pre-push.mjs runs. Postgres must be running:
// `docker compose up -d postgres`. So must Playwright's Chromium be installed,
// or another browser named: see "Browser tests" in the README.
// A client from before the last schema change fails tests that have nothing wrong.
const setup = [{ name: "Prisma client", run: "pnpm --filter api exec prisma generate" }];

const lanes = [
    [
        { name: "API tests", run: "npx vitest run --project api --maxWorkers=5" },
        // After the API's, not beside them: a browser, two servers and a build
        // on top of every test worker is more memory than a laptop has to spare.
        { name: "browser tests", run: "pnpm test:browser" },
    ],
    [{ name: "other tests", run: 'npx vitest run --project "!api" --maxWorkers=5' }],
    [
        { name: "typecheck", run: "pnpm typecheck" },
        { name: "lint", run: "pnpm lint" },
        { name: "format", run: "pnpm fmt:check" },
    ],
];

export default { setup, lanes };
