---
description: Die HTTP-API des Collectors, um Ereignisse von einer Plattform ohne SDK zu senden.
source: c9b7768779f8641d
---

# HTTP-API des Collectors

Die SDKs sind der unterstützte Weg, Ereignisse zu senden, und sie übernehmen für Sie Warteschlange,
Wiederholungen und Deduplizierung. Diese Seite ist für alles andere: eine Mobil-, Desktop-, Server-
oder Spiele-App oder die Prüfung von Hand, ob ein Schreibschlüssel funktioniert.
[In einer App installieren](/de/guide/install-app) zeigt das Senden von jeder Plattform, mit
lauffähigen Beispielen.

## `POST /v1/collect` {#post-v1-collect}

```
POST https://analyticstrend.com/v1/collect
Content-Type: application/json
```

Jeder Origin darf ihn aus einem Browser aufrufen; der Schreibschlüssel ist der einzige
Zugangsnachweis, und er kann nur [schreiben](/de/guide/projects#the-write-key).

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

### Der Stapel {#the-batch}

| Feld | Pflicht | Was es ist |
| --- | --- | --- |
| `writeKey` | ja | Der Schreibschlüssel des Projekts. |
| `client` | ja | `"web"`, `"extension"` oder `"app"`: Eine App ist alles, was ohne SDK sendet. |
| `clientVersion` | ja | Was sendet: Ihre eigene Versionsangabe genügt. Bis zu 64 Zeichen. |
| `appVersion` | nein | Die Version des gemessenen Produkts, so wie Sie sie benennen, für [Versionen](/de/guide/versions). Bis zu 64 Zeichen, so aufbewahrt, wie gesendet. |
| `anonymousId` | ja, außer bei `web` | Eine zufällige Kennung pro Installation oder Browser, bis zu 64 Zeichen. Ein `web`-Stapel darf sie weglassen, um gezählt zu werden, ohne etwas auf dem Gerät zu speichern. |
| `location` | nein | `false`, um für diesen Stapel weder Land noch Region zu behalten, wie es ein Server tut, der im Namen eines Nutzers sendet. |
| `os` | nein | Worauf eine App läuft, da der User-Agent einer nativen App nichts nennt: `"iOS"`, `"Android"`, `"macOS"`, `"Windows"`, `"Linux"` oder `"ChromeOS"`. Nur verwendet, wenn der User-Agent kein System nennt. |
| `deviceType` | nein | `"mobile"`, `"tablet"` oder `"desktop"`. Nur zusammen mit `os` verwendet. |
| `events` | ja | 1 bis 100 Ereignisse. |

Über `anonymousId` zählt AnalyticsTrend Menschen, also erzeugen Sie sie einmal, zufällig,
speichern Sie sie, und senden Sie jedes Mal dieselbe. Verwenden Sie nie eine E-Mail-Adresse, eine
Konto-ID oder irgendetwas anderes, das eine Person identifiziert: Das würde Ihre Daten zu
personenbezogenen Daten machen, und es ließe sich mit anderen Daten auf eine Weise verknüpfen, wie
es ein Zufallswert nicht kann.

Ein `web`-Stapel ohne `anonymousId` wird gezählt wie eine Website mit ausgeschalteter
Speicherung: über einen Hash aus dem Geheimnis des Tages, dem Projekt, der IP-Adresse und dem
User-Agent, nur für diesen Tag. Siehe [Wann Sie die Speicherung einschalten](/de/guide/storage).

### Jedes Ereignis {#each-event}

| Feld | Pflicht | Was es ist |
| --- | --- | --- |
| `name` | ja | Passt auf `^[a-z0-9_]{1,64}$`. Siehe [Benennung](/de/guide/naming). |
| `ts` | ja | Wann es passiert ist, als ISO-8601-Zeitstempel, innerhalb von 7 Tagen ab jetzt. |
| `id` | nein | Eine eindeutige ID für dieses Ereignis, bis zu 64 Zeichen. Senden Sie bei einer Wiederholung dieselbe ID. |
| `props` | nein | Ein Objekt Ihrer eigenen Eigenschaften, bis zu 2.048 Byte als JSON. |

Die Zustellung über ein Netzwerk erfolgt mindestens einmal: Eine Anfrage kann gelingen und ihre
Antwort trotzdem verloren gehen. Mit einer `id` speichert der Collector das Ereignis einmal, egal
wie oft es ankommt, also senden Sie immer eine und behalten Sie sie über Wiederholungen gleich.

Schlüssel, die mit `$` beginnen, sind für das reserviert, was die SDKs selbst erfassen. Nur die
dokumentierten, etwa `$path` und `$referrer`, werden angenommen; jeder andere `$`-Schlüssel lässt
das Ereignis scheitern. Eine App sendet einen selbst: `$screen`, den Bildschirm, den sie zeigt, bei
einem Ereignis `screen_view` (siehe [Bildschirme](/de/guide/install-app#screens)).

`page_engagement` ist die Aufzeichnung des Web-SDKs, wie lange eine Seite sichtbar war, mit
`$engaged_ms`: einer ganzen Zahl von Millisekunden von 1.000 bis 1.800.000. Ein `$engaged_ms`
außerhalb dieses Bereichs oder an einem anderen Ereignis wird verworfen und das Ereignis behalten.
Das Ereignis wird gespeichert, für Besuchsdauer und Absprungrate verwendet und sonst nirgends
gezählt: Es ist kein Ereignis in Ihren Berichten, kein Schritt und kein Ziel, und es macht einen
Besucher nie aktiv.

`form_submit` ist die Aufzeichnung des Web-SDKs, dass ein Formular abgeschickt wurde, ab 0.7.0 und
nur, wenn die Website `formSubmissions` einschaltet, mit `$form`: der `id` des Formulars oder
seinem `name`, wenn es keine ID hat, bis zu 64 Zeichen. Nie ein Feld, ein Wert oder die Adresse, an
die das Formular gesendet wird. Siehe [Formularübermittlungen](/de/reference/web-sdk#form-submissions).

### Antworten {#responses}

| Status | Bedeutung | Wiederholen? |
| --- | --- | --- |
| `202` | Angenommen. Der Body sagt, was behalten wurde und was nicht. | Nein |
| `400` | Der Stapel selbst ist fehlerhaft: kein Schreibschlüssel, ein ungültiger `client`, keine Ereignisse oder mehr als 100. | Nein |
| `401` | Unbekannter Schreibschlüssel: falsch oder erneuert. | Nein |
| `402` | Das Konto hat seit 30 Tagen nach dem Ende seiner Testphase oder seines Abonnements keinen Tarif. Nichts wird gespeichert. Siehe [Wenn eine Testphase endet](/de/guide/plans-and-usage#when-a-trial-ends). | Nein |
| `408`, `429`, `5xx` | Später erneut versuchen, mit denselben Ereignis-IDs. Ein `429` bedeutet, dass das Projekt mehr als 50 Ereignisse pro Sekunde gesendet hat oder eine Adresse mehr als 10; sein Header `Retry-After` sagt, wie viele Sekunden zu warten sind. | Ja |

Ein `202` beweist nicht, dass jedes Ereignis behalten wurde. Ein fehlerhaftes Ereignis lässt den
Stapel nicht scheitern:

```json
{
  "accepted": 1,
  "rejectedNames": ["event_number_201"],
  "invalidEvents": [{ "index": 2, "error": "event ts must be an ISO timestamp for event opened" }]
}
```

- `accepted` zählt die Ereignisse, die diese Anfrage gespeichert hat. Ein wiederholtes Duplikat
  wird nicht noch einmal gezählt.
- `rejectedNames` sind Namen, die abgelehnt wurden, weil das Projekt schon 200 unterschiedliche
  hat.
- `invalidEvents` sind Ereignisse, die die Prüfung nicht bestanden haben, nach ihrer Position in
  `events`.
- `filtered: "bot"` bedeutet, dass die Anfrage von einem Crawler oder einem Headless-Browser kam
  und nichts darin gespeichert wurde. Eine Anfrage aus einer HTTP-Bibliothek wie curl oder Node
  wird nie als Bot behandelt, da das Senden von einem Server unterstützt wird; sie erfasst nur
  keinen Browser und kein Gerät.
- `filtered: "origin"` bedeutet, dass das Projekt festlegt, wer ihm Ereignisse senden darf, und
  der `Origin` dieser Anfrage nicht auf der Liste steht oder fehlte. Nichts darin wurde
  gespeichert. Siehe
  [Einschränken, welche Websites Ereignisse senden dürfen](/de/guide/projects#limit-which-sites-can-send-events).
- `filtered: "paused"` bedeutet, dass das Konto in diesem Monat seine Pausengrenze überschritten
  hat und nichts aus der Anfrage gespeichert wurde, bis zum Ersten des nächsten Monats oder einem
  größeren Tarif, wie in
  `{ "accepted": 0, "rejectedNames": [], "invalidEvents": [], "filtered": "paused" }`. Siehe
  [Wenn die Erfassung pausiert](/de/guide/plans-and-usage#when-collection-pauses).

## `GET /v1/uninstall` {#get-v1-uninstall}

Wird vom Erweiterungs-SDK als die Seite verwendet, die ein Browser öffnet, wenn eine Erweiterung
entfernt wird, mit `k` als Schreibschlüssel und `u` als anonymer ID. Er antwortet `204`, egal was er
bekommt, außer das Projekt hat eine Seite nach der Deinstallation: Dann antwortet er, sobald die
Deinstallation gezählt ist, mit `302` auf diese Seite, genau wie gespeichert, ohne etwas aus der
Anfrage mitzunehmen und ohne Referrer. Siehe [Nach einer Deinstallation eine Seite öffnen](/de/guide/projects#after-an-uninstall).

## Was der Collector aus jeder Anfrage ermittelt {#what-the-collector-works-out-from-each-request}

Neben dem Stapel liest der Collector drei Dinge aus einer Anfrage, behält nur, was er daraus
ermittelt, und verwirft den Rest:

- **Die IP-Adresse**, für ein Land und in 21 Ländern eine Region: einen Bundesstaat, eine Provinz
  oder ein Territorium aus einer festen Liste, nie eine Stadt. Die Adresse selbst wird nicht
  gespeichert.
- **Die Header `User-Agent` und `Sec-CH-UA`**, für eine Browserfamilie, eine
  Betriebssystemfamilie und einen Gerätetyp, nie eine Version. Die Header selbst werden nicht
  gespeichert. Nennen sie kein System, wie die einer nativen App, werden stattdessen `os` und
  `deviceType` des Stapels verwendet, und kein Browser wird erfasst.
- **Der Header `Accept-Language`**, für die Hauptsprache des Browsers, etwa `pt` aus
  `pt-BR,pt;q=0.9`, aus einer festen Liste von Codes. Der Header selbst wird nicht gespeichert.

Sonst wird nichts von der Anfrage behalten. Das Anfrageprotokoll erfasst nur Methode und Route.
Die vollständige Liste dessen, was erfasst wird, steht unter
[Was es erfasst](/de/guide/what-is-analyticstrend#what-it-collects).

## Limits {#limits}

Jedes Limit, das der Collector durchsetzt, steht auf der Seite [Limits](/de/reference/limits).
