---
description: The collector's HTTP API, for sending events from a platform without an SDK.
---

# Collector HTTP API

The SDKs are the supported way to send events, and they handle queueing, retries and
deduplication for you. This page is for everything else: a mobile, desktop, server or game
app, or checking by hand that a write key works. [Install in an app](/guide/install-app) walks
through sending from each platform, with runnable examples.

## `POST /v1/collect`

```
POST https://analyticstrend.com/v1/collect
Content-Type: application/json
```

Any origin may call it from a browser; the write key is the only credential, and it can only
[write](/guide/projects#the-write-key).

```bash
curl https://analyticstrend.com/v1/collect \
  -H "content-type: application/json" \
  -d '{
    "writeKey": "wk_your_key_here",
    "client": "web",
    "clientVersion": "my-app-1.0.0",
    "anonymousId": "5f0c6c0e-7f7e-4a51-9d0b-1f9f3c1b2a77",
    "events": [
      { "id": "0b6f4c2e-1", "name": "settings_opened", "ts": "2026-09-28T14:03:11.000Z", "props": { "tab": "privacy" } }
    ]
  }'
```

### The batch

| Field | Required | What it is |
| --- | --- | --- |
| `writeKey` | yes | The project's write key. |
| `client` | yes | `"web"`, `"extension"` or `"app"`: an app is anything sending without an SDK. |
| `clientVersion` | yes | What is sending: your own version string is fine. Up to 64 characters. |
| `appVersion` | no | The version of the product being measured, as you name it, for [Versions](/guide/versions). Up to 64 characters, kept as sent. |
| `anonymousId` | yes, except from `web` | One random identifier per install or browser, up to 64 characters. A `web` batch may leave it out, to be counted with nothing stored on the device. |
| `location` | no | `false` to keep no country or region for this batch, as a server sending on a user's behalf does. |
| `os` | no | What an app runs on, since a native app's User-Agent names nothing: `"iOS"`, `"Android"`, `"macOS"`, `"Windows"`, `"Linux"` or `"ChromeOS"`. Used only when the User-Agent names no system. |
| `deviceType` | no | `"mobile"`, `"tablet"` or `"desktop"`. Used only alongside `os`. |
| `events` | yes | 1 to 100 events. |

`anonymousId` is how AnalyticsTrend counts people, so generate it once, randomly, store it,
and send the same one every time. Never use an email address, an account id or anything else
that identifies a person: it would make your data personal data, and it can be joined with
other data in a way a random value cannot.

A `web` batch without `anonymousId` is counted the way a website with Storage off is: by a hash
of the day's secret, the project, the IP address and the User-Agent, for that day only. See
[When to turn Storage on](/guide/storage).

### Each event

| Field | Required | What it is |
| --- | --- | --- |
| `name` | yes | Matches `^[a-z0-9_]{1,64}$`. See [naming](/guide/naming). |
| `ts` | yes | When it happened, as an ISO 8601 timestamp, within 7 days of now. |
| `id` | no | A unique id for this event, up to 64 characters. Send the same id when you retry. |
| `props` | no | An object of your own properties, up to 2048 bytes as JSON. |

Delivery over a network is at-least-once: a request can succeed and its answer still be lost.
With an `id`, the collector stores the event once however many times it arrives, so always
send one and keep it the same across retries.

Keys starting with `$` are reserved for what the SDKs capture themselves. Only the documented
ones, such as `$path` and `$referrer`, are accepted; any other `$` key rejects the event. An
app sends one itself: `$screen`, the screen it shows, on a `screen_view` event (see
[Screens](/guide/install-app#screens)).

`page_engagement` is the web SDK's record of how long a page was visible, with
`$engaged_ms`: a whole number of milliseconds from 1,000 to 1,800,000. An `$engaged_ms` out
of that range, or on any other event, is dropped and the event kept. The event is stored, used
for visit duration and bounce rate, and counted nowhere else: it is not an event in your
reports, a step or a goal, and it never makes a visitor active.

`form_submit` is the web SDK's record that a form was submitted, from 0.7.0 and only when the
site turns on `formSubmissions`, with `$form`: the form's `id`, or its `name` when it has no id,
up to 64 characters. Never a field, a value or the address the form is sent to. See
[form submissions](/reference/web-sdk#form-submissions).

### Responses

| Status | Meaning | Retry? |
| --- | --- | --- |
| `202` | Accepted. The body says what was kept and what was not. | No |
| `400` | The batch itself is malformed: no write key, a bad `client`, no events or more than 100. | No |
| `401` | Unknown write key: wrong, or rotated. | No |
| `402` | The account has had no plan for 30 days since its trial or subscription ended. Nothing is stored. See [When a trial ends](/guide/plans-and-usage#when-a-trial-ends). | No |
| `408`, `429`, `5xx` | Try again later, with the same event ids. A `429` means the project sent more than 50 events a second, or one address more than 10; its `Retry-After` header says how many seconds to wait. | Yes |

A `202` is not proof every event was kept. One bad event does not reject the batch:

```json
{
  "accepted": 1,
  "rejectedNames": ["event_number_201"],
  "invalidEvents": [{ "index": 2, "error": "event ts must be an ISO timestamp for event opened" }]
}
```

- `accepted` counts the events stored by this request. A retried duplicate is not counted
  again.
- `rejectedNames` are names refused because the project already has 200 distinct ones.
- `invalidEvents` are events that failed validation, by their position in `events`.
- `filtered: "bot"` means the request came from a crawler or a headless browser, and nothing
  in it was stored. A request from an HTTP library such as curl or Node is never treated as a
  bot, since sending from a server is supported; it just records no browser or device.
- `filtered: "origin"` means the project lists who may send it events, and this request's
  `Origin` is not on the list, or it had none. Nothing in it was stored. See
  [Limit which sites can send events](/guide/projects#limit-which-sites-can-send-events).
- `filtered: "paused"` means the account passed its pause point this month, and nothing in
  the request was stored until the first of the next month or a larger plan, as in
  `{ "accepted": 0, "rejectedNames": [], "invalidEvents": [], "filtered": "paused" }`. See
  [When collection pauses](/guide/plans-and-usage#when-collection-pauses).

## `GET /v1/uninstall`

Used by the extension SDK as the page a browser opens when an extension is removed, with
`k` set to the write key and `u` to the anonymous id. It answers `204`, whatever it is given, unless the
project has an uninstall page: then, once the uninstall is counted, it answers `302` to that page,
exactly as saved, with no part of the query carried along and no referrer. See
[Open a page after an uninstall](/guide/projects#after-an-uninstall).

## What the collector works out from each request

Besides the batch, the collector reads three things from a request, keeps only what it works out
from them, and discards the rest:

- **The IP address**, for a country, and in 21 countries a region: a state, province or
  territory from a fixed list, never a town. The address itself is not stored.
- **The `User-Agent` and `Sec-CH-UA` headers**, for a browser family, an operating system
  family and a device type, never a version. The headers themselves are not stored. When they
  name no system, as a native app's do not, the batch's `os` and `deviceType` are used
  instead, and no browser is recorded.
- **The `Accept-Language` header**, for the browser's primary language, such as `pt` from
  `pt-BR,pt;q=0.9`, from a fixed list of codes. The header itself is not stored.

Nothing else about the request is kept. The request log records its method and route only. The
full list of what is collected is in [What it collects](/guide/what-is-analyticstrend#what-it-collects).

## Limits

Every limit the collector enforces is on the [limits](/reference/limits) page.
