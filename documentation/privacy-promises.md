# Privacy promises

AnalyticsTrend's product is a set of promises about what it does not collect. Customers repeat
them to Chrome Web Store and Mozilla reviewers, paste them into privacy policies, and show them
to their own users. A change that breaks one quietly makes every one of those statements false.

So these are requirements, not aspirations. Every change is checked against them (§3), and
each is held by a test wherever a test can hold it.

The SDKs live in the public repository
[deasil-org/analytics-trend-integrations](https://github.com/deasil-org/analytics-trend-integrations)
(local folder `../analytics-trend-integrations`). Paths below that start with `packages/` are
in that repository; every other path is in this one. A change to an SDK goes through the same
checklist, made there.

"The people measured" means the visitors and users of a customer's site or extension. The
customers themselves, who sign in to the dashboard, are covered in §2.

## 1. The promises

### 1.1 No cookies on the people measured

- **Stated in:** the home page, the docs footer, and [store policy](../apps/docs/guide/store-policy.md).
- **Kept by:** by default the web SDK keeps nothing on the device at all (§1.2). With a
  project's Storage on, it keeps its identifier in the site's `localStorage`; an extension
  keeps its own in the extension's storage. Never in a cookie. The collector sends no
  credentials and sets no cookie.
- **Guarded by:** `apps/api/src/privacy.test.ts` ("never sets a cookie").

### 1.2 No identifier lasting beyond a day is made from the device

- **Stated in:** the home page, the docs, and store policy ("canvas or otherwise").
- **Kept by:** a website project's Storage setting, off by default.
  - **Off:** nothing is stored on the device. The collector makes the visitor's ID as
    `"d_" + SHA-256(day secret, project, IP address, User-Agent)`, cut to 22 characters
    (`apps/api/src/collect/day-visitor.ts`). The day secret is 32 random bytes for each UTC
    day, kept in `DaySecret` and deleted once the day is over: by the next day's first batch,
    or by the hourly rollup (`analytics/rollup.ts`) if no batch comes first. No one, us
    included, can then link a past day's visitors to anyone. The visitor-day is marked
    `UserDay.dayOnly`, and the reports leave it out of retention and new vs returning. The
    server follows the setting whatever the snippet sends: a stored ID sent to a project with
    Storage off is replaced by the day's hash.
  - **On:** the web SDK keeps a random UUID in `localStorage`, derived from nothing about the
    device (`packages/sdk-core`, `packages/web`). Extensions and apps always send their own
    random ID; the setting does not apply to them.

  Either way the ID is scoped to one project, so it can never be joined across sites or
  extensions. Browser, OS and device are **families only**: no versions, models, screen sizes,
  fonts, languages or time zones (`apps/api/src/collect/device.ts`).
- **Guarded by:** `device.test.ts`, which checks that only families come out;
  `collect/day-visitor.test.ts` (the same visitor on one day gets one ID and another day's
  secret another; one secret a day; yesterday's secret is deleted; new projects store
  nothing); `analytics/rollup.test.ts` (a finished day's secret is deleted by the hourly run); and `collect/day-visitor-ingest.test.ts` (a stored ID sent to a project with
  Storage off is replaced; an app batch keeps its own ID).

### 1.3 The IP address resolves a country and a region, then is discarded

- **Stated in:** the home page ("The IP resolves a region, then is discarded"), What it
  collects, store policy, the collector API page and the docs home.
- **Kept by:** `collect/routes.ts` reads the address for `lookupLocation` and, for a
  website batch counted without storage, for the day's hash (§1.2), whose result alone is
  kept. Nothing downstream receives the address itself. No column holds it. The one other use is the sender's share of a
  project's rate (`collect/rate-limit.ts`, `SENDER_RATE`): the address and the project are a
  key in the API's memory, forgotten within a minute of the sender stopping, never written
  anywhere. `UserDay` keeps the country code and the region
  (a state, province or territory) by name, written together from one lookup. Nothing finer
  is read: the database also holds a city and a position, and `toLocation` ignores both. The
  region itself is kept only when `collect/regions.ts` lists it, for 21 countries, because
  the database's region is a municipality or town in about 25 others (Slovenia, Malta,
  Latvia's "Riga") and occasionally a town even in a listed country (France's overseas "Le
  Marin"). So no town is ever stored. A few listed regions are cities in their own right,
  such as the District of Columbia, Berlin or Mexico City, and the docs say so. The
  request logs record a method and a route, never the connecting address
  (`apps/api/src/logging.ts`, and `apps/web/server.ts` with `logPath`). The edge Caddy has no
  `log` directive, so it keeps no access log.
- **Guarded by:** `logging.test.ts` (no address or forwarded address in the log),
  `privacy.test.ts` (no address column, and no column finer than a region), `geo.test.ts`
  (the city and position are never read, and an unlisted region is dropped, against the real
  file too), `regions.test.ts` (the table's shape), `country.test.ts` (the address is in no
  stored row), and `apps/docs/disclosures.test.ts` (every country in the table is named on
  What it collects).

### 1.4 The User-Agent is reduced to families, then discarded

- **Stated in:** What it collects, and the store-policy table.
- **Kept by:** `classifyUserAgent` runs once per request. Only its three families reach
  `UserDay`, and the headers go no further, except into the day's hash for a website batch
  counted without storage (§1.2), whose result alone is kept. A native app, whose User-Agent names no system,
  may declare `os` and `deviceType` in its batch: only values from event-schema's
  `APP_OS` and `DEVICE_TYPES` lists are kept, the same families and nothing finer, and only
  when the User-Agent gave none.
- **Guarded by:** `logging.test.ts`, `privacy.test.ts` and `device-route.test.ts`.

### 1.5 Only what is listed is captured from a page

- **Stated in:** [the web SDK reference](../apps/docs/reference/web-sdk.md) and What it collects.
- **Kept by:** `packages/web/src/capture.ts`. The referrer becomes its hostname only.
  Only the named campaign parameters are read, never the rest of the query string. A click
  identifier is recorded by name, never by value. `init({ autoCapture: false })` turns all of
  it off. `packages/web/src/links.ts` keeps the link events, each off until a site
  turns it on: `$host` is a link's hostname only, never its path or query; `$file` is a file's
  name only; an email or phone link sends no address or number. `packages/web/src/engagement.ts`
  (0.6.0) sends `page_engagement` with `$engaged_ms`: how long the page was visible, counted
  only while it is, never under a second or over 30 minutes in one event, and nothing else. It
  is on with auto-capture and off with `engagement: false`. `packages/web/src/forms.ts` (0.7.0)
  sends `form_submit` when a form is submitted, off until a site turns on `formSubmissions`:
  `$form` is the form's `id` or `name` attribute only, never a field, a value or the form's
  action.
- **Guarded by:** `capture.test.ts`, `links.test.ts`, `navigation.test.ts`,
  `engagement.test.ts` and `forms.test.ts`.

### 1.6 Credentials are never stored or logged in the clear

- **Kept by:** invitation, password-reset and email-confirmation tokens are stored only as
  SHA-256 hashes. Logs mask URLs: the API logs route patterns, and the web server drops the
  query string and masks opaque segments. The site's own analytics records paths as routes,
  so `/invitations/<token>` becomes `/invitations/:token` (`apps/web/app/lib/analytics.ts`).
  Without a mail provider, a production server logs only an email's recipient and subject,
  never its text or link (`apps/api/src/mail/send.ts`). Two-factor sign-in (`apps/api/src/two-factor/`) stores each login's authenticator secret only
  encrypted, with AES-256-GCM under its own key, `TWO_FACTOR_KEY`; recovery codes and the
  links that reset a lost authenticator only as SHA-256 hashes. No code, secret or recovery code
  is ever logged, emailed, put in a URL or sent to the site's own analytics; the trusted-browser
  cookie holds only the login's id and when it was issued, signed.
- **Guarded by:** `invitations.test.ts`, `password-reset.test.ts`,
  `email-confirmation.test.ts`, `logging.test.ts`, `mail/send.test.ts`, `apps/web/app/lib/analytics.test.ts`, and
  in `apps/api/src/two-factor/`: `crypto.test.ts` (the secret opens only with its key),
  `store.test.ts` (sealed secret, hashed codes), `reset.test.ts` (hashed link token, no code in
  any email) and `trust.test.ts` (the cookie cannot be altered or forged).

### 1.7 No remote code in extensions

- **Stated in:** the home page, the docs home, and store policy.
- **Kept by:** the extension SDK is a bundled package. It fetches no script at runtime, and
  the only thing it sends over the network is data, to the documented endpoint.

### 1.8 Consent signals are honoured

- **Stated in:** What it collects, store policy, and both SDK references.
- **Kept by:**
  - Firefox's data-collection consent: the extension SDK drops events, rather than queueing
    them, while consent is off (`packages/extension/src/consent.ts`).
  - Firefox's separate location toggle, `locationInfo`: while it is off, the extension SDK
    marks every batch `location: false` and the uninstall link `l=0`, and the collector then
    does not look the address up at all (`collect/routes.ts`). The check happens at send time,
    since that is when the address is read, and a check that fails counts as declined.
  - The extension's own switch: `initBackground`'s `consent` option is asked before every event
    and send, alongside the two above. While it says no, nothing is sent or stored, no
    identifier is created and the uninstall link is cleared, and `consentChanged()` makes the
    link follow a change at once. Firefox's permission listener respects it too
    (`packages/extension/src/index.ts`).
  - Global Privacy Control, honoured by default in both SDKs
    (`packages/web/src/index.ts`, `packages/extension/src/index.ts`). A
    browser sending it sends nothing and gets no identifier. An extension's uninstall URL is
    cleared the moment collection stops being allowed, by the signal or by withdrawn consent.
    For extensions this is best effort, and every public claim must say so: Firefox and Brave
    show the signal to an extension's background, Chrome does not. Customers can switch this off with `respectGlobalPrivacyControl: false`;
    `clearDataOnGlobalPrivacyControl` also deletes what was stored before.
- **Guarded by:** the "Global Privacy Control" tests in both SDKs' `index.test.ts`, the
  location tests in the extension SDK's `consent.test.ts` and sdk-core's `client.test.ts`, "a
  declined location" in `apps/api/src/collect/country.test.ts`, "the extension's own consent
  switch" in the extension SDK's `index.test.ts`, and `apps/docs/disclosures.test.ts`.

### 1.9 Retention and location

- **Stated in:** What it collects, the limits page, store policy, and the dashboard's settings.
- **Kept by:** raw events are deleted after 90 days, and daily totals are kept. The hosted
  service's data is in Canada. A user-day's version keeps the time of the event it came from
  only while a batch for that day can still arrive: the hourly rollup clears it after 8 days
  (`analytics/rollup.ts`), so no time of activity outlives the raw events.
  On analyticstrend.com, an account with no plan has its events and daily totals removed 60 days
  after its trial or subscription ended, after emails at days 0, 30 and 53; its projects stay.
  analyticstrend.com's own build does this through the core's `removeCollectedData`
  (`accounts/purge.ts`). A self-hosted copy has no plans and removes nothing for this.

### 1.10 Reports are shared only through account membership

- **Kept by:** every read route authorizes a member's role. There are no public links and no
  embeds: a report is for the account's members, by decision.
- **The live demo** shows two projects of made-up data generated by the server. No customer
  project can be shown there: only a command run on the server marks a project as a demo, and
  the demo routes read nothing else.
- **Guarded by:** `apps/api/src/demo/routes.test.ts`, which checks that every demo route answers
  404 for a project not marked as a demo, and that only the setup command writes the mark.

### 1.11 The disclosures stay true

- **Stated in:** everything above is what customers copy. The lists that must name every kind
  of data collected are: What it collects (`apps/docs/guide/what-is-analyticstrend.md`), the
  store-policy table, the collector API page, and the web SDK reference. An app's screen names (`$screen`) are named in What it
  collects and the collector API page; the store-policy table is for extensions, which send none.
  A website's form submissions (`form_submit`, `$form`) are named in What it collects, the
  collector API page and the web SDK reference, and not in the store-policy table, for the same
  reason.
  The legal documents at `/terms`, `/privacy`, `/dpa` and `/refunds` (`apps/web/app/routes/`)
  repeat the retention, the location, the sub-processors and the absence of server access logs:
  a change to any of those changes them too.
- **Guarded by:** `apps/docs/disclosures.test.ts`, which checks that What it collects and the
  store-policy table name the same kinds of data, and that What it collects, the collector API
  page and the web SDK reference name how long a page was visible (websites only, so not the
  store-policy table, which is for extensions).
  `apps/web/app/routes/legal.test.tsx` holds the privacy policy and the DPA to the retention
  (90 days, 60 days, backups 7 days), Canada, and the sub-processors.

### 1.12 Funnels, journeys and visits show totals only

- **Stated in:** the reports guide, and What it collects.
- **Kept by:** `apps/api/src/funnels/count.ts`. A funnel is counted from the raw events already
  held, over at most the last 90 days, within a window of at most 7 days from its first step. It
  answers one count per step: never a visitor, an identifier or a path. A step reached by fewer
  than 5 visitors is withheld, and so is any percentage that would reveal it. Goals add no
  collection either: `DailyGoal` holds totals per day and value, never an identifier. Journeys
  (`apps/api/src/journeys/`) are counted the same way, from the same 90 days: one count per
  step, per move and per "ended here", never a visitor, an identifier or one visitor's path, and
  anything under 5 visits is withheld or folded into Other. Their two-minute cache holds those
  grouped counts only. Visits (`apps/api/src/visits/`) are formed from the same raw events:
  `DailyVisit` holds visits, bounces and visible seconds per day and value, never an
  identifier, and under a filter they are counted from the raw events of the same 90 days. A
  row of fewer than 5 visits shows its count only, with bounce rate and duration withheld.
- **Guarded by:** `apps/api/src/funnels/count.test.ts` (no identifier in a response, counts of
  1 to 4 withheld, the 90-day cut and the window), `apps/api/src/goals/rollup.test.ts` (no
  identifier stored), `apps/api/src/journeys/build.test.ts` and `count.test.ts` (withholding,
  folding, no identifier in an answer), and `apps/api/src/visits/figures.test.ts` and
  `rollup.test.ts` (withholding under 5, totals only).

### 1.13 Raw events leave only with an Admin, and without their identifiers

- **Stated in:** the reports guide, and What it collects.
- **Kept by:** `apps/api/src/export/events.ts` and `export/routes.ts`. Only an Admin can
  download the raw events, and only those still held: the last 90 days. Each export draws a new
  random key, and each visitor's identifier is replaced by an HMAC of it under that key, so a
  token matches within its own file and nowhere else: not in another export, and not in the
  visitor's browser. The key is never stored, and the server's log of each export holds who,
  which project, the range and the number of rows, never the data or a token. The report tables
  export the totals the screens already show.
- **Guarded by:** `apps/api/src/export/routes.test.ts` (Read and Write refused, no stored
  identifier in a file, two exports giving one visitor different tokens, the 90-day cut, and the
  log line).

### 1.14 AI clients read totals, through a connection you control

- **Stated in:** the Connect an AI assistant guide, the reports guide, What it collects, and
  the privacy policy (what is held for a connected app).
- **Kept by:** `apps/api/src/tokens/`, `apps/api/src/oauth/` and `apps/api/src/mcp/`. An AI
  client connects either with a personal access token or by signing in (an OAuth connection,
  which is an access token too). Either is made only by an Admin or a member an Admin allowed,
  expires within 6 months at most, counts toward the ten a member may have in an account, and can
  be revoked at any time; turning the permission off, or removing the member, deletes their
  tokens and connections. Only the SHA-256 of a secret is stored: a pasted token, and the access
  and refresh tokens of a connection, and the one-use code an approval gives the app, which lives
  60 seconds and is deleted once exchanged, by the next approval or exchange after it expires, or
  with the owner's membership. An exchanged code leaves only its hash, the connection it made and
  when it was used, deleted by the next approval or exchange once 5 minutes past the code's
  expiry, so that a second use can end that connection. For a connection the app's name and the
  host it returns to, the access chosen, the expiry and when it was last used are held too, until
  it is revoked by its owner or an Admin, the same app connects again, the owner's access tokens are turned off, or the
  owner leaves the account. Nothing deletes an expired connection: it stays listed as expired. Tokens are
  accepted at `/mcp` and nowhere else, an OAuth access or refresh token is refused by every
  `/api` route, and the session cookie is never read at `/mcp`. The server answers only with the
  aggregates the report routes answer, through the same code: never raw events, never an
  identifier, and a funnel step under 5 visitors is withheld. `describe_project` names a property
  value only when 5 or more visitors sent it, and `check_install` answers with event names and
  counts alone. Its only writes create projects, and create and change goals and funnels, within
  the owner's role at the time of the call; nothing is deleted. The one write key it answers with
  is a project's it has just created: public by design, it can only send events. Its log holds
  the token's id and the tool, never a secret or the answer.
- **Guarded by:** `apps/api/src/tokens/tokens.test.ts` and `routes.test.ts` (the permission,
  the expiries, the hash, the cascade), `apps/api/src/oauth/grants.test.ts` (a connection refused
  once revoked, expired or its owner's switch is turned off; a refresh token or code used twice
  ends the connection; a used code keeps its hash, the connection and when, and is swept),
  `authorize.test.ts` (a member without the switch cannot complete approval, a Read member cannot approve `manage`, an expired code is deleted, and leaving the account deletes
  the member's codes), `clients.test.ts` and `fetch-document.test.ts` (the
  metadata fetch refusing private and loopback addresses), `apps/api/src/mcp/routes.test.ts` (401
  without a token, the session cookie ignored, every `/api` route refusing a token of either
  kind), `read-tools.test.ts` (answers equal the routes', no stored identifier in any answer, the
  withheld step), `apps/api/src/mcp/describe.test.ts` (a seeded project with values sent by 1, 4
  and 5 visitors names the third only), `write-tools.test.ts` (read tokens and Read members
  refused, a project made only in the token's account) and `apps/web/app/routes/legal.test.tsx`
  (the privacy policy says what is held for a connected app, in every language).

### 1.15 The language is reduced to its primary language, then discarded

- **Stated in:** What it collects, the store-policy table, and the collector API page.
- **Kept by:** `languageOf` (`apps/api/src/collect/language.ts`) runs once per request. Only a
  code from its fixed list, such as `pt` from `pt-BR`, reaches `UserDay`; the region part, the
  rest of the preference list and the header itself go no further.
- **Guarded by:** `language.test.ts` (the reduction and the fixed list) and
  `language-route.test.ts` (what is stored, and that a refusal never echoes the header).

### 1.16 Imported history is daily totals, and its access is held only while it runs

- **Stated in:** the Import history guide (`apps/docs/guide/import.md`), the capabilities page,
  the privacy policy (what is held) and the DPA (what is processed), in every language.
- **Kept by:** the imports store daily totals only (`ImportedDay`, `ImportedEvent`: visitors,
  views, visits, bounces, seconds, event counts), never an identifier, a city, a version or
  anything per visitor; regions pass only through `collect/regions.ts`'s list, as collected ones
  do (promise 1.3). The Google tokens or Fathom token an import reads with are sealed with the
  two-factor key in `ImportCredential`, never logged or sent back, and deleted when the import
  ends, fails or is deleted (`apps/api/src/imports/job.ts`, `routes.ts`); a sign-in left
  unfinished is dropped after an hour.
- **Guarded by:** `imports/routes.test.ts` (no credential in any response or log line),
  `imports/job.test.ts` (the credential is gone at the end, and a failure keeps nothing),
  `imports/labels.test.ts` (an unlisted region is dropped) and `apps/web/app/routes/legal.test.tsx`
  (the privacy policy and the DPA in every language).

### 1.17 Webflow access is held only while the script is on the site

Changed on 2026-12-03, at Webflow's Marketplace review: an app must keep the access it needs to
take its code off a site when it is uninstalled, so the token is no longer revoked once the
script is added.

- **Stated in:** the Webflow guide (`apps/docs/guide/install-webflow.md`), the Webflow page
  (`apps/web/app/routes/webflow.tsx`), the privacy policy (what is held) and the DPA (what is
  processed), in every language.
- **Kept by:** the token Webflow gives our app is sealed with the two-factor key in
  `WebflowSite`, one per site, with only the site's id and name beside it, never tied to an
  AnalyticsTrend login, never logged or sent back. It is used only to add, change or remove our
  script, when the site's owner comes from Webflow, and to ask Webflow once a day whether it
  still holds. It is revoked and deleted on **Remove**; deleted once Webflow refuses it (the app
  uninstalled or its access revoked); replaced, and the old one revoked, when the owner allows
  access again; and revoked and deleted after an hour if the script was never added
  (`apps/api/src/webflow/routes.ts`, `sweep.ts`). A browser Webflow sent may act on the site
  for an hour. Nothing about the site's visitors passes through it: the
  script it adds is the same one the tag gives. Link clicks and downloads are off on it until
  the site's owner ticks them; then it carries the tag's own two attributes for them, as the
  WordPress plugin does, and they send only what 1.5 lists. When a call to Webflow fails, the log
  records only what Webflow answered (its status and its reason, or how many sites it named) and
  to which call, with Webflow's ids masked. Webflow's reason can quote only what we sent it: the
  script's address, its hash, the public write key and those two attributes.
- **Guarded by:** `webflow/routes.test.ts` (no token in any response or log line, a failure's log
  line holding only Webflow's answer, one per site, none after a removal, none an hour old
  without the script, none once Webflow refuses it, link events only when asked), `webflow/client.test.ts` (their attributes only when
  ticked, and read back for Change) and `apps/web/app/routes/legal.test.tsx` (the privacy policy
  and the DPA in every language).

## 2. What these promises do not cover

- **Customers signing in.** The dashboard keeps a signed session cookie for a signed-in
  customer, which is strictly necessary. It holds only ids. Customers' email addresses are
  stored because they are logins.
- **Failed sign-ins.** To stop passwords being guessed, the API counts failed sign-ins for 15
  minutes, per email and per network address (`apps/api/src/accounts/sign-in-limit.ts`). It
  holds neither: each is a keyed hash, in memory only, under a key made at start and never
  written down. The dashboard passes the visitor's address to the API for this alone. Guarded
  by `sign-in-limit.test.ts` (no email or address among the keys) and
  `apps/web/app/routes/auth-screens.test.tsx`.
- **The signup flag.** Signing up, signing in or creating a project sets `at_just` for one minute,
  alongside the session cookie, so the next page can count it. It
  holds only the name of what happened, and the page that reads it removes it. The public
  pages still set no cookie.
- **Where the cookie claim stops.** The dashboard's cookie is set only when a customer signs in
  or signs up; the public pages set none. So the home page says "No cookies — None on your
  visitors or users", not "None, anywhere", which was false for a signed-in customer. Any new
  cookie claim is scoped the same way. Guarded by `apps/web/app/routes/marketing.test.tsx`.
- **The language choice.** A visitor who picks a language in the switcher has it kept in their
  own browser's `localStorage` (`analyticstrend.language`), as the theme is, never in a cookie,
  so the public pages still set none. The landing script reads that choice in the browser, and
  follows it on every English page of the site, the demo and the docs, so a choice made on any
  of them holds on all; with nothing chosen, it moves a first visit to the browser's language
  from `navigator.languages`. Either way it sends nothing. A login's language is stored on the login, like its time zone: a customer's setting,
  not data about anyone they measure. Signed in, the dashboard copies it into the same
  `localStorage` key, and every switcher also posts the choice to `/language`, which changes the
  login's language when the request carries a session, and otherwise stores nothing and sets no
  cookie. Guarded by `apps/web/app/i18n/landing.test.ts` and
  `apps/web/app/routes/language.test.ts`.
- **The demo's pass.** To open the live demo signed out, a browser keeps a pass in its own
  `localStorage` (`analyticstrend.demoPass`), never in a cookie, so the public pages still set
  none. The pass is the time it stops being good and the server's signature on
  that time, and nothing else. The time is the end of the hour after the one it was asked in,
  so everyone who asks within the same hour holds the very same value: it cannot tell one
  visitor from another, and it is not tied to anything the visitor does. It is sent only to
  analyticstrend.com, with requests for the demo: in a header for a screen's data, and in the
  address of a page, where the server takes it out before the app sees it and the page's first
  script takes it out of the address bar before anything else runs. So it is in no link the
  app draws, in no address our own analytics records, and in no log: the web server logs no
  query string and no header, and the proxy keeps no access log. Someone signed in is asked
  for no pass. Guarded by `apps/web/app/lib/demo-pass.server.test.ts` (the same pass for
  everyone that hour), `demo-door.server.test.ts` (the app is given the address without it),
  `demo-pass.test.ts` (out of the address before anything else, and never left on a link)
  and `apps/web/app/routes/legal.test.tsx` (the policy says so in every language).
- **The demo's limits.** The door counts demo screens, and requests for a pass, for each
  network: by a keyed hash of the address, held in memory for five minutes under a key made
  when the process starts and written nowhere, as the signup limit holds its own for a day
  (`apps/web/app/lib/signup-limit.server.ts`). The address itself is never held, stored or
  logged, and a restart forgets every count. The privacy policy says so beside the signup
  limit. Guarded by `signup-limit.server.test.ts` and `legal.test.tsx`.

## 3. Checklist for every change

Answer these before writing the code, and again before calling the change done.

1. **Does it collect, derive, store or log anything new about the people measured?**
   - If it does, make it a family or an aggregate, never a raw value.
   - Add it to every list in §1.11, and to `KINDS` in `apps/docs/disclosures.test.ts`.
2. **Does it add a column, event property, log field or error message?**
   - None of them may hold an IP address, a User-Agent, a full URL or query string, a full
     referrer, a token, or an email address of a person being measured.
   - `privacy.test.ts` lists the forbidden column names. Extend it if a new spelling appears.
3. **Does it log?**
   - Use `request.log` with the configured serializers.
   - Never log `request.headers`, `request.ip`, `request.url`, a request body from
     `/v1/collect`, or an object containing any of them.
4. **Does it add a route with a secret in its path?**
   - The API logs route patterns, so a parameter is masked automatically.
   - The web server masks opaque segments of 20 or more characters. A shorter secret needs its
     own masking and a test.
5. **Does it add an identifier, or join data across projects or accounts?** Stop, and raise it
   with the maintainers first.
6. **Does it touch the extension SDK?** No code may be fetched at runtime, and consent must
   still be honoured.
7. **Does it change a public claim?** Change the claim and the code together, and say so in the
   commit.

If a change needs a promise to bend, the change waits for the maintainers' decision. The promise
does not quietly give way.
