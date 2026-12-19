---
description: "AnalyticsTrend in eine Firefox-Erweiterung einbauen: das Manifest, der Lebenszyklus im Hintergrund und die Deinstallationserfassung, die sich von Chrome unterscheiden, Schritt für Schritt."
source: 429c9b2732388813
---

# In einer Firefox-Erweiterung installieren

::: tip Sie nutzen ein Framework?
Es gibt Anleitungen für [WXT](/de/guide/install-wxt), [Plasmo](/de/guide/install-plasmo) und
[CRXJS](/de/guide/install-crxjs) sowie eine WXT-Startvorlage, die bereits misst.
:::

Das SDK ist dasselbe, das Chrome nutzt. Anders sind das Manifest, der Lebenszyklus des Hintergrunds
und ein Verhalten der Deinstallationserfassung, das still bricht, wenn Sie hier der
Chrome-Anleitung folgen. Deshalb ist dies eine eigene Seite.

## 1. Das Paket installieren {#_1-install-the-package}

```bash
npm install @analyticstrend/extension
```

::: info Versionierung
Das SDK liegt noch unter `1.0.0`, daher kann eine inkompatible Änderung in einer Minor-Version
kommen. Legen Sie eine exakte Version fest, wenn Ihnen das wichtig ist.
:::

## 2. Im Hintergrundskript initialisieren {#_2-initialise-in-the-background-script}

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
});

analytics.track("extension_started");
```

Identisch mit Chrome, und das ist Absicht. Das SDK löst den Namensraum `browser` von Firefox oder
den Namensraum `chrome` von Chromium selbst auf, sodass Sie kein Polyfill brauchen und keine zwei
Codepfade schreiben. Firefox würde hier ein `await` auf oberster Ebene dulden, aber Chrome führt
keinen Service Worker aus, der eines verwendet, also sollte Code, den beide teilen, darauf
verzichten.

Ab `@analyticstrend/extension` 0.6.0 trägt jeder Stapel die `version` Ihres Manifests, sodass
[Versionen](/de/guide/versions) ohne weiteren Code funktioniert.

## 3. Das Manifest deklarieren {#_3-declare-the-manifest}

Firefox unterstützt Manifest V3, aber Hintergrundseiten sind dort Ereignisseiten statt Service
Worker, und Firefox verlangt für mehrere APIs eine ausdrückliche Add-on-ID:

```json
{
  "manifest_version": 3,
  "background": { "scripts": ["background.js"], "type": "module" },
  "permissions": ["storage"],
  "browser_specific_settings": {
    "gecko": {
      "id": "your-extension@example.com",
      "strict_min_version": "140.0",
      "data_collection_permissions": {
        "required": ["none"],
        "optional": ["technicalAndInteraction", "locationInfo"]
      }
    }
  }
}
```

Beachten Sie `background.scripts`, nicht `background.service_worker`. Ein Manifest, das nur die
Chrome-Form enthält, lädt in Firefox und führt Ihren Hintergrundcode nie aus, was sich als
„überhaupt keine Ereignisse“ zeigt, ohne etwas in der Konsole, das es erklärt.

## 4. Deklarieren, was Sie erheben, und die Antwort respektieren {#_4-declare-what-you-collect-and-respect-the-answer}

Seit November 2025 müssen neue Firefox-Erweiterungen ihre Datenerhebung im Manifest deklarieren,
und ab 2026 verlangt Mozilla das von jeder Erweiterung. Analytics fällt unter
`technicalAndInteraction`, das Mozillas Schema **nur als optional** akzeptiert: Firefox zeigt es
während der Installation als Schalter, und die Person kann es danach in den Einstellungen des
Add-ons ändern.

Firefox setzt die Antwort technisch nicht durch. Es speichert die Wahl und überlässt es der
Erweiterung, sie zu befolgen, sodass ein SDK, das sie ignoriert, jede Erweiterung, die es nutzt,
still in einen Richtlinienverstoß bringen würde. Dieses tut das nicht: Ist die Berechtigung
deklariert und nicht erteilt, verwirft `track` das Ereignis, statt es einzureihen, und nichts wird
gespeichert oder gesendet. Schaltet die Person sie später ein, wird ohne Neustart wieder gesendet.

Nichts davon betrifft Chrome, das keine solche Berechtigung hat. Und es gilt nur, wenn Sie die
Berechtigung deklarieren: Eine Erweiterung, die nichts deklariert, hat keinen Schalter angeboten,
also gibt es nichts zu befolgen, und das SDK sendet wie gewohnt.

Der Collector ermittelt aus der Adresse jeder Anfrage außerdem ein Land und in manchen Ländern
einen Bundesstaat oder eine Provinz. Mozilla zählt das als `locationInfo`, also deklariert das
Manifest oben es ebenfalls, als zweiten optionalen Schalter. Ab 0.4.0 befolgt das SDK ihn von
selbst: Mit ausgeschaltetem Standort und eingeschaltetem Analytics werden Ereignisse weiter
gesendet, so markiert, dass der Collector daraus kein Land und keine Region ermittelt, und der
Deinstallationslink trägt dieselbe Wahl. Analytics auszuschalten stoppt weiterhin alles.

Um nach einer Ablehnung einen Weg zurück anzubieten, fordern Sie die Berechtigung über einen Klick
an:

```js
import { getBrowserApi, hasDataConsent, ANALYTICS_DATA_PERMISSION } from "@analyticstrend/extension";

