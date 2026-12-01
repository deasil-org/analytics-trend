# Install on Webflow

Webflow runs custom code only on a paid site plan or a paid workspace plan, through the app or
by hand. On a free plan, neither way works. You need your project's write key, from its setup
page in AnalyticsTrend.

## Install

**With the AnalyticsTrend app.** In Webflow, open the **Apps** panel, find AnalyticsTrend in the
Marketplace and install it. Choose the one site to add it to and allow access. Webflow then
sends you to AnalyticsTrend:

1. Paste your write key and choose **Add to every page**. The script goes into the head of
   every page of the site.
2. Publish your site. Custom code runs only on the published site, and the app never publishes
   for you, so nothing else you have in draft goes live.

AnalyticsTrend doesn't need a login for this. The access Webflow gives the app is held only
until the script is added, and for an hour at most, then deleted. That's why changing or
removing the script later starts from the app again.

**By hand.** If the Marketplace doesn't find the app, go to **Site settings → Custom code**,
paste this in **Head code** with your own key, save and publish:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.9.0/dist/script.js"
  integrity="sha384-IHJD1pTVx0egmy3kUmvYCynQK4QwU/095nmWv4UZrnroN07OF0hnlRNk2ITpEE74"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

Your project's setup page gives the same tag with the key filled in. What loading it from
jsDelivr means, and how to host the file yourself, is in the
[website guide](/guide/install-web#without-a-build-step).

## Count link clicks and downloads

On the app's page, under the key, **Count clicks on links to other sites, and file downloads**
is off until you tick it. It sends `outbound_click` with the other site's name and
`file_download` with the file's name; see [link events](/reference/web-sdk#link-events), and say
so where your site describes what it measures. To turn it on or off later, open the app again,
choose **Change**, tick or clear it, add, then publish.

A tag added by hand turns them on with `data-outbound-links="true"` and
`data-file-downloads="true"`.

## Leave yourself out

The Designer and its preview don't run custom code, so your editing is never counted. Your
`webflow.io` address does run it once published: to leave it out, list only your own domain in
the project; see
[Limit which sites can send events](/guide/projects#limit-which-sites-can-send-events).

A browser that sends Global Privacy Control is never counted either; see
[the option](/reference/web-sdk#global-privacy-control).

## Send an event

The script gives every page `window.analyticsTrend`. To count a click on a button, give the
button an ID in its **Element settings**, such as `signup-button`, then add this to the page's
**Before `</body>` tag** code in its page settings:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("signup-button")?.addEventListener("click", () => {
      window.analyticsTrend?.track("signup_click");
    });
  });
</script>
```

Then make a [goal](/guide/goals) of `signup_click`. Event names are lowercase words joined by
underscores; see [naming](/guide/naming).

## Check it works

Open your published site in a private window, then your project's setup page in AnalyticsTrend:
once the page view arrives, the install step says it is receiving events. Nothing arrives until
the site is published.

## Update

To change the key, or move the script to the current version, open the AnalyticsTrend app from
your site's **Apps** panel again and allow access. The page shows the key the script carries,
with **Change** and **Remove**. Choose **Change**, paste the key and add it, then publish.

A tag added by hand updates by replacing it with the one in the
[website guide](/guide/install-web#without-a-build-step), then publishing.

## Remove

Open the AnalyticsTrend app from your site's **Apps** panel again, allow access and choose
**Remove**, then publish. Your other custom code stays as it is.

Do this before you uninstall the app in Webflow, so the script doesn't stay on your pages
without it. A tag added by hand is removed by deleting it from **Head code** and publishing.
