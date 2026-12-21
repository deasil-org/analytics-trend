---
description: "Add AnalyticsTrend to WordPress with the plugin: the script loads from your own site, sets no cookies and counts every public page."
---

# Install on WordPress

The AnalyticsTrend plugin adds the script to every public page of your WordPress site. The
script ships inside the plugin and loads from your own site, so your visitors' browsers fetch
nothing from anyone else, and it sets no cookies. You need your project's write key, from its
setup page in AnalyticsTrend.

## Install

**From the plugin directory.** In WordPress, go to **Plugins → Add New Plugin**, search for
AnalyticsTrend, then choose **Install Now** and **Activate**. WordPress searches the
[WordPress.org plugin directory](https://wordpress.org/plugins/).

**By hand.** If the search doesn't find it, download the plugin's zip from the
[latest release](https://github.com/deasil-org/analytics-trend-integrations/releases/latest) on
GitHub. In WordPress, go to **Plugins → Add New Plugin → Upload Plugin**, choose the file, then
**Install Now** and **Activate**.

Then go to **Settings → AnalyticsTrend**, paste your write key and save. Until a key is saved,
the plugin prints nothing.

The same page has one more choice: **Count clicks on links to other sites, and file
downloads**, off until you turn it on. It sends `outbound_click` with the other site's name and
`file_download` with the file's name; see [link events](/reference/web-sdk#link-events), and say
so where your site describes what it measures.

## Leave yourself out

**Don't count logged-in administrators and editors** is on from the start, so your own visits
while signed in to WordPress are not counted. That is also why you check from a private window.

A browser that sends Global Privacy Control is never counted, signed in or not; see
[the option](/reference/web-sdk#global-privacy-control).

## Send an event

The script gives every page `window.analyticsTrend`. To count something the page does, such as
a newsletter form sent, add a **Custom HTML** block to that page:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector("#newsletter")?.addEventListener("submit", () => {
      window.analyticsTrend?.track("newsletter_join");
    });
  });
</script>
```

Give the form the id `newsletter` in its block's **Advanced → HTML anchor**, or change the
selector to match it. Then make a [goal](/guide/goals) of `newsletter_join`. Event names are
lowercase words joined by underscores; see [naming](/guide/naming).

## Check it works

Open your site in a private window, then your project's setup page in AnalyticsTrend: once the
page view arrives, the install step says it is receiving events. The plugin never contacts
AnalyticsTrend from your server, so this is the place to check.

A caching or optimisation plugin that combines scripts can break the tag. If nothing arrives,
exclude AnalyticsTrend's script from it.

## Update

Each release of the plugin carries the current script. It updates like any plugin, from
**Plugins** or by WordPress's automatic updates. A copy installed by hand updates the same way
once the directory lists it; until then, upload the newer zip and choose **Replace current with
uploaded**.

## Remove

Go to **Plugins**, choose **Deactivate** under AnalyticsTrend, then **Delete**. Deleting it also
removes its settings. Nothing is left in your pages.

The plugin suggests a paragraph for your privacy policy in WordPress’s privacy policy guide
(**Settings → Privacy**). If you used it, take it out of your policy too.