button.addEventListener("click", async () => {
  // Firefox refuses a permission request that did not come from a user action.
  await getBrowserApi().permissions.request({ data_collection: [ANALYTICS_DATA_PERMISSION] });
});

// Anywhere you want to show whether analytics are on:
const on = await hasDataConsent(getBrowserApi());
```

Das [einfache Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/plain)
macht genau das, in seinem Popup.

## Der Unterschied bei der Deinstallationserfassung {#the-uninstall-tracking-difference}

Das ist der, der zuschlägt.

Chrome merkt sich eine Deinstallations-URL über Neustarts des Service Workers hinweg.
**Firefox nicht.** Seine Ereignisseite muss `setUninstallURL` bei jedem Lauf des Hintergrundskripts
erneut aufrufen, sonst hört die Deinstallationserfassung auf zu funktionieren, sobald die Seite zum
ersten Mal entladen wird, und das geschieht etwa innerhalb einer Minute nach der Installation.

`uninstallTracking: true` an `initBackground` zu übergeben, erledigt das, weil `initBackground` in
beiden Browsern bei jedem Start des Hintergrunds läuft. Rufen Sie stattdessen
`enableUninstallTracking` selbst auf, dann bedingungslos auf oberster Ebene:

```js
// Correct on both browsers.
enableUninstallTracking({ writeKey, anonymousId, endpoint });
```

```js
// Works on Chrome forever. Stops working on Firefox within the minute.
browser.runtime.onInstalled.addListener(() => {
  enableUninstallTracking({ writeKey, anonymousId, endpoint });
});
```

`onInstalled` feuert einmal. In Chrome bleibt die gesetzte URL bestehen, sodass sich der Fehler nie
zeigt. In Firefox wird die Ereignisseite entladen, die URL vergessen, und Deinstallationen werden
still nicht mehr erfasst, mit einem Dashboard, das gut aussieht, nur falsch ist.

## Bevor Sie bei AMO einreichen {#before-you-submit-to-amo}

Mozilla prüft Add-ons von Hand, und die prüfende Person liest Ihren Quellcode. Die
[Seite zu den Store-Richtlinien](/de/guide/store-policy) erklärt, worauf geachtet wird und was Sie
in Ihre Angaben zur Datenerhebung schreiben.

## Prüfen {#verify-it}

Laden Sie das Add-on vorübergehend über `about:debugging`, nutzen Sie es, und sehen Sie sich dann
den Bereich Ereignisse in Ihrem Dashboard an. Entfernen Sie es danach, und prüfen Sie, dass ein
Ereignis `uninstall` ankommt, denn diesen Weg soll diese Seite schützen.

Ein Haken, wenn Sie `technicalAndInteraction` deklarieren: Ein vorübergehendes Add-on durchläuft
nie den Installationsablauf, also startet es mit dieser Berechtigung **nicht** erteilt, und das SDK
sendet zu Recht nichts. Fordern Sie sie zuerst über einen Klick an, wie es das Popup der
Beispielerweiterung tut, sonst debuggen Sie eine Stille, die genau so funktioniert wie
vorgesehen.
