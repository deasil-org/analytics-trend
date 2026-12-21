---
description: "Reference for @analyticstrend/web: init, the script tag, what is captured automatically, link and form events, single-page apps and Global Privacy Control."
---

# Web SDK reference

`@analyticstrend/web`. For ordinary websites.

About 4 KB gzipped as a script tag; `init` and `track` come to under 4 KB when your bundler
builds them in.

## `init(options)`

Call once per page load. Returns a client.

```js
const analytics = init({ writeKey: "wk_..." });
```

| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `writeKey` | `string` | required | From your dashboard's Settings screen. Public by design. |
| `endpoint` | `string` | `https://analyticstrend.com` | A collector other than AnalyticsTrend's own. |
| `appVersion` | `string` | none | Your site's version, so you can compare releases. |
| `onError` | `(error) => void` | none | Diagnostic only. Deliberately has no default, because this runs in your page and we do not get to decide what lands in your console. |
| `autoCapture` | `boolean` | `true` | Records where the visit came from and which pages it moves between. See below. |
| `engagement` | `boolean` | `true` | From 0.6.0. Records how long each page was visible, while `autoCapture` is on. See [visible time](#visible-time). |
| `respectGlobalPrivacyControl` | `boolean` | `true` | A browser sending Global Privacy Control sends nothing and stores nothing. Set `false` only on a considered legal position. See [below](#global-privacy-control). |
| `clearDataOnGlobalPrivacyControl` | `boolean` | `false` | Also delete an identifier and queue stored before the signal appeared. Ignored when the signal is not respected. |
| `countAutomatedBrowsers` | `boolean` | `false` | From 0.8.0. Counts a browser driven by automation, which is otherwise not counted. For end-to-end tests that check your events. See [automated browsers](#automated-browsers). |
| `pageViews` | `"history"` | none | From 0.5.0. Sends a `page_view` now and each time the path changes, in-app navigation included. Leave it out if you send `page_view` yourself. See [single-page applications](#single-page-applications). |
| `outboundLinks` | `boolean` | `false` | From 0.5.0. Sends `outbound_click` when a link to another site is followed. See [link events](#link-events). |
| `fileDownloads` | `boolean` | `false` | From 0.5.0. Sends `file_download` when a file link is followed. |
| `contactLinks` | `boolean` | `false` | From 0.5.0. Sends `email_click` or `phone_click` when an email or phone link is followed. |
| `formSubmissions` | `boolean` | `false` | From 0.7.0. Sends `form_submit` when a form is submitted, with the form's id or name only. See [form submissions](#form-submissions). |

Returns `{ track, flush, enabled }`. `enabled` is false when nothing is being counted: the browser
sent Global Privacy Control, or it is driven by automation.

`init` also registers handlers for `pagehide` and for the tab becoming hidden, and sends
anything left over from a previous visit as soon as it starts.

## The script tag

`dist/script.js`, for sites without a build step, is the same SDK in one file. The [install
guide](/guide/install-web#without-a-build-step) has the exact tag. It reads these attributes from
its own `<script>` element:

| Attribute | In `analyticsTrendConfig` | Meaning |
| --- | --- | --- |
| `data-write-key` | `writeKey` | Required. Without it the script warns once in the console and does nothing. |
| `data-endpoint` | `endpoint` | A collector other than AnalyticsTrend's own, as `init({ endpoint })`. |
| `data-auto-capture="false"` | `autoCapture` | As `init({ autoCapture: false })`. |
| `data-engagement="false"` | `engagement` | As `init({ engagement: false })`. |
| `data-respect-gpc="false"` | `respectGpc` | As `init({ respectGlobalPrivacyControl: false })`. |
| `data-clear-on-gpc="true"` | `clearOnGpc` | As `init({ clearDataOnGlobalPrivacyControl: true })`. |
| `data-count-automated="true"` | `countAutomated` | From 0.8.0, as `init({ countAutomatedBrowsers: true })`. |
| `data-page-views` | `pageViews` | From 0.5.0, a `page_view` on load and each time the path changes, as `init({ pageViews: "history" })`. `"load"` sends one when the page loads only, as 0.4 did; `"false"` sends none. |
| `data-outbound-links="true"` | `outboundLinks` | As `init({ outboundLinks: true })`. |
| `data-file-downloads="true"` | `fileDownloads` | As `init({ fileDownloads: true })`. |
| `data-contact-links="true"` | `contactLinks` | As `init({ contactLinks: true })`. |
| `data-form-submissions="true"` | `formSubmissions` | From 0.7.0, as `init({ formSubmissions: true })`. |

The client is `window.analyticsTrend`, with the same `track` and `flush` as below. Loaded as
`type="module"`, the script cannot find its own tag and starts nothing, so use a plain
`<script>`. One added later by a tag manager works, as long as it keeps the attributes.

Before 0.9.0 the client was `window.analyticstrend`, which is no longer set. When you update the
tag, rename it in every call your pages make.

## Options from a page global

From 0.8.0, the script also reads its options from `window.analyticsTrendConfig`, set before the
script loads. It is for an install that can't put attributes on the tag it adds, such as the
[Google Tag Manager template](/guide/install-gtm). The keys are in the table above, each attribute
in camelCase without `data-`, and the values are the same strings:

```html
<script>
  window.analyticsTrendConfig = { writeKey: "wk_your_key_here", outboundLinks: "true" };
</script>
```

An attribute on the tag wins over the same key in the global. A script added after the page
has loaded starts too, as long as the global gives it a write key.

## Events sent before the script loads

From 0.8.0, events pushed onto `window.analyticsTrendQueue` before the script has loaded are
sent once it starts, each once and in order. A push after that is sent at once, so the same
lines work either way:

```html
<script>
  window.analyticsTrendQueue = window.analyticsTrendQueue || [];
  window.analyticsTrendQueue.push(["signup", { plan: "free" }]);
</script>
```

Each entry is `[name, props]`, as `track` takes them.

## Global Privacy Control

From 0.3.0, a browser that sends [Global Privacy Control](https://globalprivacycontrol.org)
is not counted: `init` returns a client that sends nothing, stores nothing, and registers no
listeners. The signal is read once per page load.

Your counts drop by the share of visitors who send it. No report can show how many, because
showing it would mean collecting from them.

By default an identifier or queue stored before the signal appeared stays on the device,
unsent. No privacy law requires deleting it, since the signal asks for no further processing.
Set `clearDataOnGlobalPrivacyControl: true` to delete it anyway.

```js
const analytics = init({
  writeKey: "wk_...",
  respectGlobalPrivacyControl: true, // the default
  clearDataOnGlobalPrivacyControl: true,
});
```

## Automated browsers

From 0.8.0, a browser driven by automation, such as Puppeteer, Playwright or Selenium, is not
counted either: `navigator.webdriver` is true there, and `init` returns the same client that
sends nothing, stores nothing and registers no listeners. Such a browser is a crawler far more
often than a person, and one running real Chrome sends an ordinary User-Agent, so the collector
cannot tell it from a visitor. The flag is read in the browser and never sent.

A crawler that hides the flag is still counted. Nothing else about the browser is examined to
find it, because that is where fingerprinting starts.

If your own end-to-end tests check the events your site sends, count them anyway:

```js
const analytics = init({ writeKey: "wk_...", countAutomatedBrowsers: true });
```

## What is captured automatically

From 0.2.0, the SDK attaches a few properties of its own so that the Sources and Pages
reports work without your writing any code. They are namespaced with a `$` so they can never
collide with a property of yours.

The collector adds a country (with a region in some countries), browser, OS and device
families, and the browser's primary language of its own, worked out from the request rather than sent by the SDK: see [what the collector works out from each
request](/reference/collector-api#what-the-collector-works-out-from-each-request).

| Property | Where it comes from |
| --- | --- |
| `$referrer` | the referring site's hostname, when it is not your own site |
| `$utm_source`, `$utm_medium`, `$utm_campaign`, `$utm_content`, `$utm_term` | the landing URL |
| `$ref` | the `ref` parameter, or `source` if there is no `ref` |
| `$click_id` | the *name* of a `gclid`, `msclkid` or `fbclid` parameter, never its value |
| `$path` | the current path, on every event |
| `$from_path` | the previous path, on page views only |
| `$engaged_ms` | how long a page was visible, in milliseconds, on `page_engagement` only (from 0.6.0) |

Three things worth knowing about how this behaves:

- **Only those parameter names are read.** The rest of the query string is never looked at.
  Query strings routinely carry email addresses and password-reset tokens, and a tool that
  swept them up could not honestly claim to collect nothing about who people are.
- **The source is resolved once per document.** `document.referrer` does not change when a
  single-page app changes route, so re-reading it per event would credit every route change
  to the site the visit originally came from.
- **`$from_path` works in both kinds of site.** In a single-page app the SDK remembers the
  previous path itself. On a full page load it falls back to a same-origin referrer, whose
  path survives where a cross-origin one would have been cut down to a hostname.

To turn all of it off:

```js
const analytics = init({ writeKey: "wk_...", autoCapture: false });
```

The `$` namespace is reserved. Sending a `$`-prefixed property of your own is rejected, so
that nothing of yours is ever mistaken for something we captured.

## Visible time

From 0.6.0, with auto-capture on, the SDK records how long a page was visible. When the page
is hidden or closed, or a single-page app moves to another path, it sends a `page_engagement`
event whose `$engaged_ms` says how long the page was visible since the last one. Time in a
background tab is not counted. Under a second is not sent, and waits for the next one; one
event says at most 30 minutes, so a tab left open overnight cannot stretch a visit.

That is what [visit duration and bounce rate](/guide/reports#visits-bounce-rate-and-visit-duration)
are counted from. It carries no identity beyond the random identifier every event has, and
appears nowhere else in your reports.

It is a new kind of collection that is **on by default**, so check that your own privacy
wording covers how long pages are viewed. Turn it off on its own with
`init({ engagement: false })` or `data-engagement="false"`; `autoCapture: false` turns it off
with the rest. The name `page_engagement` is reserved: an event of your own with that name is
read as one of these.

## Link events

From 0.5.0, three options record what visitors follow on your pages. Each is off until you
turn it on, because each is a kind of collection your own privacy wording should mention
first.

| Option | Event | Properties |
| --- | --- | --- |
| `outboundLinks` | `outbound_click` | `$host`: the other site's hostname, never its path or query |
| `fileDownloads` | `file_download` | `$file`: the file's name, such as `guide.pdf`, and `$host` when the file is on another site |
| `contactLinks` | `email_click`, `phone_click` | none: the email address or phone number is never read |

A download is a link with a `download` attribute, or one whose name ends in a common file
extension: pdf, zip, rar, 7z, gz, dmg, exe, msi, pkg, apk, doc, docx, xls, xlsx, ppt, pptx,
csv, txt, epub, mp3, wav, mp4, mov or webm. A link to the same site with or without `www.` is
not outbound. Middle clicks count; the click itself is never delayed or stopped, and a click
that leaves the page is sent as the page unloads.

Each event also carries the page it happened on, `$path`, like every event.

If you turn one on, say so where you describe what your site measures. For example:

- *Outbound links:* "When you follow a link to another site, we record that site's name,
  not the address of the page."
- *Downloads:* "When you download a file, we record the file's name."
- *Email and phone links:* "When you tap an email or phone link, we record that you did,
  never the address or number."

## Form submissions

From 0.7.0, `formSubmissions: true` sends `form_submit` each time a form on the page is
submitted. It is off until you turn it on, because it is a kind of collection your own privacy
wording should mention first.

| Option | Event | Properties |
| --- | --- | --- |
| `formSubmissions` | `form_submit` | `$form`: the form's `id`, or its `name` when it has no id, up to 64 characters; none when it has neither |

It never reads a field, a value or the address the form is sent to. A form the browser refuses
as invalid fires no submit, so it is not counted, and the submit is never stopped or delayed: one
that leaves the page is sent as the page unloads. Give each form you want to tell apart an `id`,
such as `<form id="newsletter">`, and make a [goal](/guide/goals) of `form_submit` where `$form`
is `newsletter`.

If you turn it on, say so where you describe what your site measures. For example: "When you
send a form, we record which form it was, never what you typed."

## `client.track(name, props?)`

Queues an event.

```js
analytics.track("page_view", { path: location.pathname });
```

The name must match `^[a-z0-9_]{1,64}$`. An invalid name is reported through `onError` and
never enters the queue.

## `client.flush()`

Sends everything queued. Always resolves, never rejects.

You rarely need it: the unload handlers cover leaving the page, and the queue sends itself at
50 events.

## Single-page applications

A single-page app changes the address without loading a new document. From 0.5.0,
`init({ pageViews: "history" })` sends a `page_view` when it starts and each time the path
changes, through `history.pushState`, `history.replaceState` or the back and forward buttons.
Only a new path counts: a change to the query string or the hash alone is the same page, and
a router replacing the starting address with itself, as most do on load, is not a second
view. The script tag does this by default.

Without the option, track route changes yourself, or your page-view numbers count first loads
only. See [the install guide](/guide/install-web#single-page-applications). With the option on,
a `page_view` you send yourself for the page just counted is not sent again, so a site that
already tracks its routes does not count each page twice.

## Running more than one instance on a page

Supported. A tag manager and a hardcoded snippet can coexist, and each write key gets its own
queue, so one product's events are never billed to another. From 0.8.0, a second copy of the
script tag with the same write key starts nothing and leaves the first client in place, so a
site with the tag by hand that also installs a plugin is not counted twice.

## Storage that refuses to work

Safari's private browsing, a blocked third-party frame, and a site over quota all make
browser storage throw — in some cases on the property access itself, before any read. The SDK
falls back to an in-memory queue. Events still send during that visit; they do not survive a
reload. Your page is never taken down by this script.

## Sending as the page unloads

The final send uses the browser's keep-alive mechanism so it survives the page going away.
Browsers cap those requests at 64 KB, so an unusually large queue omits the guarantee for
that one send rather than failing: the events stay queued and go out on the next page load.

## What the SDK guarantees

- **Nothing is lost to a reload.** Events are persisted before any send.
- **Nothing is sent twice.** Progress is recorded after every batch.
- **The queue is bounded** at 500 events, dropping the oldest first.
- **Retries back off** 30 seconds after a failure, so an offline visitor does not make one
  request per event.
