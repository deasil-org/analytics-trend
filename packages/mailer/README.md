# @analytics-trend/mailer

How AnalyticsTrend sends email, apart from what it says. It holds the types of a message and of something that sends one, and the SMTP sender.

## What it exports

- `Mail<Kind>`, `Delivery` (`"sent"`, `"logged"` or `"suppressed"`), `MailSender<Kind>` and `InlineImage`.
- `createSmtpSender({ url, from, inline })`: an SMTP sender configured by one URL. With no URL it logs the message instead of sending it, and says so. Its `ready()` answers whether a real transport is behind it.
- `sendQuietly(sendMail, mail, log)`: sends mail that follows an action which has already happened, logs a failure rather than throwing, and resolves true only when the message was `"sent"`.

It imports nothing from the apps. The logo and the sender address are given to it, so it carries no brand of its own.

## How it builds

`exports` gives `types` and a `@analytics-trend/source` condition pointing at `src/`, and `default` pointing at `dist/`.

- In development and in tests the API runs with the `@analytics-trend/source` condition (`node --conditions=@analytics-trend/source` for the tsx scripts, `ssr.resolve.conditions` in Vitest, and the end-to-end API launcher), so an edit here shows at once and nothing has to be built first.
- In production the condition is not set, so `node dist/index.js` loads the compiled `dist/`. `pnpm --filter api build` builds this package first, and the API image copies its `dist/`.

A `prepare` script that built `dist/` on install was the alternative. It was not chosen because the Docker dependency stage installs from the manifests alone, before any source is copied, so the script would have nothing to build, and because a built copy left behind would go stale after an edit.
