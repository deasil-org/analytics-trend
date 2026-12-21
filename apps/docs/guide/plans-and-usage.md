---
description: "AnalyticsTrend's plans and prices in dollars and euros, the three-month free trial, what counts as an event, and what happens when a project goes over."
---

# Plans and usage

AnalyticsTrend charges by the events your projects send each month. Every plan has every feature
and unlimited projects. Each new account starts on a free trial of three months.

| Plan | Events a month | Collection pauses at | US dollars | Canadian dollars | Euros |
| --- | --- | --- | --- | --- | --- |
| Starter | 100,000 | 120,000 | $9 | CA$12 | €9 |
| Growth | 500,000 | 600,000 | $19 | CA$26 | €19 |
| Pro | 2,000,000 | 2,400,000 | $39 | CA$54 | €39 |
| Scale | 5,000,000 | 6,000,000 | $79 | CA$109 | €79 |
| Starter yearly | 100,000 | 120,000 | $90 | CA$120 | €90 |
| Growth yearly | 500,000 | 600,000 | $190 | CA$260 | €190 |
| Pro yearly | 2,000,000 | 2,400,000 | $390 | CA$540 | €390 |
| Scale yearly | 5,000,000 | 6,000,000 | $790 | CA$1,090 | €790 |

A year costs ten months. The events stay a monthly limit on a yearly plan. Prices are in Canadian
dollars (CA$) in Canada, euros (€) in the European Union and US dollars ($) everywhere else. The
billing country you give at checkout decides. Euro prices include VAT; dollar prices are plus tax
where it applies, added at checkout.

## The free trial

No card. Each new account gets three months. A trial has no event limit; collection pauses only past 6,000,000 events in a month, as
on Scale. **Billing**, in your account settings, shows the plan your usage fits, so you
know what you will pay before the trial ends.

## When a trial ends

A trial lasts three months. If it ends without a plan, nothing is lost at once:

| Days after the trial ends | What happens |
| --- | --- |
| 14 and 3 before | The account's Admins get a reminder by email |
| 0 to 30 | Everything keeps working. Admins get an email, and a banner says when collection stops |
| 30 | Collection stops: the collector answers `402` and stores nothing. Reports keep everything collected so far |
| 53 | Admins get a final warning: the data is removed in 7 days |
| 60 | The events and reports are removed |

Your account, its members and its projects stay, write keys included, so the installs you have
keep pointing at the same projects. Choose a plan at any point and collection starts again within
a minute. If your app is still sending once collection has stopped, the Admins get an email, at
most once a month, saying so.

A subscription that ends, cancelled or after payments that did not go through, follows the same
days from the end of the period paid for.

## Paying

An account's Admins choose a plan in **Billing**, in the account settings, monthly or yearly, and
manage the card, invoices and cancelling from there. A plan renews until it is cancelled.

Plans are sold through Link, Stripe's checkout, which is the seller: checkout happens on Link's
pages, receipts come from Link, and card statements read `LINK.COM*`. Your email, the account's
name and what Link asks for at checkout go to Stripe and Link to set up the subscription. Card
details never reach us.

Cancelling in **Billing** ends the plan at once and refunds the unused time to the card that
paid, less the payment fees of that payment. Deleting the account does the same. The
[refund policy](https://analyticstrend.com/refunds) has the details.

## What counts

Every event your projects send in a calendar month, counted in UTC, as report days are. The web
SDK's record of how long a page was visible is not an event and does not count, and nor does
anything from a crawler or a headless browser, which is dropped before it is stored. Counts are
updated every hour.

**Usage** shows the month so far, each project's share, and the six months before.
Only the account's Admins can see it.

## Warnings

On a paid plan, the account's Admins are emailed when its events this month reach 80% of the
plan, and again at 100%. If the account was over last month too, the second email names the plan
that fits. Admins also see a banner in the dashboard while the account is over.

These emails are about your account, so they always go to its Admins.

## When collection pauses

Past 120% of a plan's events, collection pauses until the first of the next month, or until the
account moves to a larger plan. The collector answers the SDKs `202` with
`"filtered": "paused"`, so they do not retry, and nothing new is stored. Everything already
collected stays.

Usage is counted every hour, so an account can pass 120% by up to an hour of events before the
pause starts. Admins are emailed when it does.

## The rate limit

Each project may send 50 events a second, with bursts of up to 500. Past that the collector
answers `429` with a `Retry-After` header, and the SDKs send the events again a little later
with the same ids, so a short spike loses nothing. A project on Scale averages about 2 events a
second, so no plan comes near it.

Within that, one address may send a project 10 events a second, with bursts of 200, so that a
single sender cannot use up what the site's other visitors need. The address is held in memory
only while it sends, never stored.
