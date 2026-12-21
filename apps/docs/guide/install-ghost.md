---
description: "Add AnalyticsTrend to a Ghost site through Code injection: paste the script tag with your write key in the site header to count every page."
---

# Install on Ghost

Ghost adds the AnalyticsTrend tag to every page of your site through Code injection. You need
your project's write key, from its setup page in AnalyticsTrend.

## Install

In Ghost Admin, go to **Settings → Code injection**, paste this in **Site header** with your own
key and save:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js"
  integrity="sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

Your project's setup page gives the same tag with the key filled in. It counts every page,
posts and pages alike. What loading it from jsDelivr means, and how to host the file yourself,
is in the [website guide](/guide/install-web#without-a-build-step).

## Leave yourself out

Ghost Admin is a separate app, so working in it is never counted. Your own visits to the site
are, unless your browser sends Global Privacy Control; see
[the option](/reference/web-sdk#global-privacy-control). A staging copy of the site is left out
by listing only your real domain in the project; see
[Limit which sites can send events](/guide/projects#limit-which-sites-can-send-events).

## Send an event

When someone signs up as a member, Ghost emails them a link, and once they follow it Ghost
sends them back to your site with `?action=signup&success=true` in the address. That happens
for Portal's sign-up and for a sign-up form in your theme, so it counts the members who really
joined. Add this to **Site footer** in **Settings → Code injection**:

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    const query = new URLSearchParams(location.search);
    if (query.get("action") === "signup" && query.get("success") === "true") {
      window.analyticsTrend?.track("member_signup");
    }
  });
</script>
```

Then make a [goal](/guide/goals) of `member_signup`. Members signing in again come back with
`action=signin`, so they are not counted as new ones.

## Check it works

Open your site in a private window, then your project's setup page in AnalyticsTrend: once the
page view arrives, the install step says it is receiving events.

## Update

Your project's setup page always gives the current tag. To move to it, replace the tag in
**Site header** with it and save.

## Remove

Delete the tag from **Site header**, and the sign-up script from **Site footer** if you added
it, then save. Nothing is left in your pages.
