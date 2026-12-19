---
description: "What a website project's Storage setting does: off by default, so nothing is stored on the visitor's device, when to turn it on, and what that asks of you."
---

# When to turn Storage on

Every website project has a setting called Storage, in its settings. It is off unless you turn
it on. This page says what it does, when to turn it on, and what turning it on asks of you.

## What Storage does {#what-storage-does}

**Off, the default: nothing is stored on the visitor's device.**

- The script stores nothing, sends no ID, and needs no consent banner for analytics.
- AnalyticsTrend recognises a visitor for one day, by a hash of the day's secret, the project, the
  IP address and the User-Agent. The secret is deleted when the day ends.
- Visitors, pages, sources, campaigns, events, goals, and funnels and journeys within a day are
  counted as usual.
- Retention, new vs returning visitors, and funnels and journeys that cross midnight leave these
  visitors out, and say so.

**On: a random ID in the visitor's browser.**

- The script keeps one random ID, `analyticstrend.anonymousId`, in the browser's local storage.
- AnalyticsTrend recognises the visitor from day to day, until they clear the site's data.
- Retention, new vs returning visitors, and funnels and journeys over several days include them.
- Storing the ID may need the visitor's consent first (below).

Turning it on takes two steps: switch Storage on in the project's settings, and tell the script
on your site. On the script tag that is `data-storage="on"`; with `init` it is
`storage: "on"`. Only the exact value `on` stores an ID: anything else, or nothing, stores
nothing. Both need `@analyticstrend/web` 0.10.0 or later. The setup page in AnalyticsTrend gives
the tag with the attribute once Storage is on, and the [install guides](/guide/install-web) show
it in full.

## Leave it off when {#leave-it-off-when}

- you want no consent banner for analytics;
- visitors, pages, sources, campaigns, events, goals and funnels within a day are what you need.

That suits most marketing sites, blogs, documentation and sites you build for clients.

## Turn it on when {#turn-it-on-when}

you need retention, new vs returning visitors, or funnels and journeys over several days, **and**
either your site already asks visitors for consent, or your visitors are where storing an
analytics ID doesn't need it. Web apps that people sign in to again and again are the usual
case.

## What turning it on asks of you {#what-turning-it-on-asks-of-you}

1. **Consent where the law asks for it.** In the EU, the EEA and the UK, storing anything on a
   visitor's device that isn't strictly needed for what they asked for needs their consent
   first: Article 5(3) of the ePrivacy Directive, and regulation 6 of the UK's PECR. Analytics
   isn't usually strictly needed; a few regulators exempt audience measurement under strict
   conditions. Elsewhere, check the rules where your visitors are.
2. **Ask before storing.** Give the script `on` only once the visitor agrees; see
   [asking for consent](#asking-for-consent).
3. **List it in your consent tool and your site's storage declaration**, under statistics or
   analytics, though it isn't a cookie: `analyticstrend.anonymousId`, a random ID kept in local
   storage until the visitor clears the site's data. It is the only thing the script stores.
4. **Say so in your privacy policy:** AnalyticsTrend as your processor, what it collects, the
   stored ID and how to clear it, and that [Global Privacy Control](/reference/web-sdk#global-privacy-control)
   is honoured. On analyticstrend.com, you can point to the
   [data processing agreement](https://analyticstrend.com/dpa).
5. **Honour a withdrawal.** Load the script without `on`, and it removes the ID on that load.

This isn't legal advice: ask someone who knows the law where your visitors are.

## Asking for consent {#asking-for-consent}

Turn Storage on in the project, then give `on` only to the visitors who agreed, as the page
loads. Everyone else is still counted, with nothing stored.

With the script tag, load it once your consent tool knows the visitor's choice. Take the `src`,
the `integrity` value and your write key from your project's setup page:

```html
<script>
    function loadAnalyticsTrend(agreed) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js";
        script.integrity = "sha384-…";
        script.crossOrigin = "anonymous";
        script.dataset.writeKey = "wk_your_key_here";
        if (agreed) script.dataset.storage = "on";
        document.head.append(script);
    }
</script>
```

With the package, pass the choice to `init`:

```js
import { init } from "@analyticstrend/web";

init({ writeKey: "wk_your_key_here", storage: agreed ? "on" : "off" });
```

- **A visitor who agrees partway through a page** is stored from their next page load.
- **A visitor who withdraws** is loaded without `on`, and the script removes the ID on that load.
- **Retention and new vs returning visitors** cover the visitors who agreed. The reports say what
  share of visitors they leave out.

This isn't legal advice: ask someone who knows the law where your visitors are.

## With Storage off {#with-storage-off}

Nothing is stored, but your privacy policy still says that AnalyticsTrend counts visits for
you, and that each visitor's IP address and User-Agent are used for the day's hash and to find
their region, then discarded. [What it collects](/guide/what-is-analyticstrend) lists the rest.

This isn't legal advice: ask someone who knows the law where your visitors are.

## Switching {#switching}

- **History stays as it was.** Nothing already counted changes.
- **From on to off:** visitors from before can't be linked to anyone after, so retention stops
  growing from that day. The script removes the old ID from each visitor's browser on their next
  visit.
- **From off to on:** every visitor starts as new, because nothing was stored to recognise them
  by.

The setting asks you to confirm before it changes, and says which of these applies.

This isn't legal advice: ask someone who knows the law where your visitors are.
