---
description: "AnalyticsTrend in eine Website einbauen, mit dem Web-SDK aus npm oder einem Script-Tag, und Seitenaufrufe, Links, Formulare und eigene Ereignisse zählen."
source: 35668721e250bf0c
---

# Auf einer Website installieren

Für eine gewöhnliche Website: die Landingpage Ihrer Erweiterung, Ihre Dokumentation, Ihre
Marketingseiten. Wenn Sie eine Erweiterung messen, folgen Sie stattdessen der Anleitung für
[Chrome](/de/guide/install-chrome) oder [Firefox](/de/guide/install-firefox).

Das SDK ist leicht: als Script-Tag mit gzip komprimiert etwa 4 KB, mit `init` und `track` aus
npm gebündelt unter 4 KB.

## 1. Das Paket installieren {#_1-install-the-package}

```bash
npm install @analyticstrend/web
```

## 2. Einmal initialisieren {#_2-initialise-once}

```js
import { init } from "@analyticstrend/web";

const analytics = init({ writeKey: "wk_your_key_here", pageViews: "history" });
```

`pageViews: "history"` sendet jetzt einen Seitenaufruf und jedes Mal, wenn sich der Pfad ändert,
sodass auch eine Website, die im Client routet, jede Seite zählt. Senden Sie `page_view` schon
selbst, lassen Sie es weg; siehe [Single-Page-Apps](#single-page-applications).

`init` registriert eigene Handler für `pagehide` und dafür, dass der Tab in den Hintergrund geht,
sodass eingereihte Ereignisse gesendet werden, wenn jemand die Seite verlässt. Außerdem sendet es
gleich beim Start alles, was von einem früheren Besuch übrig ist.

Das ist die ganze Integration. Traffic-Quellen und Seitenpfade werden für Sie erfasst: siehe
[was automatisch erfasst wird](/de/reference/web-sdk#what-is-captured-automatically), und
`init({ autoCapture: false })`, wenn Sie das lieber nicht möchten. Browser, die Global Privacy
Control senden, werden nicht gezählt; siehe [die Option](/de/reference/web-sdk#global-privacy-control).

## Ohne Build-Schritt {#without-a-build-step}

Auf WordPress, Google Tag Manager, Webflow oder Ghost folgen Sie der Anleitung der Plattform:
[WordPress](/de/guide/install-wordpress), [Google Tag Manager](/de/guide/install-gtm),
[Webflow](/de/guide/install-webflow) oder [Ghost](/de/guide/install-ghost). Für Squarespace
oder jede andere Website, auf der Sie `npm install` nicht ausführen können, fügen Sie jeder Seite
ein einziges Tag hinzu, im `<head>`:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js"
  integrity="sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

Es sendet einen Seitenaufruf, wenn die Seite lädt, und jedes Mal, wenn sich der Pfad ändert,
Single-Page-Apps eingeschlossen, und gibt der Seite `window.analyticsTrend`, um eigene Ereignisse
zu erfassen, etwa `window.analyticsTrend.track("signup")`. Die übrigen Optionen sind
data-Attribute, darunter Linkklicks und Downloads; siehe
[das Script-Tag](/de/reference/web-sdk#the-script-tag).

Die Version in der Adresse ist mit Absicht exakt. Eine veröffentlichte Version kann sich nie
ändern, und der Wert `integrity` lässt den Browser alles außer genau dieser Datei ablehnen. unpkg
liefert denselben Pfad als Ausweichquelle: `https://unpkg.com/@analyticstrend/web@0.10.0/dist/script.js`.

**Was jsDelivr sieht.** Die Datei von jsDelivr zu laden heißt, dass der Browser jedes Besuchers sie
bei jsDelivr anfragt, also sieht jsDelivr diese Anfrage, wie jedes CDN sie sehen würde. Wenn das
für Ihre Website wichtig ist, hosten Sie die Datei selbst.

**Selbst hosten.** Laden Sie die Datei von der Adresse oben herunter, liefern Sie sie von Ihrer
eigenen Website aus, ändern Sie `src` so, dass es auf Ihre Kopie zeigt, und behalten Sie den Wert
`integrity`. Dann wird nichts mehr von anderswo geladen.

**Ihre Content Security Policy**, falls Ihre Website eine sendet, braucht `script-src
https://cdn.jsdelivr.net` (oder Ihren eigenen Origin, wenn Sie die Datei hosten) und `connect-src
https://analyticstrend.com`.

**Nicht für Erweiterungen.** Manifest V3 verbietet entfernten Code, und ein Script-Tag ist
entfernter Code. Installieren Sie stattdessen das Paket; siehe die Anleitungen für
[Chrome](/de/guide/install-chrome) und [Firefox](/de/guide/install-firefox).

## Single-Page-Apps {#single-page-applications}

`init` läuft einmal pro Laden des Dokuments. Routet Ihre Website im Client (React Router, Vue
Router, SvelteKit, alles, was die URL ändert, ohne die ganze Seite neu zu laden), dann löst der
Wechsel zwischen Seiten überhaupt nichts aus, solange Sie es nicht sagen, und Ihre Seitenaufrufe
zählen nur das erste Laden.

Die einfachste Lösung ist `init({ writeKey, pageViews: "history" })`, wie in Schritt 2: Das SDK
sendet dann bei jeder Pfadänderung einen Seitenaufruf. Das Script-Tag tut das standardmäßig.

Oder erfassen Sie es selbst beim Routenwechsel, und lassen Sie `pageViews` weg. (Mit beidem zählt
nichts doppelt: Ein Seitenaufruf für die gerade gezählte Seite wird nicht noch einmal gesendet.)

```js
// React Router
import { useLocation } from "react-router";

useEffect(() => {
  analytics.track("page_view");
}, [location.pathname]);
```

Das ist mit Abstand der häufigste Grund, warum eine Web-Integration unbemerkt falsch misst, denn
die Zahlen sehen plausibel aus. Sie zählen schlicht etwas Engeres, als Sie denken.

Den Pfad müssen Sie nicht selbst übergeben. Das SDK liest ihn in dem Moment, in dem Sie `track`
aufrufen, und kann deshalb auch die Seite erfassen, *von der* Sie kamen, und den Flussbericht
aufbauen.

## Speicher, der den Dienst verweigert {#storage-that-refuses-to-work}

Das private Surfen in Safari, ein blockierter Frame eines Drittanbieters und eine Website über
ihrem Speicherkontingent lassen den Browserspeicher Fehler werfen. Das SDK weicht dann auf eine
Warteschlange im Arbeitsspeicher aus, statt zu scheitern: Ereignisse werden während dieses Besuchs
weiter gesendet, sie überstehen nur kein Neuladen. Unser Skript legt Ihre Seite nie lahm.

## Einschränken, welche Websites Ereignisse senden dürfen {#limit-which-sites-can-send-events}

Sobald es funktioniert, können Sie die Domains eintragen, die Ereignisse an dieses Projekt senden
dürfen, damit eine Kopie Ihres Snippets auf der Website eines anderen nicht mitzählt. Siehe
[Einschränken, welche Websites Ereignisse senden dürfen](/de/guide/projects#limit-which-sites-can-send-events).

## Prüfen {#verify-it}

Laden Sie eine Seite, und sehen Sie sich dann den Bereich Ereignisse in Ihrem Dashboard an.
