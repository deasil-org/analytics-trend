---
description: "What AnalyticsTrend measures for websites, browser extensions and apps, with every number that bounds it: goals, funnels, journeys, how long data is kept, plans, members and tokens."
---

# Capabilities and limits

What every project can do, and the numbers that bound it. Each number is enforced in the
product; the docs' own tests read most of them from the code, so this page and the product
cannot drift apart. What the collector accepts, event by event, is on
[Collector limits](/reference/limits).

## Projects and kinds

| What | Detail |
| --- | --- |
| Projects | Unlimited, on every plan |
| Kinds | A website, a browser extension, or an app: mobile, desktop, server or game |
| Every kind gets | Events, goals, funnels, journeys, retention, locations, devices and languages, CSV export and MCP, and versions once a version is sent |
| A website adds | Pages and entry pages, sources, referrals and campaigns, visits, bounce rate and visit duration |
| An extension adds | Installs and uninstalls, in Chrome, the other Chromium browsers and Firefox |
| An app adds | Screens and first screens |

A website and an extension are measured by their SDKs; an app sends its events over HTTP, with
no SDK (see [Install in an app](/guide/install-app)).

## Reports

| Report | What it does | Bounds |
| --- | --- | --- |
| [Goals](/guide/goals) | An event, an event with one property, or a page or pages under one, with conversions, completions and conversion rate, and an event goal's revenue in one currency | Up to 20 a project. A new goal counts from the last 90 days. Revenue from fewer than 5 conversions is withheld |
| [Funnels](/guide/funnels) | Goals in order, and how many visitors carried on at each step | Up to 10 a project, each of 2 to 8 steps, within 1 hour, 1 day or 7 days |
| [Journeys](/guide/journeys) | What visits do in sequence, from the start, after a step, or before one | 3 to 8 steps, 3 to 10 rows a step |
| [Retention](/guide/reports#retention) | Weekly cohorts by first visit, and how many came back each week after | Needs one full week |
| [Sources](/guide/reports#sources) | Channel, source, medium, campaign, content and term, with visits, bounce rate, duration and a goal's conversions | One source per visitor a day, the first seen |
| [Locations](/guide/reports#locations) | Countries, and regions in 21 of them | |
| [Devices](/guide/reports#devices) | Browser, operating system and device type, by family | Never a version |

Every report takes a range of 7, 30 or 90 days, 12 months, all time or custom days, and every
filter, and compares the range with the one before it.

## How long what is kept

| Data | Kept | So |
| --- | --- | --- |
| Daily visitor counts, by every dimension | Indefinitely | Visitor figures cover any range |
| Daily event totals | Indefinitely | Unfiltered event counts cover any range |
| Individual events | 90 days | Funnels, journeys, visitors per page, and event counts under a filter cover the last 90 days |
| An account with no plan | Removed 60 days after its trial or subscription ends | Projects and write keys stay |

## Privacy floors

| What | Detail |
| --- | --- |
| Funnels and journeys | A step or a move reached by fewer than 5 visitors is withheld, never shown as a number |
| Visits | Fewer than 5 visits shows the count only, with no bounce rate or duration |
| Identity | Nobody is identified: one visitor is one browser, known by a random identifier for one project or, on a website with Storage off, by a hash that changes every day |
| Storage off | A website's visitors are counted one day at a time: retention, new visitors, and funnels and journeys that cross midnight count only visitors with a stored ID |

## Imported history

| What | Detail |
| --- | --- |
| Sources | Google Analytics 4 (by signing in with Google), Plausible (its CSV export) and Fathom (an API token), for a website. See [Import history](/guide/import) |
| What comes in | Daily totals of visitors, views, visits, bounces and duration, by page, entry page, source, country, region, device and language, and each event's daily total |
| Bounds | 5 imports a project, one running at a time; each day keeps its 1,000 busiest values per breakdown; a Plausible file up to 50 MB |
| Price | Free on every plan and during the trial; never counted toward the monthly events |
| Under a filter | Left out, and the report says so |

## Plans

| What | Detail |
| --- | --- |
| Events a month | 100,000 to 5,000,000, by plan. See [Plans and usage](/guide/plans-and-usage) |
| Features | Every plan has every feature |
| Warnings | Admins are emailed at 80% and 100% of the plan |
| Over the plan | Collection carries on to 120%, then pauses until the next month |
| Rate | 50 events a second per project, bursts of 500; 10 a second from any one address |
| Self-hosting | Free and open source under the AGPL-3.0: run your own copy, with every feature and no monthly limits. See [Self-hosting](/guide/self-hosting) |

## People and access

| What | Detail |
| --- | --- |
| Members | 100 an account on the free trial, unlimited on a paid plan, as Read, Write or Admin. An Admin sees every project; a Read or Write member sees only the projects an Admin chose. See [Members and roles](/guide/members-and-roles) |
| Access tokens | Up to 10 a person in each account, each expiring in a week, 2 weeks, a month or 6 months. A connected app signed in from Claude or ChatGPT is one of them |
| AI assistants | Through MCP, by signing in or with a token: the totals the dashboard shows, each with a link to the page that shows them, which events and properties a project has, a check that events are arriving, search of these docs, projects created, and goals and funnels created or changed. Never raw events or identifiers. See [Connect an AI assistant](/guide/connect-ai) |
| Exports | Every report table as CSV, by anyone who can read it; the raw events of the last 7, 30 or 90 days by an Admin, with identifiers replaced |

## Emails

| What | Detail |
| --- | --- |
| The weekly report | Monday mornings, in the account's time zone, for each member who turns it on |
| The no-events alert | When a project that was receiving events stops for 24 hours, and when events return |
| The traffic-spike alert | The day a project's visitors reach twice its usual day over four weeks, and at least 100; once a day at most |

Both are chosen by each member for each account, on [Account → Notifications](/guide/accounts#email-notifications).
