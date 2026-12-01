---
description: "How to import a website's history from Google Analytics, Plausible or Fathom, what comes in and what cannot, and how imported numbers read beside your own."
---

# Import history

Moving to AnalyticsTrend from another tool does not mean starting with an empty chart. You can
bring a website's history from **Google Analytics 4**, **Plausible** or **Fathom**, and your
charts carry straight on from where it left off.

Only Admins import, from the project's **Settings → Import history**. Imports are free on every
plan and during the trial, and they never count toward your monthly events.

## What comes in

For every day imported:

- visitors, new visitors, page views, visits, bounce rate and visit duration;
- top pages and entry pages;
- channels, sources, mediums, campaigns and referring sites;
- countries, regions (where the name is one AnalyticsTrend lists), devices, browsers,
  operating systems and languages;
- each event's daily total, so a [goal](/guide/goals) on an imported event or page shows its
  history.

Each day keeps its 1,000 busiest pages, sources and so on; the rest are counted together under
**(other)**, as AnalyticsTrend's own daily totals are.

## What cannot come in

Funnels, journeys, retention, versions and revenue cannot be imported, and nothing about any
one person ever is: the other tools' daily totals do not carry them. Those reports start with
your own data.

## How imported days read

- **Shaded and labelled.** On every chart, imported days are shaded and labelled with where
  they came from, such as *Imported from Google Analytics*.
- **Daily totals added up.** AnalyticsTrend counts a visitor once over any range of its own
  days. Imported days only carry each day's total, so a visitor who came on three imported days
  counts three times. A range of imported days therefore shows more visitors than the other tool
  does for the same range. Google Analytics also counts *users* partly through cookies, where
  AnalyticsTrend counts browsers.
- **No filters.** Imported totals come one breakdown at a time, so they cannot be cut by
  another. With a filter set, a report leaves imported days out and says so.
- **The other tool's days.** Days are taken in the time zone the other tool reported them in.
- **No day twice.** History stops the day before your project's first own event. If an event
  arrives late for an imported day, that day becomes your own from then on.

Comparisons with the previous period, and the [traffic-spike alert](/guide/accounts#email-notifications)'s
usual day, use imported days too.

## From Google Analytics

1. Choose **Sign in with Google** and allow AnalyticsTrend to read your Analytics data.
2. Pick the GA4 property. If it saw more than one site, pick the one this project measures.
3. Choose the first day to import, or leave it empty for everything there is, and start.

AnalyticsTrend reads the property once, in the background, and then deletes the access Google
gave it. Every Admin gets an email when the import ends.

::: info Google's review
Reading Google Analytics data needs Google to verify AnalyticsTrend's app. Until it has, at most
100 people can connect, and Google shows an "unverified app" screen before the sign-in.
:::

## From Plausible

1. In Plausible, open your site's settings, then **Imports & Exports**, and choose **Export to
   CSV**. Plausible emails you a zip file.
2. Upload that zip file, up to 50 MB, and start.

Plausible gives regions as codes rather than names, so regions are not imported from it.

## From Fathom

1. In Fathom, create an API token with read access (**Settings → API**).
2. Paste it, pick the site, choose the first day to import, and start.

The token is kept, encrypted, only while the import runs. Each request the import makes counts
toward your Fathom pageviews, as every request to Fathom's API does.

## Two imports, and deleting one

A project holds up to 5 imports, and one runs at a time. Two imports may sit side by side when
their days do not overlap, such as Google Analytics up to 2024 and Plausible after. An import
that would overlap one already there offers to replace it.

Deleting an import, from the same page, removes its days from every report at once.
