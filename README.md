# AnalyticsTrend

Product analytics with no cookies and no personal data. Websites, browser extensions and
anything else that can send an event share one collector and one dashboard, each with an SDK
of its own.

## Privacy promises

What the product does not collect is the product. The promises, the code that keeps each one,
the tests that guard them, and the checklist every change goes through are in
[documentation/privacy-promises.md](documentation/privacy-promises.md).

## Status

Running at [analyticstrend.com](https://analyticstrend.com): the ingestion pipeline, the
dashboard with signup (open on the hosted service, by invite code elsewhere unless
`SIGNUP=open`), the operator pages and the docs. The marketing site and the articles on
analyticstrend.com are not part of this repository.

Known limits:

- **Firefox analytics are opt-out for the end user.** Mozilla accepts analytics only as an
  optional data-collection permission, shown as a toggle at install, and leaves honouring it to
  the extension. The SDK honours it, so Firefox numbers count only people who left it on.
- **Email needs a mail provider.** Password resets, invitations and domain notices are all
  built, but until `SMTP_URL` is set on the server they go to the API's log rather than to
  the person. Invitation links are shown on screen either way, and an operator can pass on a
  reset link from `reset-link` in the meantime.

## The SDKs

The four SDK packages, `@analyticstrend/event-schema`, `sdk-core`, `web` and `extension`,
live in the public repository
[deasil-org/analytics-trend-integrations](https://github.com/deasil-org/analytics-trend-integrations)
(local folder `../analytics-trend-integrations`), MIT-licensed, and are released to npm from
there. This repository installs them from npm like anyone else: the collector and the docs
use `event-schema`, the dashboard measures itself with `web`, and the docs tests check the
guides against the released `web` and `extension`.

A change to the wire contract therefore takes two steps: release `event-schema` from the
public repository, then raise the version here. The privacy promises cover the SDKs too, so
a change made there goes through the same checklist.

## Layout

| Path | What it is |
| --- | --- |
| `apps/api` | The Fastify collector, the Prisma data model, the rollup job, the analytics query module, and the operator CLIs. |
| `apps/web` | The React Router app: signup and sign-in, the dashboard and the operator pages. |
| `apps/docs` | The VitePress guides, served under `/docs`. |

## Getting started

You need **Node 24.22.3** or a later Node 24 (`engines` in `package.json`), pnpm 11 and
Docker; the images run 24.22.3. Node 24 is required and is often not the default on a
machine with several installed — check `node --version` first, because an
older one fails the build and the tests in ways that do not point at the cause.

```bash
cp apps/api/.env.example apps/api/.env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# paste that into SESSION_SECRET in apps/api/.env
pnpm install
docker compose up -d postgres
pnpm --filter api prisma:migrate
```

`pnpm install` fetches the web app's components, `deasil-components`, from its public
repository at the commit `pnpm-lock.yaml` pins.

The environment file comes first on purpose: installing runs `prisma generate`, which
reads `DATABASE_URL`. Installing before the copy still succeeds, but prints a line telling
you to run `pnpm --filter api prisma:generate` once the file exists.

The environment file is gitignored and holds the local Docker credential and the session
cookie key. Skipping the copy makes `prisma generate` fail with `Cannot resolve environment
variable: DATABASE_URL`, and every database-backed test then fails to load rather than to
assert. Its `SESSION_SECRET` and `TWO_FACTOR_KEY` are placeholders, fine on your own
machine; with `NODE_ENV=production` (every Compose file sets it) the API refuses to start
with them, because anyone who read them could forge a session.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm test` | The whole suite. Postgres must be running. |
| `pnpm test:browser` | The browser tests: sign-up and two-factor sign-in, in Chromium. See below. |
| `pnpm typecheck` | Every app. |
| `pnpm lint` | Correctness rules only. Silent when clean. |
| `pnpm lint:all` | Every rule, including style. Noisy by design. |
| `pnpm dev:api` | The collector, watching for changes. |
| `pnpm --filter api provision <account> <project> <extension\|web>` | Creates a project and prints its write key. |

Run the suite on its own. It is not safe against two concurrent whole-suite runs, because
the rollup job deliberately operates across every project. A wave of database connection
failures across unrelated files almost always means Docker stopped rather than that
anything broke.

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

## Operator commands

These change or remove real customer data, so they are CLIs rather than screens. Promotion
in particular must not be reachable from a signed-in session: the admin surface is gated by
the `isOperator` flag, and a way to grant it in-product would let the gate open itself. Run
them from the API container on the droplet, or against a local database in development.

| Command | What it does |
| --- | --- |
| `pnpm --filter api invite <count>` | Mints invite codes and prints them. |
| `pnpm --filter api invite list` | Every code, and which user spent it. |
| `pnpm --filter api promote <email>` | Makes that login an operator. `--revoke` undoes it. |
| `pnpm --filter api reset-link <email>` | Prints a one-hour, single-use password-reset link, for when mail is not configured or did not arrive. |
| `pnpm --filter api geoip` | Downloads the DB-IP country database the collector reads. The Docker build runs it too. |
| `pnpm --filter api referrers` | Downloads the referrer spam blocklist and source mapping the collector reads. The Docker build runs it too. |
| `pnpm --filter api repair-sources [projectId ...]` | Recomputes visitors' sources from the raw events still held (the last 90 days) and rebuilds the Sources report for that window. Idempotent. In the container: `docker compose exec api node dist/analytics/repair-sources.js`. |
| `pnpm --filter api delete-account --list` | Every account with its id, its members and their roles, and its project count. |
| `pnpm --filter api delete-account <accountId>` | Names that account. Deletes nothing. |
| `pnpm --filter api delete-account <accountId> "<account name>"` | Deletes that account with every project, event and rollup it owns, and any login left with no account. |

Deletion takes the account name as a second argument and refuses without an exact match —
the same guard the settings screen puts on deleting one project, for a much larger blast
radius. There is no undo and no soft delete. Run it with the account id alone first: that
names the account and deletes nothing, and `--list` finds the id before you have an operator
account to view it with.

Creating the first operator takes all three, in order: mint a code, sign up through the web
form with it, then promote the address you signed up with. Where `SIGNUP=open`, skip the code. The first operator has to come
from outside the product, and that outside is shell access to the server.

```bash
docker compose exec api node dist/accounts/invites.js 1
# sign up at https://analyticstrend.com/signup with the printed code
docker compose exec api node dist/admin/promote.js you@example.com
```

Removing an account is the same two steps, look then delete:

```bash
docker compose exec api node dist/accounts/purge.js --list
docker compose exec api node dist/accounts/purge.js cmabc123 "Their Account"
```

The container runs the built JavaScript, not the TypeScript sources, which is why these are
`node dist/...` rather than the `pnpm --filter api ...` forms above.

## Licence

Copyright © 2026 Deasil.

AnalyticsTrend is free software: you can redistribute it and modify it under the terms of the
GNU Affero General Public License, version 3 only (AGPL-3.0-only), as published by the Free
Software Foundation. See [LICENSE](LICENSE). It comes with no warranty.

The SDKs in
[deasil-org/analytics-trend-integrations](https://github.com/deasil-org/analytics-trend-integrations)
are MIT-licensed, so the code you add to your own site or app carries no AGPL obligation.
