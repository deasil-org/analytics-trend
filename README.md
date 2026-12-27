# AnalyticsTrend

Privacy-first product analytics with no cookies and no personal data, for websites, browser
extensions and anything else that can send an event: one collector, one dashboard, and an SDK for each.
Reports, goals, funnels, journeys, retention and versions; imports from Google Analytics,
Plausible and Fathom; and an MCP server, so an AI assistant can read the same numbers.

[Website](https://analyticstrend.com) · [Docs](https://analyticstrend.com/docs/) ·
[Self-hosting guide](https://analyticstrend.com/docs/guide/self-hosting)

## Privacy promises

What the product does not collect is the product: no cookies on the people measured, no
fingerprinting, and the IP address discarded once it has given a country and a region. The
promises, the code that keeps each one, the tests that guard them, and the checklist every
change goes through are in [documentation/privacy-promises.md](documentation/privacy-promises.md).

## Two ways to use it

- **Hosted**, at [analyticstrend.com](https://analyticstrend.com), run by Deasil: sign up and
  start measuring, with nothing to run yourself.
- **Self-hosted**, free: this repository, on your own server and domain, with every feature,
  no plans and no monthly limits. A self-hosted copy never sends anything to analyticstrend.com.

Both run the same code.

## Self-hosting

You need a server with Docker and the Compose plugin, a domain pointing at it, and ports 80
and 443 open.

```bash
git clone --branch v1.1.0 https://github.com/deasil-org/analytics-trend.git
cd analytics-trend
cp .env.example .env    # fill in the settings marked Required
docker compose -f docker-compose.selfhost.yml up -d --build
docker compose -f docker-compose.selfhost.yml logs api | grep "No login yet"
```

The last line gives the address of your sign-up page and a one-time setup code; the login you
make with it is your copy's operator. The
[self-hosting guide](https://analyticstrend.com/docs/guide/self-hosting) explains every
setting, email, branding with your own logo and colour, backups and upgrades.

## The SDKs

The four SDK packages, `@analyticstrend/event-schema`, `sdk-core`, `web` and `extension`,
live in [deasil-org/analytics-trend-integrations](https://github.com/deasil-org/analytics-trend-integrations),
MIT-licensed, and are released to npm from there. This repository installs them from npm like
anyone else: the collector and the docs use `event-schema`, the dashboard measures itself
with `web`, and the docs tests check the guides against the released `web` and `extension`.

A change to the wire contract therefore takes two steps: release `event-schema` from that
repository, then raise the version here. The privacy promises cover the SDKs too.

Firefox analytics are opt-out for the person using the extension: Mozilla accepts analytics
only as an optional data-collection permission, shown at install, and the SDK honours it, so
Firefox numbers count only people who left it on.

## Development

### Layout

| Path | What it is |
| --- | --- |
| `apps/api` | The Fastify collector, the Prisma data model, the rollup job, the analytics query module, the MCP server and the operator commands. |
| `apps/web` | The React Router app: sign-up and sign-in, the dashboard and the operator pages. |
| `apps/docs` | The VitePress guides, served under `/docs`. |

### Getting started

You need **Node 24.22.3** or a later Node 24 (`engines` in `package.json`), pnpm 12 and
Docker; the images run 24.22.3. Node 24 is required and is often not the default on a
machine with several installed: check `node --version` first, because an older one fails the
build and the tests in ways that do not point at the cause.

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
pnpm install
docker compose up -d postgres
pnpm --filter api prisma:migrate
```

`.env` holds the development database's credentials for Docker Compose; `apps/api/.env` is
the API's own, and already matches them. `pnpm install` fetches the web app's components,
`deasil-components`, from their public repository at the commit `pnpm-lock.yaml` pins.

The API's environment file comes first on purpose: installing runs `prisma generate`, which
reads `DATABASE_URL`. Installing before the copy still succeeds, but prints a line telling
you to run `pnpm --filter api prisma:generate` once the file exists; skipping the copy makes
every database-backed test fail to load rather than to assert.

Its `SESSION_SECRET` and `TWO_FACTOR_KEY` are placeholders, fine on your own machine. With
`NODE_ENV=production`, which every Compose file sets, the API refuses to start with them,
because anyone who read them could forge a session.

### Commands

| Command | What it does |
| --- | --- |
| `pnpm test` | The whole suite. Postgres must be running. |
| `pnpm test:browser` | The browser tests: sign-up and two-factor sign-in, in Chromium. See below. |
| `pnpm typecheck` | Every app. |
| `pnpm lint` | Correctness rules, and no prettier anywhere. Silent when clean. |
| `pnpm lint:all` | Every rule, including style. Noisy by design. |
| `pnpm fmt` | Formats with oxfmt, 4 spaces. `pnpm fmt:check` only checks. |
| `pnpm dev:api`, `pnpm dev:web`, `pnpm dev:docs` | Each app, watching for changes. |
| `pnpm --filter api provision <account> <project> <extension\|web>` | Creates a project and prints its write key. |

Run the suite on its own. It is not safe against two concurrent whole-suite runs, because
the rollup job deliberately operates across every project. A wave of database connection
failures across unrelated files almost always means Docker stopped rather than that
anything broke.

### Before a push

Pushing runs every check first, through a hook that `pnpm install` turns on: a push with a
failing test stops, and names it. `node scripts/pre-push.mjs --now` runs them without
pushing. It includes the browser tests, so fetch Chromium first, as below.

### Browser tests

`pnpm test:browser` runs `apps/web/e2e` under Playwright, apart from `pnpm test`, which needs
no browser. They exist for what only a real browser shows: a two-factor code sent twice by
the field's auto-submit and Enter, and refused the second time, passed every unit test.

Each run starts its own API on port 8003 and web server on 5176, beside any dev servers on
8000 and 5173, against a database of its own, `analytics_e2e` on the development Postgres,
dropped and migrated afresh. It signs up with an invite code minted by `pnpm --filter api
invite`, sets up two-factor, and signs in four ways, each of which must send the code once
and end signed in. A run takes about three minutes, much of it waiting for new 30-second
codes.

Postgres must be running. Fetch Playwright's Chromium once:

```sh
pnpm --filter web exec playwright install chromium
```

Or use a browser already installed: `E2E_BROWSER_CHANNEL=chrome pnpm test:browser`, or
`E2E_BROWSER_PATH=/path/to/chrome pnpm test:browser`. `E2E_API_PORT`, `E2E_WEB_PORT` and
`E2E_POSTGRES_URL` (the server, without a database name) move the rest. A failure names
every code sent and its answer, and leaves the page as it was in `apps/web/test-results/`.

### Operator commands

These change or remove real customer data, so they are commands rather than screens.
Promotion in particular must not be reachable from a signed-in session: the operator pages
are gated by the `isOperator` flag, and a way to grant it in the product would let the gate
open itself. Run them in the API container, or against a local database in development.

| Command | What it does |
| --- | --- |
| `pnpm --filter api invite <count>` | Mints invite codes and prints them. |
| `pnpm --filter api invite list` | Every code, and which user spent it. |
| `pnpm --filter api promote <email>` | Makes that login an operator. `--revoke` undoes it. |
| `pnpm --filter api reset-link <email>` | Prints a one-hour, single-use password-reset link, for when mail is not configured or did not arrive. |
| `pnpm --filter api geoip` | Downloads the DB-IP country database the collector reads. The Docker build runs it too. |
| `pnpm --filter api referrers` | Downloads the referrer spam blocklist and source mapping the collector reads. The Docker build runs it too. |
| `pnpm --filter api repair-sources [projectId ...]` | Recomputes visitors' sources from the raw events still held (the last 90 days) and rebuilds the Sources report for that window. Idempotent. |
| `pnpm --filter api delete-account --list` | Every account with its id, its members and their roles, and its project count. |
| `pnpm --filter api delete-account <accountId>` | Names that account. Deletes nothing. |
| `pnpm --filter api delete-account <accountId> "<account name>"` | Deletes that account with every project, event and rollup it owns, and any login left with no account. |

Deletion takes the account name as a second argument and refuses without an exact match:
there is no undo and no soft delete. Run it with the account id alone first, which names the
account and deletes nothing.

The container runs the built JavaScript, not the TypeScript sources, so there the commands
are `node dist/...`:

```bash
docker compose -f docker-compose.selfhost.yml exec api node dist/accounts/password-reset.js you@example.org
docker compose -f docker-compose.selfhost.yml exec api node dist/admin/promote.js you@example.org
docker compose -f docker-compose.selfhost.yml exec api node dist/accounts/purge.js --list
```

A self-hosted copy makes its first operator with the setup code (see
[Self-hosting](#self-hosting)); `promote` adds more.

## Contributing

Bug reports, fixes and translations are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains
how to set up, the privacy checklist every change goes through, and the five languages every
piece of text ships in. Before your first pull request is merged you sign the
[Contributor Licence Agreement](CLA.md): you keep the copyright, and Deasil receives a
licence.

## Security

Report a vulnerability privately, never in a public issue: [SECURITY.md](SECURITY.md) says
how.

## Licence

Copyright © 2026 Deasil.

AnalyticsTrend is free software: you can redistribute it and modify it under the terms of the
GNU Affero General Public License, version 3 only (AGPL-3.0-only), as published by the Free
Software Foundation. See [LICENSE](LICENSE). It comes with no warranty.

The SDKs in
[deasil-org/analytics-trend-integrations](https://github.com/deasil-org/analytics-trend-integrations)
are MIT-licensed, so the code you add to your own site or app carries no AGPL obligation.

The AnalyticsTrend name and logo are not covered by the licence: [TRADEMARKS.md](TRADEMARKS.md)
says when a copy may keep them.
