# Contributing to AnalyticsTrend

Thank you for helping. Bug reports, fixes and translations are all welcome.

## Before you start

- **A bug:** open an issue with what you did, what you expected and what happened.
- **A security problem:** never in an issue. Follow [SECURITY.md](SECURITY.md).
- **An idea for a feature:** write to info@analyticstrend.com first, so that a pull request
  does not go into something that cannot be merged.

## Setting up

[Getting started](README.md#getting-started) in the README has the steps: Node 24, pnpm 12,
Docker for Postgres, and the environment file.

```bash
pnpm test          # the whole suite; Postgres must be running
pnpm typecheck
pnpm lint
pnpm fmt           # oxfmt, 4 spaces
```

The code is formatted with oxfmt, never prettier: `pnpm lint` fails if prettier appears
anywhere.

## Dependencies

Every dependency is an exact version (`1.2.3`, never `^1.2.3`), and `pnpm add` writes it that
way. pnpm installs no release until it has been public for 6 days, so a compromised or broken
release is usually caught first; `pnpm-workspace.yaml` lists the few exceptions, such as a
security fix, and why.

## What every change is checked against

AnalyticsTrend's product is a set of promises about what it does not collect: no cookies on
the people measured, no fingerprinting, the IP address discarded once it has given a country
and a region, and the rest in [the privacy promises](documentation/privacy-promises.md). Every
change goes through that document's checklist, and the pull request template asks its
questions. A change that would break a promise is not merged, however useful.

## Five languages

Everything a person reads, in the dashboard, the API's messages, the emails and the docs, is in
English, French, Spanish, Portuguese and German. A change that adds or changes text changes it
in all five, using the words in [the translation glossary](documentation/translation-glossary.md).
If you write only English, say so in the pull request and the other four will be added before
it is merged.

After changing translated text, refresh the lock of the app you changed, for example
`pnpm --filter web i18n:lock` (also `api` and `docs`).

## Plug-in points

A build of AnalyticsTrend can add plug-ins that run in the same server through points the core
offers: its own routes and pages, word of an account made or about to be deleted, a refusal of a
batch of events, an allowance of members, an hourly run, and its own views in the dashboard.
Its routes ask the core who is signed in and what they may do on an account, so they refuse
exactly what the core's own routes refuse.
This repository runs none: `apps/api/src/plugins.ts`, `apps/web/app/plugins.ts` and
`apps/web/app/plugin-routes.ts` each ship an empty list, and `publication.test.ts` fails if
one doesn't. A plug-in's failure stays its own and never stops the core. When something needs a
point the core doesn't offer, add a general one in `apps/api/src/plugins/` or
`apps/web/app/lib/plugins.tsx`, with a test plug-in using it.

## The contributor agreement

Before your first pull request is merged, you sign the [Contributor Licence Agreement](CLA.md).
A bot comments on the pull request with the sentence to post; posting it is your signature.
You keep the copyright in your contribution; the agreement gives Deasil a licence to use it.

## The name and logo

Forks are welcome under the AGPL. [TRADEMARKS.md](TRADEMARKS.md) says when a copy may keep the
AnalyticsTrend name and logo.
