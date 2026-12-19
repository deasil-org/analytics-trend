---
description: Every tool AnalyticsTrend's MCP server offers, the inputs each takes, and what each returns.
---

# MCP tools

The tools an AI client finds at `https://analyticstrend.com/mcp`. Setting one up is in
[Connect an AI assistant](/guide/connect-ai).

Each tool answers with the same JSON the dashboard's report reads, as structured content and
as text. An error answers with the dashboard's own message, such as "A project can have at most
10 funnels.". Every token lists every tool; the ones that make changes refuse a token that
may only read. No tool deletes anything.

## The link in every answer {#link}

Every answer has a `link`, a web address of the dashboard page showing the same numbers, opened
in the same state: the same range, filters, goal and breakdown. In the structured content it is a
`link` field, and the text ends with "Open in the dashboard:" and the address. `list_projects`
links to the Projects page, and each project in it to its overview. A project you make links to
its setup page, a goal you make or change to the Goals page, and a funnel to its funnel.
`search_docs` answers with the docs rather than with numbers, so each of its results carries its
own `link` instead, to the section it quotes. Your assistant can offer the link with the numbers,
so you can check them.

## Common inputs

| Input | Meaning |
| --- | --- |
| `projectId` | A project you see in the token's account, from `list_projects` |
| `range` | `"7"`, `"30"`, `"90"`, `"365"` or `"all"` days; `"30"` when left out |
| `from`, `to` | A range by its first and last days, `YYYY-MM-DD`, used instead of `range` |
| `filters` | A list of `dimension:value`, such as `country:CA`. Dimensions: `country`, `region`, `browser`, `os`, `device`, `language`, `channel`, `source`, `medium`, `campaign`, `content`, `term`, `entry`, `referrer` |

## `list_projects`

Takes nothing. Returns your role in the token's account and the projects you see in it, each
with `id`,
`name` and `kind` (`web`, `extension` or `app`).

## `get_overview`

Takes `projectId`, `range` or `from` and `to`, and `filters`. Returns the headline numbers:
visitors or users, events, new visitors (installs, for an extension), uninstalls, visitors by
day, the busiest events, countries and devices. For a website, `visits` has `current` and
`previous` (visits, bounces, bounceRate, averageSeconds, null where nothing could be counted)
and `from`, the day visits are counted from when that cuts the range.

## `get_breakdown`

Takes the common inputs, `by` and, optionally, `goalId`.

- `by`: `pages`, `entry_pages`, `channel`, `source`, `medium`, `campaign`, `content`, `term`,
  `referrer`, `screens`,
  `first_screens`, `country`, `region`, `browser`, `os`, `device`, `language` or `version`.
  `region` needs a `country:` filter. The first six are for websites only, and `screens` and
  `first_screens` for apps only. By `version`, the answer also names the `newest`: the version first seen
  latest.
- `goalId`: a goal from `list_goals`, adding each row's conversions and conversion rate.

Returns every row with its visitors and previous visitors, and the folded rest. For a website
by `channel`, `source`, `medium`, `campaign`, `content`, `term`, `referrer` or `entry_pages`,
each row also has
`visits` (visits, bounces, bounceRate, averageSeconds; the last three null under 5 visits),
with `visitsFrom` beside the rows.

## `get_events`

Takes the common inputs. Returns every event name received in the range, with its count, share
and previous count.

## `get_goals`

Takes the common inputs. Returns every goal with its conversions, completions, conversion rate
and previous conversions. A goal still being counted from the last 90 days says so.

## `list_goals`

Takes `projectId`. Returns every goal's `id`, `name` and rule: `kind` (`event` or `page`),
`eventName`, `propertyKey`, `propertyValue` or `path`.

## `list_funnels`

Takes `projectId`. Returns every funnel's `id`, `name`, `goalIds` in order, and `window`.

## `get_funnel`

Takes the common inputs and `funnelId`. Returns each step's visitors: those who reached it after
the step before, within the window of the first. A step reached by fewer than 5 visitors is
`withheld`, with no count. Funnels cover the last 90 days at most, and the answer says from
when.

## `get_journeys`

