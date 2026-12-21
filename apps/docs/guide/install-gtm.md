---
description: "Add AnalyticsTrend with Google Tag Manager: add the tag template from the gallery, count page views and send events such as sign-ups."
---

# Install with Google Tag Manager

The AnalyticsTrend tag template adds AnalyticsTrend to every page your Tag Manager container
is on. One tag counts page views, single-page navigation included; another sends an event,
such as a sign-up. You need your project's write key, from its setup page in AnalyticsTrend.

## Install

**From the gallery.** In Tag Manager, go to **Templates → Tag Templates → Search Gallery**,
search the Community Template Gallery for AnalyticsTrend and choose **Add to workspace**.

**By hand.** If the gallery doesn't find it, download
[template.tpl](https://github.com/deasil-org/analytics-trend-gtm/blob/main/template.tpl) from
its [repository](https://github.com/deasil-org/analytics-trend-gtm). In Tag Manager, go to
**Templates → Tag Templates → New**, open the **⋮** menu, choose **Import**, pick the file and
save.

Then add the tag that counts page views:

1. Go to **Tags → New**, choose **Tag Configuration** and pick **AnalyticsTrend**.
2. Leave **What this tag does** on **Count page views** and paste your write key.
3. Set the trigger to **Initialization - All Pages**. Fire it once per page: the script counts
   every page the visitor moves to by itself, so it needs no History Change trigger.
4. Save, then **Submit** the container to publish it.

**Count clicks on links to other sites** and **Count file downloads** are off until you turn
them on. They send `outbound_click` with the other site's name and `file_download` with the
file's name; see [link events](/reference/web-sdk#link-events), and say so where your site
describes what it measures.

The template loads the script from jsDelivr, at a pinned version, and Tag Manager allows it no
other address. Tag Manager can't add attributes to a script it loads, so the template hands the
script its options through a page global instead; see
[options from a page global](/reference/web-sdk#options-from-a-page-global).

### Consent

AnalyticsTrend sets no cookies and skips browsers that send Global Privacy Control, so the
template asks for no consent of its own. If your site waits for consent before any analytics
runs, open the tag's **Advanced Settings → Consent Settings**, choose **Require additional
consent for tag to fire** and add `analytics_storage`. Both tags then wait for it.

## Leave yourself out

A browser that sends Global Privacy Control is never counted; see
[the option](/reference/web-sdk#global-privacy-control). To leave out a test or staging site
too, add an exception to the tag: a trigger on **Page Hostname** that matches it. Or list only
your real domain in the project; see
[Limit which sites can send events](/guide/projects#limit-which-sites-can-send-events).

## Send an event

Add a second AnalyticsTrend tag and set **What this tag does** to **Send an event**:

1. Give it an **Event name**, such as `signup`: lowercase words joined by underscores; see
   [naming](/guide/naming).
2. Add **Event properties** if you need them, such as `plan` with `free`. Never put a person's
   name, email address or anything else that identifies them there.
3. Set its trigger to what you want counted, such as a **Form Submission** trigger or a
   **Custom Event** your site pushes to the data layer.

An event that fires before the page-view tag has loaded the script waits for it, so the order
of tags doesn't matter. Then make a [goal](/guide/goals) of the event.

## Check it works

Choose **Preview** in Tag Manager and open your site: the AnalyticsTrend tag shows under
**Tags Fired**. Then open your project's setup page in AnalyticsTrend: once the page view
arrives, the install step says it is receiving events. Visits in Preview are counted like any
other.

## Update

When the gallery has a newer version, **Templates** marks AnalyticsTrend with an update. Open
it, review the change and accept it, then **Submit** the container. A template imported by hand
updates by importing the newer `template.tpl` over it.

## Remove

Delete the AnalyticsTrend tags under **Tags**, then the template under **Templates**, and
**Submit** the container. Nothing is left in your pages.
