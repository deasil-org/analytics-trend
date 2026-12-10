---
description: How to run your own copy of AnalyticsTrend, free and open source under the AGPL-3.0, with Docker Compose on your own server and domain, from install to upgrades.
---

# Self-hosting

AnalyticsTrend is open source under the [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE),
and you can run your own copy for free, on your own server and domain. A self-hosted copy has
every feature, with no plans, no monthly limits and no billing, and it never sends anything to
analyticstrend.com.

This guide goes from an empty server to your first counted event, then covers email, your own
logo, backups and upgrades.

## What you need {#what-you-need}

- A server with **Docker Engine** and the **Docker Compose** plugin, and **git**.
- A **domain** or subdomain, such as `analytics.example.org`, whose DNS points at the server.
- Ports **80** and **443** open to the internet. Caddy, which comes with the copy, fetches and
  renews the HTTPS certificate for your domain by itself. Visitors reach it directly: a load
  balancer or CDN in front of it would make every visitor share that proxy's address, and with
  it the location and the per-address share of the event rate.
- An **SMTP account** for email, from any provider. You can start without one; see
  [Email](#email).

## Install {#install}

Clone a release and make your settings file from the example:

```bash
git clone --branch v1.1.0 https://github.com/deasil-org/analytics-trend.git
cd analytics-trend
cp .env.example .env
```

## Configure {#configure}

Open `.env` and fill it in. Generate each of the two keys with this command, once for each:

```bash
openssl rand -hex 32
```

These settings are required. Without them the copy does not start, and it says which is missing.

| Setting | What it is |
| --- | --- |
| `SESSION_SECRET` | The key sign-in sessions are sealed with: 64 hex characters from the command above. Changing it signs everyone out. |
| `TWO_FACTOR_KEY` | The key each login's authenticator secret is sealed with, generated the same way and different from `SESSION_SECRET`. Set it once: changing it voids every login's authenticator. |
| `DOMAIN` | Your domain, such as `analytics.example.org`. Caddy serves it over HTTPS. |
| `APP_URL` | The address people open your copy at, such as `https://analytics.example.org`. |
| `MAIL_FROM` | The sender of your copy's emails, on a domain of your own, such as `Analytics <no-reply@example.org>`. |
| `ORGANISATION_NAME` | The organisation that runs this copy, named on its pages and in its emails. |
| `ACCEPT_TERMS` | `yes`, once you have read and accept the [self-hosting terms](https://analyticstrend.com/self-hosting-terms). |

These are optional:

| Setting | What it is |
| --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | The database's user, password and name. The database is reachable only inside the copy, but set a password of your own. |
| `SMTP_URL` | Your mail provider, such as `smtp://user:password@smtp.example.org:587`. See [Email](#email). |
| `TERMS_URL`, `PRIVACY_URL` | Your own terms and privacy policy, linked from the sign-up page. Set both or neither. With neither, the sign-up page says that your organisation is responsible for the data. |
| `BRAND_LOGO`, `BRAND_LOGO_DARK`, `BRAND_COLOUR` | Your logo and main colour. See [Branding](#branding). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | An OAuth client of your own in Google Cloud, so projects can [import from Google Analytics](/guide/import). Its redirect address is your `APP_URL` followed by `/import/google`. Without them, the Google import is not offered; Plausible and Fathom imports work either way. |
| `EDITION`, `DEMO` | Leave both empty. The self-hosted Compose file always runs a self-hosted copy, and the demo is for analyticstrend.com. |

## Start it {#start}

```bash
docker compose -f docker-compose.selfhost.yml up -d --build
```

The first start builds the images, which takes a few minutes. The database, the API, the
dashboard and Caddy then run in the background, and start again with the server.

## The first sign-in {#first-sign-in}

On its first start the API writes a setup code to its log. Find it with:

```bash
docker compose -f docker-compose.selfhost.yml logs api | grep "No login yet"
```

The line gives the address of your sign-up page and a code that starts with `SETUP-`. Open that
address, sign up with the code, and set up
two-factor sign-in, which every login has.

That first login is your copy's **operator**: an Admin of its first account, and the only one
who can open the operator pages at `/admin`. Once it exists, the setup code is spent and sign-up
closes. Everyone else joins by invitation.

Then create a project, add the snippet the dashboard gives you to your site or extension, and
watch the first events arrive in **Reports**.

## Inviting people {#inviting}

In **Account → Members**, choose **Invite someone**, enter the address and pick a role. The
invitation is emailed, and its link is also shown to you once, to copy and send yourself if mail
is not set up yet. [Members and roles](/guide/members-and-roles) explains what each role can do.

## Branding {#branding}

Your copy can show your logo and your colour in place of AnalyticsTrend's:

1. Put your logo files in the `brand` folder beside `.env`: SVG, PNG or WebP.
2. Name them in `.env` as `/brand/` and the file name, for example `BRAND_LOGO=/brand/logo.svg`,
   and `BRAND_LOGO_DARK=/brand/logo-dark.svg` for dark mode. Without a dark logo, the same one is
   used in both.
3. Set `BRAND_COLOUR` to your main colour, such as `#0a7d4f`. In a theme, light or dark, where it
   would make text hard to read, AnalyticsTrend's colours are used instead, and the API's log
   says so.
4. Apply the change:

```bash
docker compose -f docker-compose.selfhost.yml up -d
```

Logos are files only: the dashboard loads images from itself alone. A copy that keeps
the AnalyticsTrend name keeps its "Powered by AnalyticsTrend" line;
[the name and logo policy](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md) says when a copy may keep the name.

## Email {#email}

Your copy sends email for invitations, password resets, confirmations, two-factor resets and the
weekly reports. Set `SMTP_URL` to your provider's address, with port 587, or `smtps://` and port
465:

```text
SMTP_URL=smtp://user:password@smtp.example.org:587
```

Send from your own domain in `MAIL_FROM`, and set up that domain's SPF and DKIM records as your
provider asks, so that the mail is not marked as spam.

Without `SMTP_URL`, no email is sent, and you can still invite people: copy each invitation's
link when it is shown. The API's log names each one, without its link, so no
sign-in link ever sits in a log. To sign someone in, such as yourself after a lost password,
make a one-hour link with:

```bash
docker compose -f docker-compose.selfhost.yml exec api node dist/accounts/password-reset.js you@example.org
```

## AI assistants {#ai-assistants}

Your copy has its own MCP server, at your `APP_URL` followed by `/mcp`, such as
`https://analytics.example.org/mcp`. [Connect an AI assistant](/guide/connect-ai) works the
same way with that address in place of analyticstrend.com's.

## Backups {#backups}

Everything your copy counts is in its database. Back it up regularly, and before every upgrade:

```bash
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > analytics-backup.sql
```

Keep a copy of `.env` too, somewhere safe: without its `TWO_FACTOR_KEY` nobody can sign in with
their authenticator, and without its `SESSION_SECRET` everyone is signed out. Keep the `brand`
folder if you use one.

To restore a backup, start a new copy's database on its own, restore into it, then start the
rest:

```bash
docker compose -f docker-compose.selfhost.yml up -d postgres
docker compose -f docker-compose.selfhost.yml exec -T postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"' < analytics-backup.sql
docker compose -f docker-compose.selfhost.yml up -d --build
```

## Upgrading {#upgrading}

New versions are tagged releases on [GitHub](https://github.com/deasil-org/analytics-trend/releases),
each with notes on what changed. To upgrade, back up first, then fetch the release and rebuild:

```bash
git fetch --tags
git checkout v1.0.1
docker compose -f docker-compose.selfhost.yml up -d --build
```

Put the release you are moving to in place of `v1.0.1`. The API updates the database by itself
when it starts. Security fixes go into the latest release, so stay on it.

## The terms {#terms}

Two sets of terms apply to a self-hosted copy:

- **The code** is licensed under the [GNU AGPL-3.0](https://github.com/deasil-org/analytics-trend/blob/master/LICENSE).
  You may run it, change it and share it. If you change it and let other people use it over a
  network, offer them your changed source code too.
- **Running it** is under the [self-hosting terms](https://analyticstrend.com/self-hosting-terms),
  which you accept with `ACCEPT_TERMS=yes`. You run your copy and are responsible for the data
  it holds, the privacy law that applies to it, its security and its backups. Deasil receives
  nothing from it.

The AnalyticsTrend name and logo are covered by [the name and logo policy](https://github.com/deasil-org/analytics-trend/blob/master/TRADEMARKS.md).

## What a copy never does {#what-it-never-does}

- It never sends anything to analyticstrend.com, or to anyone but the mail provider you choose.
  Building the images downloads the location database and the referrer lists once; the running
  copy fetches nothing.
- It has no plans, no monthly limits and no billing. The safeguards stay, as on the hosted
  service: 50 events a second per project and 200 event names, for example.
- It keeps every [privacy promise](/guide/what-is-analyticstrend) the hosted service does: no
  cookies on the people measured, no fingerprinting, and the IP address discarded once it has
  given a country and a region.
