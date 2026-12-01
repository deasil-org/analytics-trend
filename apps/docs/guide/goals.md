---
description: How to define a goal from an event, an event property or a page, with worked examples, and how to read conversions, completions and conversion rates.
---

# Goals

A goal is an action that matters to you: a signup, a purchase link followed, a thank-you page
reached. Once it is a goal, AnalyticsTrend counts how often it happens and how many visitors
do it, and shows which sources, pages, countries and devices convert best.

A project can have up to 20 goals. Members with Write or Admin add one with **New goal** on the
project's **Goals** page, and change or delete one from the menu at the end of its row; anyone who
can read the project sees them.

## The kinds

A goal counts one of these:

| Kind | Counts | Example |
| --- | --- | --- |
| **An event** | every event with that name | `newsletter_signup` |
| **An event with one property** | that event, only when one property has one value | `affiliate_click` where `store` is `amazon` |
| **A page**, for a website | page views of that page, or of every page under it | `/thank-you`, or `/recipes/*` |
| **A screen**, for an app | views of that screen, or of every screen whose name starts with it | `Settings`, or `Settings*` |

## Examples

### A signup

Your site sends `newsletter_signup` when the form is submitted (see
[tracking events](/guide/events)):

```js
analytics.track("newsletter_signup", { placement: "footer" });
```

On **Goals**, press **New goal** and fill in the form:

- **Name**: Newsletter signup
- **Counts**: An event
- **Event name**: `newsletter_signup`

Leave **Property** and **Value** empty, so every signup counts, wherever the form was.

### A purchase link to one store

A recipe site links to several stores and wants Amazon's alone. It sends:

```js
analytics.track("affiliate_click", { store: "amazon" });
```

The goal is the event with one property:

- **Name**: Amazon click
- **Counts**: An event
- **Event name**: `affiliate_click`
- **Property**: `store`, **Value**: `amazon`

The value is matched exactly, as text, so `amazon` does not match `Amazon`, and a number sent
as `7` matches the value `7`.

### A link to another site, without writing code

With [link events](/reference/web-sdk#link-events) turned on, every link followed to another
site sends `outbound_click` with the site's hostname as `$host`. A goal can match it:

- **Event name**: `outbound_click`
- **Property**: `$host`, **Value**: `www.amazon.ca`

`$host`, `$file`, from `file_download`, and `$form`, from `form_submit`, are the only properties
of AnalyticsTrend's own that a goal can match. So a download of one file is the event `file_download` with `$file`
set to its name, such as `price-list.pdf`.

### A form sent, without writing code

With [form submissions](/reference/web-sdk#form-submissions) turned on, every form submitted
sends `form_submit` with the form's `id`, or its `name`, as `$form`. A goal for one form:

- **Event name**: `form_submit`
- **Property**: `$form`, **Value**: `newsletter`

It counts that the form was sent, not that your server accepted what was in it. When that
difference matters, as for a sign-up, send an event of your own once it has succeeded.

### A page reached

A website's goal can be a page, counted from its page views:

- **Name**: Contact form sent
- **Counts**: A page
- **Page**: `/thank-you`

End the page with `*` to count every page under it: `/recipes/*` counts `/recipes/lasagna`
and `/recipes/soup/winter`, but not `/recipes` itself. A `*` can only come last.

A page goal needs page views. The script tag sends them, and the package does with
`pageViews: "history"`; see [installing on a website](/guide/install-web#_2-initialise-once).

### A screen reached

An app's goal can be a screen, counted from the `screen_view` events it sends. A screen goal:

- **Name**: Opened Settings
- **Counts**: A screen
- **Screen**: `Settings`

End the screen with `*` to count every screen whose name starts with it: `Settings*` counts
`Settings` and `Settings › Account`. A `*` can only come last. See
[Screens](/guide/install-app#screens) for sending them.

## Revenue

An event goal can also sum a property of the event as revenue: a purchase's amount, say. Under
**Revenue property** give the property, such as `amount`, and choose the **Currency** it is in.
Send the amount in the currency's main unit, as a number or a string that reads as one:

```js
analytics.track("checkout_completed", { amount: 19.99 });
```

The goal then shows its revenue beside its conversions, and every breakdown with the goal
chosen shows each row's: which campaign, source or entry page brought the money, not only the
people. A goal has one currency, and amounts are summed as sent, never converted; a shop that
sells in two currencies makes a goal for each. An event without a usable amount still counts
as a conversion and adds nothing to the revenue.

A revenue figure from fewer than 5 conversions shows as a dash, in the dashboard, the CSV and
through MCP: with one buyer, a row's revenue would be what that person paid. Send the amount
only, never an order number or anything about the buyer. Adding, changing or removing the
revenue changes what the goal counts, so its history starts again from the last 90 days.

## Reading a goal

Each goal shows:

- **Conversions**: the visitors' days on which it happened. Someone who signs up twice in a day
  is one conversion; on two different days, two.
- **Completions**: every time it happened.
- **Conversion rate**: conversions over all visitors' days in the range.
- **Change** against the previous period of the same length.

Click a goal to see its conversions by source, or, for an extension, by place.

## A goal on every breakdown

Sources, Referrals, Entry pages, Locations, Devices and [Versions](/guide/versions) each have a
**Goal** choice above the table. Choose one, and two columns join the table: its conversions,
and the conversion rate of each row. The chart above follows: it draws each row's conversion
rate over time, or its conversions, chosen with **Conversion rate** and **Conversions** above
it. That is how to answer "which campaign brought people who signed up", rather than only
"which brought the most people", and how to see a release that converts worse than the one
before.

## When a goal changes

A new goal is counted from the last 90 days of events, the only events still kept, and the
page says "Counting the last 90 days…" until that is done. From then on it is counted every
hour, for as long as it exists.

Changing what a goal counts starts its history again from the last 90 days. Renaming it does
not. Deleting it deletes its history too. A goal that is a step in a funnel cannot be deleted
until the funnel no longer uses it.

## Then put goals in order

Two to eight goals in the order people reach them make a [funnel](/guide/funnels): how many
visitors went from one to the next.