Takes the common inputs, `mode` (`entry`, `after` or `before`, default `entry`), and for
`after` and `before` a `step` (a page path or an event name) or a `goalId`. Optionally
`through`, the steps chosen column by column to narrow the ones that follow (an empty string
skips a column), `pagesOnly` for a website, `screensOnly` for an app, `depth` (3 to 8 columns, default 5), `rows` (3 to
10 steps per column before Other, default 6) and `hide` (up to 20 steps to leave out of every
visit, so the next step moves up). Returns the columns, each with its top steps, Other and how
many visits ended there, and the moves between columns. A visit ends after
30 minutes with nothing; anything reached by fewer than 5 visits is `withheld`. Journeys cover
the last 90 days at most, and the answer says from when.

## `get_retention`

Takes `projectId` and `filters`. Returns the weekly cohorts: of the visitors first seen in each
week, how many came back in each week after.

## `create_project`

Needs a token that may make changes, and a Write or Admin member. Takes `name` (1 to 80
characters) and `kind` (`web`, `extension` or `app`). Returns the new project's `id`, `name`,
`kind`, `writeKey` and `createdAt`, in the token's account. The write key is
[public by design](/guide/projects#the-write-key): it can only send events. See
[projects](/guide/projects).

## `create_goal`

Needs a token that may make changes, and a Write or Admin member. Takes `projectId`,
`name`, `kind` and the rule:

- an event: `eventName`, and optionally `propertyKey` and `propertyValue`, and for revenue
  `revenueKey` and `revenueCurrency`, such as `amount` and `USD`;
- a page: `path`, such as `/thank-you`, or `/recipes/*` for every page under it.
- a screen, for an app: `screen`, such as `Settings`, or `Settings*` for every screen whose name
  starts with it.

Returns the new goal. It is counted from the last 90 days of events. See [goals](/guide/goals)
for examples.

## `update_goal`

As `create_goal`, with the goal's `goalId`. A new rule restarts the goal's history from the
last 90 days; a new name alone keeps it.

## `create_funnel`

Needs a token that may make changes, and a Write or Admin member. Takes `projectId`,
`name`, `goalIds` (2 to 8 different goals, in order) and `window` (`1h`, `1d` or `7d`). Returns
the new funnel. A project has at most 10. See [funnels](/guide/funnels).

## `update_funnel`

As `create_funnel`, with the funnel's `funnelId`.

## `describe_project`

Takes `projectId`. Returns what data the project has, so you can ask for it by name: the project's
`name`, `kind`, `firstDay` with data and `eventsHeldFrom`, the day from which individual events
are held (the last 90 days). Then each event name with its `count` and `lastSeen` day, and the
property keys it carries, each with its `count` of events. A key is named only when at least 5
different visitors sent it on that event; `moreKeys` counts the others, without naming them. For a custom property, the
values that at least 5 different visitors sent come with their count, which is the number of events that
carried the value (the floor of 5 is on distinct visitors): the 20 most common at most,
each cut to 200 characters, and `moreValues` says how many other values there are, without
naming them. A JSON `null` is a value like any other, named as `null` only when 5 different visitors sent it. A value fewer than 5 visitors sent is never named or counted on its own, so while any
value of a key is withheld, the key's `count` is left out. Reserved
properties (those starting with `$`) are listed by key only; they are not under the key floor, so one is listed however few visitors sent it. Also every goal's `rule` and every
funnel's `steps` and `window`, and the `by` values and `filters` that apply to the project's
kind, which `get_breakdown` can use.

## `search_docs` {#search-docs}

Takes `query` (1 to 200 characters) and, optionally, `language` (`en`, `fr`, `es`, `pt` or `de`),
which is the language of your login when left out. Searches AnalyticsTrend's guides and reference
for how to install, send events, set goals and funnels, and connect. Returns the 5 best sections,
each with its `title`, `heading`, `link` (to that heading, in the docs of that language) and
`text`. When the language has fewer than 5, English fills the rest.

## `check_install`

Takes `projectId` and `minutes` (1 to 60, default 5). Returns whether any event arrived in that
window, the time of the newest, and each event name with its count, and nothing else: no
properties, no identifiers. An event counts by when AnalyticsTrend received it, so a device whose
clock is wrong does not hide it. Made for checking tracking you have just added. When nothing
arrived, `installGuide` links the install guide for the project's kind, in your language.
