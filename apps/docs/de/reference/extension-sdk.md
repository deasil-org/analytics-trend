---
description: "Referenz für @analyticstrend/extension, das SDK für Chrome- und Firefox-Erweiterungen: initBackground, track, flush, Einwilligung und Deinstallationserfassung."
source: 3c066fb4c3dfa82f
---

# Referenz des Erweiterungs-SDKs

`@analyticstrend/extension`. Chromium und Firefox, ein Paket.

## `initBackground(options)` {#initbackground-options}

Rufen Sie es auf der obersten Ebene Ihres Hintergrundskripts auf, bei jedem Start. Gibt sofort
einen Client zurück. Warten Sie nicht mit `await` darauf: Chrome führt keinen Service Worker aus,
der `await` auf oberster Ebene verwendet, und die Erweiterung sendet dann nichts.

```js
const analytics = initBackground({
  writeKey: "wk_...",
  uninstallTracking: true,
});
```

| Option | Typ | Standard | Hinweise |
| --- | --- | --- | --- |
| `writeKey` | `string` | Pflicht | Aus dem Bereich Einstellungen Ihres Dashboards. Absichtlich öffentlich. |
| `endpoint` | `string` | `https://analyticstrend.com` | Ein anderer Collector als der von AnalyticsTrend. |
| `appVersion` | `string` | die `version` des Manifests | Die Version Ihrer Erweiterung, für [Versionen](/de/guide/versions). Ab 0.6.0 wird die des Manifests gesendet, wenn Sie keine angeben. |
| `uninstallTracking` | `boolean` | `false` | Registriert die Deinstallations-URL bei jedem Start. Nötig für korrektes Verhalten in Firefox, siehe unten. Welche Seite der Browser danach öffnet, legen Sie in den Einstellungen des Projekts fest. |
| `onError` | `(error) => void` | keine | Nur zur Diagnose. Wirft nie, ändert nie das Verhalten. |
| `respectGlobalPrivacyControl` | `boolean` | `true` | Solange der Browser Global Privacy Control sendet, wird nichts gesendet oder gespeichert. Setzen Sie `false` nur auf Grundlage einer durchdachten rechtlichen Einschätzung. Siehe [unten](#global-privacy-control). |
| `clearDataOnGlobalPrivacyControl` | `boolean` | `false` | Löscht außerdem die gespeicherte Kennung und Warteschlange, wenn das Signal erscheint. Wird ignoriert, wenn das Signal nicht befolgt wird. |
| `consent` | `() => boolean \| Promise<boolean>` | keine | Der eigene Ein-/Aus-Schalter Ihrer Erweiterung. Wird vor jedem Ereignis und jedem Senden abgefragt; alles außer `true`, ein Fehler oder ein abgelehntes Promise gilt als aus. Siehe [unten](#your-own-consent-switch). |

Gibt `{ track, flush, enabled, consentChanged }` synchron zurück. Sein Nachrichten-Listener wird
angehängt, bevor die Funktion zurückkehrt, sodass ein Ereignis aus einem Content Script, das einen
angehaltenen Hintergrund weckt, nicht verloren geht. Ereignisse werden etwa fünf Sekunden nach dem
Erfassen gesendet, mit wachsendem Abstand, solange der Collector Fehler liefert, und was noch in der
Warteschlange liegt, wird beim nächsten Start des Hintergrunds gesendet.

### Warum `uninstallTracking` hierher gehört {#why-uninstalltracking-belongs-here}

Chrome merkt sich eine Deinstallations-URL über Neustarts des Service Workers hinweg; Firefox
vergisst sie, wenn die Ereignisseite entladen wird. Sie aus `initBackground` zu registrieren, heißt,
dass es in beiden Browsern bei jedem Start des Hintergrunds geschieht, sodass der Unterschied keine
Rolle mehr spielt. Sie stattdessen aus einem Handler `onInstalled` zu registrieren, funktioniert in
Chrome für immer und hört in Firefox innerhalb einer Minute auf zu funktionieren.

## Global Privacy Control {#global-privacy-control}

Ab 0.3.0 prüft das SDK vor jedem Ereignis Global Privacy Control, neben der Einwilligung zur
Datenerhebung in Firefox, und sendet nichts, solange es vorhanden ist. Das geschieht nach bestem
Bemühen: Das Signal ist für Websites gedacht, und nicht jeder Browser macht es dem Hintergrund
einer Erweiterung zugänglich.

Die Kennung wird erst erzeugt, wenn die Erfassung erlaubt ist. Die Deinstallations-URL wird in dem
Moment geleert, in dem die Erfassung nicht mehr erlaubt ist, durch das Signal oder eine
zurückgezogene Einwilligung, und wieder registriert, wenn sie weitergeht. `await client.enabled()`
sagt, ob etwas gezählt wird. Die beiden Optionen funktionieren wie im
[Web-SDK](/de/reference/web-sdk#global-privacy-control).

## Der Standortschalter von Firefox {#firefox-s-location-toggle}

Ab 0.4.0 gilt: Deklariert Ihr Manifest `locationInfo` als optionale Berechtigung zur Datenerhebung
und hat die Person sie ausgeschaltet, werden Ereignisse weiter gesendet, jeder Stapel als
`location: false` markiert, und der Collector ermittelt aus der Anfrage weder Land noch Region. Der
Deinstallationslink trägt dieselbe Wahl. Das wird bei jedem Senden geprüft, sodass eine
Meinungsänderung ohne Neustart gilt, und `hasLocationConsent(api)` sagt Ihnen die aktuelle Antwort.
Eine Erweiterung, die sie nicht deklariert, und jede Chrome-Erweiterung sind nicht betroffen. Siehe
die [Firefox-Installationsanleitung](/de/guide/install-firefox) für das Manifest.

## Ihr eigener Einwilligungsschalter {#your-own-consent-switch}

Ab 0.5.0 lässt `consent` die eigene Einstellung Ihrer Erweiterung entscheiden, in jedem Browser.
Chrome hat keine eingebaute Auswahl für Analytics, also fragt eine Erweiterung dort auf diese Weise
zuerst.

```js
const analytics = initBackground({
  writeKey: "wk_...",
  uninstallTracking: true,
  consent: async () => (await chrome.storage.local.get("shareUsage")).shareUsage === true,
});

// After the person changes the setting:
analytics.consentChanged();
```

Es wird vor jedem Ereignis und jedem Senden abgefragt, zusammen mit der Einwilligung in Firefox und
Global Privacy Control, und alle müssen es erlauben. Solange es Nein sagt, werden Ereignisse
verworfen statt eingereiht, keine Kennung wird erzeugt, und der Deinstallationslink wird geleert.
Alles außer `true`, ein Fehler oder ein abgelehntes Promise gilt als Nein. `consentChanged()` lässt
den Deinstallationslink einer Änderung sofort folgen; es sendet nichts.

## `client.track(name, props?)` {#client-track-name-props}

Reiht ein Ereignis ein. Gibt ein Promise zurück, das sich erfüllt, sobald das Ereignis gespeichert
ist.

```js
analytics.track("session_saved", { itemCount: 12 });
```

Warten Sie nicht mit `await` darauf, wo eine Person wartet. Operationen auf der Warteschlange
laufen nacheinander, sodass ein `track` während eines langsamen Sendens wartet, bis dieses fertig
ist. Es ist dafür gemacht, aufgerufen und vergessen zu werden.

Der Name muss auf `^[a-z0-9_]{1,64}$` passen. Ein ungültiger Name wird über `onError` gemeldet und
gelangt nie in die Warteschlange, sodass er die Ereignisse daneben nicht beeinträchtigen kann.

## `client.flush()` {#client-flush}

Sendet alles Eingereihte. Erfüllt sich immer, wird nie abgelehnt, auch wenn das Netzwerk ausfällt,
und genau deshalb lässt es sich gefahrlos aus einem Timer ohne `catch` aufrufen.

Sie brauchen es selten. `initBackground` leert die Warteschlange beim Start, und die Warteschlange
sendet sich selbst, sobald sie 50 Ereignisse erreicht.

## `trackFromContentScript(name, props?)` {#trackfromcontentscript-name-props}

Sendet ein Ereignis aus einem Content Script oder Popup an den Hintergrundkontext, dem die
Warteschlange gehört.

```js
trackFromContentScript("popup_opened", { source: "toolbar" });
```

Kehrt sofort zurück und wirft nie. Ist kein Listener im Hintergrund aktiv (der Service Worker
startet noch, oder die Erweiterung wird neu geladen), wird das Ereignis verworfen statt eingereiht,
weil ein Content Script keinen dauerhaften Ort hat, um es aufzubewahren.

## `enableUninstallTracking(options)` {#enableuninstalltracking-options}

Registriert die Deinstallations-URL direkt. Bevorzugen Sie `uninstallTracking: true` bei
`initBackground`.

```js
enableUninstallTracking({ writeKey, anonymousId, endpoint });
```

Rufen Sie es selbst auf, dann bedingungslos bei jedem Start des Hintergrunds, nie in
`onInstalled`.

## `getBrowserApi()` {#getbrowserapi}

Gibt den Namensraum `browser` von Firefox oder `chrome` von Chromium zurück, je nachdem, welcher
existiert. Wirft außerhalb eines Erweiterungskontexts mit einer klaren Meldung.

## `getOrCreateAnonymousId(api)` {#getorcreateanonymousid-api}

Liest die gespeicherte Kennung und erzeugt und speichert beim ersten Aufruf eine.

Das ist ein Prüfen-dann-Handeln. Gleichzeitig aus zwei Kontexten aufgerufen, kann es zwei Kennungen
erzeugen, von denen eine gewinnt. Bei normaler Nutzung gibt es keinen Wettlauf, weil nur
`initBackground` es aufruft und ein Browser immer nur einen Hintergrundkontext gleichzeitig
ausführt.

## Was das SDK garantiert {#what-the-sdk-guarantees}

- **Ein Abbruch kostet nichts.** Ereignisse werden vor jedem Senden gespeichert, sodass ein mitten
  im Senden angehaltener Service Worker nichts verliert.
- **Nichts wird zweimal gesendet.** Der Fortschritt wird nach jedem Stapel festgehalten, sodass ein
  Neustart fortsetzt, statt zu wiederholen.
- **Die Warteschlange ist begrenzt.** Bei 500 Ereignissen werden die ältesten verworfen, sodass das
  jüngste Verhalten bleibt statt eines veralteten Anfangs.
- **Wiederholungen werden seltener.** Nach einem fehlgeschlagenen Senden wartet die automatische
  Wiederholung 30 Sekunden, sodass ein Browser ohne Verbindung nicht eine Anfrage pro Ereignis
  stellt.
