---
description: "Add AnalyticsTrend to a Webflow site with the AnalyticsTrend app: paste your write key and the script goes on every page, and comes off when you remove it."
---

# Install on Webflow

The AnalyticsTrend app adds the script to every page of one Webflow site, and takes it off again
when you remove it or uninstall the app. Webflow runs an app's custom code only on a paid site
plan or a paid workspace plan; on a free plan, the app can't add it. You need your project's
write key, from its setup page in AnalyticsTrend.

## Install

In Webflow, open the **Apps** panel, find AnalyticsTrend in the Marketplace and install it.
Choose the one site to add it to and allow access. Webflow then sends you to AnalyticsTrend:

1. Paste your write key and choose **Add to every page**. The script goes into the head of
   every page of the site.
2. Publish your site. Custom code runs only on the published site, and the app never publishes
   for you, so nothing else you have in draft goes live.

AnalyticsTrend doesn't need a login for this. The access Webflow gives the app is kept
encrypted while the script is on your site, and used only when you open the app again to change
or remove it. It is deleted when you choose **Remove**, and once Webflow ends it, when you
uninstall the app or revoke its access.

## Count link clicks and downloads

On the app's page, under the key, **Count clicks on links to other sites, and file downloads**
is off until you tick it. It sends `outbound_click` with the other site's name and
`file_download` with the file's name; see [link events](/reference/web-sdk#link-events), and say
so where your site describes what it measures. To turn it on or off later, open the app again,
choose **Change**, tick or clear it, add, then publish.

## Leave yourself out

The Designer and its preview don't run custom code, so your editing is never counted. Your
`webflow.io` address does run it once published: to leave it out, list only your own domain in
the project; see
[Limit which sites can send events](/guide/projects#limit-which-sites-can-send-events).

A browser that sends Global Privacy Control is never counted either; see
[the option](/reference/web-sdk#global-privacy-control).

## Count a sign-up {#send-an-event}

Every page view is counted, so a page reached only after an action counts that action, with no
code to add. To count a form's sign-ups, open the form's settings in the Designer and set its
**Redirect URL** to a page such as `/thank-you`, then publish. In AnalyticsTrend, make a
[goal](/guide/goals) that counts **A page**, `/thank-you`.

With link clicks and downloads ticked, a goal can count `file_download` or `outbound_click`
too, such as downloads of your price list.

## Check it works

Open your published site in a private window, then your project's setup page in AnalyticsTrend:
once the page view arrives, the install step says it is receiving events. Nothing arrives until
the site is published.

## Update

To change the key, or move the script to the current version, open the AnalyticsTrend app from
your site's **Apps** panel. The page shows the key the script carries, with **Change** and
**Remove**. Choose **Change**, paste the key and add it, then publish.

## Remove

Open the AnalyticsTrend app from your site's **Apps** panel and choose **Remove**, then
publish. Your other custom code stays as it is, and AnalyticsTrend deletes the access Webflow
gave it.

Uninstalling the app in Webflow takes the script off too, the next time you publish.
