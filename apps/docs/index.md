---
description: "AnalyticsTrend documentation: install guides for websites, browser extensions and apps, the SDK reference, and how to use events, goals and funnels."
layout: home

hero:
  name: AnalyticsTrend
  text: Product analytics without the cookie banner.
  tagline: >
    Privacy-first product analytics for websites, browser extensions, and mobile, desktop and
    server apps. Events, goals, funnels, journeys and retention, with nothing collected about
    who people are and nothing loaded at runtime for a store to object to.
  actions:
    - theme: brand
      text: Get started
      link: /guide/what-is-analyticstrend
    - theme: alt
      text: On a website
      link: /guide/install-web
    - theme: alt
      text: In a browser extension
      link: /guide/install-chrome
    - theme: alt
      text: Mobile, desktop and server apps
      link: /guide/install-app
    - theme: alt
      text: Live demo
      link: https://analyticstrend.com/demo

# Each card has an icon, drawn in the theme's colours by home.css. The icons are decoration: the title beside each says it.
features:
  - title: Manifest V3 native, Chrome and Firefox
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.3 7 9.5 4-1.2 7-5 7-9.5V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>'
    details: >
      No remote code: in an extension the SDK is a package you bundle, and a website can load
      one pinned file whose integrity hash the browser checks. Events are kept before they are
      sent, so a service worker suspended mid-flush loses nothing.
    link: /guide/store-policy
    linkText: Store policy
  - title: One script tag, for any website
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/></svg>'
    details: >
      WordPress, Squarespace or plain HTML: one tag in the head, from jsDelivr,
      pinned to a version. It counts page views by itself, single-page apps included.
    link: /guide/install-web#without-a-build-step
    linkText: Add the tag
  - title: Ask your AI assistant
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v4M15 3v4M6 7h12v4a6 6 0 0 1-12 0V7ZM12 17v4"/></svg>'
    details: >
      Connect an AI client through MCP with a token an Admin allows, ask it about your
      numbers, and have it create projects and set up goals and funnels. Totals only, never raw
      events.
    link: /guide/connect-ai
    linkText: Connect an AI assistant
  - title: Your own events, in one line
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/></svg>'
    details: >
      A signup, a recipe saved, an export that failed: name what happened, add a property or
      two to group it by, and it shows among the latest events as it arrives.
    link: /guide/events
    linkText: Track an event
  - title: Goals
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/></svg>'
    details: >
      An event, an event with one property, or a page, counted as conversions, with its rate
      by source, referrer, entry page, country and device.
    link: /guide/goals
    linkText: Define a goal
  - title: Funnels
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z"/></svg>'
    details: >
      Two to eight goals in order, within an hour, a day or a week, and how many visitors
      carried on at each step. Totals only, never who.
    link: /guide/funnels
    linkText: Build a funnel
  - title: Journeys
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3"/></svg>'
    details: >
      What people do in sequence, from the start of a visit, after a step or before one,
      drawn as a flow you can follow step by step. Totals only, never who.
    link: /guide/journeys
    linkText: Read journeys
  - title: Where visitors came from
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>'
    details: >
      Search, social, email, tagged campaigns and AI assistants as channels, the sites that
      referred visitors by name, and the pages they landed on.
    link: /guide/reports#sources
    linkText: Sources and referrals
  - title: Retention by cohort
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>'
    details: >
      Visitors grouped by the week they first came, so you can see whether a release changed
      who came back.
    link: /guide/reports#retention
    linkText: Read retention
  - title: Countries and devices
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/></svg>'
    details: >
      Countries on a map, with regions in 21 of them, the languages people read, and browsers
      by name, operating systems and device types.
    link: /guide/reports#locations
    linkText: Locations and devices
  - title: Your data, as CSV
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>'
    details: >
      Every report table downloads as a spreadsheet. An Admin can download the raw events too,
      with each visitor's id replaced by a token that matches within that file only.
    link: /guide/reports#exporting
    linkText: Exporting
  - title: Nobody identified, by construction
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
    details: >
      By default a website stores nothing on the device: visitors are counted by a hash whose
      secret is deleted every day. Turn Storage on for a random identifier scoped to your
      project alone. No cookies, no lasting fingerprint, and IP addresses are discarded after a
      region lookup.
    link: /guide/what-is-analyticstrend#what-it-collects
    linkText: What it collects
---
