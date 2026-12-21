---
description: "Referenz für @analyticstrend/web: init, das Script-Tag, was automatisch erfasst wird, Link- und Formularereignisse, Single-Page-Apps und Global Privacy Control."
source: 63497657ee244676
---

# Referenz des Web-SDKs

`@analyticstrend/web`. Für gewöhnliche Websites.

Als Script-Tag mit gzip komprimiert etwa 4 KB; `init` und `track` bleiben unter 4 KB, wenn Ihr
Bundler sie einbindet.

## `init(options)` {#init-options}

Einmal pro Seitenladen aufrufen. Gibt einen Client zurück.

```js
const analytics = init({ writeKey: "wk_..." });
```

| Option | Typ | Standard | Hinweise |
| --- | --- | --- | --- |
| `writeKey` | `string` | Pflicht | Aus dem Bereich Einstellungen Ihres Dashboards. Absichtlich öffentlich. |
| `endpoint` | `string` | `https://analyticstrend.com` | Ein anderer Collector als der von AnalyticsTrend. |
| `appVersion` | `string` | keine | Die Version Ihrer Website, um Releases zu vergleichen. |
| `onError` | `(error) => void` | keine | Nur zur Diagnose. Hat absichtlich keinen Standard, weil es in Ihrer Seite läuft und es nicht an uns ist, zu entscheiden, was in Ihrer Konsole landet. |
| `autoCapture` | `boolean` | `true` | Erfasst, woher der Besuch kam und zwischen welchen Seiten er sich bewegt. Siehe unten. |
| `engagement` | `boolean` | `true` | Ab 0.6.0. Erfasst, wie lange jede Seite sichtbar war, solange `autoCapture` eingeschaltet ist. Siehe [sichtbare Zeit](#visible-time). |
| `respectGlobalPrivacyControl` | `boolean` | `true` | Ein Browser, der Global Privacy Control sendet, sendet und speichert nichts. Setzen Sie `false` nur auf Grundlage einer durchdachten rechtlichen Einschätzung. Siehe [unten](#global-privacy-control). |
| `clearDataOnGlobalPrivacyControl` | `boolean` | `false` | Löscht außerdem eine Kennung und eine Warteschlange, die vor dem Erscheinen des Signals gespeichert wurden. Wird ignoriert, wenn das Signal nicht befolgt wird. |
| `countAutomatedBrowsers` | `boolean` | `false` | Ab 0.8.0. Zählt einen per Automatisierung gesteuerten Browser, der sonst nicht gezählt wird. Für End-to-End-Tests, die Ihre Ereignisse prüfen. Siehe [automatisierte Browser](#automated-browsers). |
| `pageViews` | `"history"` | keine | Ab 0.5.0. Sendet jetzt ein `page_view` und jedes Mal, wenn sich der Pfad ändert, Navigation innerhalb der App eingeschlossen. Lassen Sie es weg, wenn Sie `page_view` selbst senden. Siehe [Single-Page-Apps](#single-page-applications). |
| `outboundLinks` | `boolean` | `false` | Ab 0.5.0. Sendet `outbound_click`, wenn einem Link zu einer anderen Website gefolgt wird. Siehe [Link-Ereignisse](#link-events). |
| `fileDownloads` | `boolean` | `false` | Ab 0.5.0. Sendet `file_download`, wenn einem Link zu einer Datei gefolgt wird. |
| `contactLinks` | `boolean` | `false` | Ab 0.5.0. Sendet `email_click` oder `phone_click`, wenn einem E-Mail- oder Telefonlink gefolgt wird. |
| `formSubmissions` | `boolean` | `false` | Ab 0.7.0. Sendet `form_submit`, wenn ein Formular abgeschickt wird, nur mit der ID oder dem Namen des Formulars. Siehe [Formularübermittlungen](#form-submissions). |

Gibt `{ track, flush, enabled }` zurück. `enabled` ist false, wenn nichts gezählt wird: Der Browser hat
Global Privacy Control gesendet, oder er wird per Automatisierung gesteuert.

`init` registriert außerdem Handler für `pagehide` und dafür, dass der Tab in den Hintergrund geht,
und sendet gleich beim Start alles, was von einem früheren Besuch übrig ist.

## Das Script-Tag {#the-script-tag}

`dist/script.js`, für Websites ohne Build-Schritt, ist dasselbe SDK in einer Datei. Die
[Installationsanleitung](/de/guide/install-web#without-a-build-step) hat das genaue Tag. Es liest
diese Attribute aus seinem eigenen `<script>`-Element:

| Attribut | In `analyticsTrendConfig` | Bedeutung |
| --- | --- | --- |
| `data-write-key` | `writeKey` | Pflicht. Ohne es warnt das Skript einmal in der Konsole und tut nichts. |
| `data-endpoint` | `endpoint` | Ein anderer Collector als der von AnalyticsTrend, wie `init({ endpoint })`. |
| `data-auto-capture="false"` | `autoCapture` | Wie `init({ autoCapture: false })`. |
| `data-engagement="false"` | `engagement` | Wie `init({ engagement: false })`. |
| `data-respect-gpc="false"` | `respectGpc` | Wie `init({ respectGlobalPrivacyControl: false })`. |
| `data-clear-on-gpc="true"` | `clearOnGpc` | Wie `init({ clearDataOnGlobalPrivacyControl: true })`. |
| `data-count-automated="true"` | `countAutomated` | Ab 0.8.0, wie `init({ countAutomatedBrowsers: true })`. |
| `data-page-views` | `pageViews` | Ab 0.5.0 ein `page_view` beim Laden und bei jeder Pfadänderung, wie `init({ pageViews: "history" })`. `"load"` sendet nur beim Laden der Seite eines, wie es 0.4 tat; `"false"` sendet keines. |
| `data-outbound-links="true"` | `outboundLinks` | Wie `init({ outboundLinks: true })`. |
| `data-file-downloads="true"` | `fileDownloads` | Wie `init({ fileDownloads: true })`. |
| `data-contact-links="true"` | `contactLinks` | Wie `init({ contactLinks: true })`. |
| `data-form-submissions="true"` | `formSubmissions` | Ab 0.7.0, wie `init({ formSubmissions: true })`. |

Der Client ist `window.analyticsTrend`, mit denselben `track` und `flush` wie unten. Als
`type="module"` geladen, findet das Skript sein eigenes Tag nicht und startet nichts, also
verwenden Sie ein schlichtes `<script>`. Eines, das ein Tag-Manager später hinzufügt, funktioniert,
solange es die Attribute behält.

Vor 0.9.0 hieß der Client `window.analyticstrend`, das es nicht mehr gibt. Wenn Sie das Tag
aktualisieren, benennen Sie ihn in jedem Aufruf Ihrer Seiten um.

## Optionen aus einer globalen Variablen der Seite {#options-from-a-page-global}

Ab 0.8.0 liest das Skript seine Optionen auch aus `window.analyticsTrendConfig`, gesetzt, bevor das
Skript lädt. Das ist für eine Installation, die dem Tag, das sie hinzufügt, keine Attribute geben
kann, etwa die [Google-Tag-Manager-Vorlage](/de/guide/install-gtm). Die Schlüssel stehen in der
Tabelle oben, jedes Attribut in camelCase ohne `data-`, und die Werte sind dieselben Zeichenketten:

```html
<script>
  window.analyticsTrendConfig = { writeKey: "wk_your_key_here", outboundLinks: "true" };
</script>
```

Ein Attribut am Tag hat Vorrang vor demselben Schlüssel in der globalen Variablen. Ein Skript,
das nach dem Laden der Seite hinzukommt, startet ebenfalls, solange die globale Variable ihm einen
Schreibschlüssel gibt.

## Ereignisse, bevor das Skript lädt {#events-sent-before-the-script-loads}

Ab 0.8.0 werden Ereignisse, die vor dem Laden des Skripts in `window.analyticsTrendQueue` gelegt
werden, gesendet, sobald es startet, jedes einmal und in ihrer Reihenfolge. Was danach
hinzukommt, wird sofort gesendet, sodass dieselben Zeilen in beiden Fällen funktionieren:

```html
<script>
  window.analyticsTrendQueue = window.analyticsTrendQueue || [];
  window.analyticsTrendQueue.push(["signup", { plan: "free" }]);
</script>
```

Jeder Eintrag ist `[name, props]`, so wie `track` sie nimmt.

## Global Privacy Control {#global-privacy-control}

Ab 0.3.0 wird ein Browser, der [Global Privacy Control](https://globalprivacycontrol.org) sendet,
nicht gezählt: `init` gibt einen Client zurück, der nichts sendet, nichts speichert und keine
Listener registriert. Das Signal wird einmal pro Seitenladen gelesen.

Ihre Zahlen sinken um den Anteil der Besucher, die es senden. Kein Bericht kann zeigen, wie viele
das sind, denn es zu zeigen, hieße, Daten über sie zu erheben.

Standardmäßig bleiben eine Kennung oder eine Warteschlange, die vor dem Erscheinen des Signals
gespeichert wurden, ungesendet auf dem Gerät. Kein Datenschutzgesetz verlangt, sie zu löschen, da
das Signal um keine weitere Verarbeitung bittet. Setzen Sie `clearDataOnGlobalPrivacyControl: true`,
um sie trotzdem zu löschen.

```js
const analytics = init({
  writeKey: "wk_...",
  respectGlobalPrivacyControl: true, // the default
  clearDataOnGlobalPrivacyControl: true,
});
```

## Automatisierte Browser {#automated-browsers}

Ab 0.8.0 wird auch ein Browser nicht gezählt, der per Automatisierung gesteuert wird, etwa mit
Puppeteer, Playwright oder Selenium: Dort ist `navigator.webdriver` true, und `init` gibt denselben
Client zurück, der nichts sendet, nichts speichert und keine Listener registriert. Ein solcher
Browser ist weit öfter ein Crawler als ein Mensch, und einer, der ein echtes Chrome ausführt, sendet
einen gewöhnlichen User-Agent, sodass der Collector ihn nicht von einem Besucher unterscheiden kann.
Das Kennzeichen wird im Browser gelesen und nie gesendet.

Ein Crawler, der das Kennzeichen verbirgt, wird weiterhin gezählt. Nichts anderes am Browser wird
untersucht, um ihn zu finden, denn genau dort beginnt Fingerprinting.

Wenn Ihre eigenen End-to-End-Tests die Ereignisse prüfen, die Ihre Website sendet, zählen Sie sie
trotzdem:

```js
const analytics = init({ writeKey: "wk_...", countAutomatedBrowsers: true });
```

## Was automatisch erfasst wird {#what-is-captured-automatically}

Ab 0.2.0 hängt das SDK ein paar eigene Eigenschaften an, damit die Berichte Quellen und Seiten
funktionieren, ohne dass Sie Code schreiben. Sie tragen das Präfix `$`, damit sie nie mit einer
Ihrer Eigenschaften kollidieren.

Der Collector fügt von sich aus ein Land (in manchen Ländern mit einer Region), Browser-,
Betriebssystem- und Gerätefamilien und die Hauptsprache des Browsers hinzu, aus der Anfrage
ermittelt, statt vom SDK gesendet: siehe
[was der Collector aus jeder Anfrage ermittelt](/de/reference/collector-api#what-the-collector-works-out-from-each-request).

| Eigenschaft | Woher sie kommt |
| --- | --- |
| `$referrer` | der Hostname der verweisenden Website, wenn es nicht Ihre eigene ist |
| `$utm_source`, `$utm_medium`, `$utm_campaign`, `$utm_content`, `$utm_term` | die Einstiegs-URL |
| `$ref` | der Parameter `ref`, oder `source`, wenn es kein `ref` gibt |
| `$click_id` | der *Name* eines Parameters `gclid`, `msclkid` oder `fbclid`, nie sein Wert |
| `$path` | der aktuelle Pfad, bei jedem Ereignis |
| `$from_path` | der vorherige Pfad, nur bei Seitenaufrufen |
| `$engaged_ms` | wie lange eine Seite sichtbar war, in Millisekunden, nur bei `page_engagement` (ab 0.6.0) |

Drei Dinge, die man über dieses Verhalten wissen sollte:

- **Nur diese Parameternamen werden gelesen.** Der Rest der Query-String wird nie angesehen.
  Query-Strings enthalten regelmäßig E-Mail-Adressen und Tokens zum Zurücksetzen von Passwörtern,
  und ein Werkzeug, das sie einsammelt, könnte nicht ehrlich behaupten, nichts darüber zu erheben,
  wer Menschen sind.
- **Die Quelle wird einmal pro Dokument bestimmt.** `document.referrer` ändert sich nicht, wenn
  eine Single-Page-App die Route wechselt, also würde ein erneutes Lesen bei jedem Ereignis jeden
  Routenwechsel der Website zuschreiben, von der der Besuch ursprünglich kam.
- **`$from_path` funktioniert bei beiden Arten von Websites.** In einer Single-Page-App merkt sich
  das SDK den vorherigen Pfad selbst. Bei einem vollständigen Seitenladen greift es auf einen
  Referrer desselben Origins zurück, dessen Pfad erhalten bleibt, wo der eines fremden Origins auf
  einen Hostnamen gekürzt worden wäre.

Um alles auszuschalten:

```js
const analytics = init({ writeKey: "wk_...", autoCapture: false });
```

Der Namensraum `$` ist reserviert. Eine eigene Eigenschaft mit dem Präfix `$` zu senden, wird
abgelehnt, damit nie etwas von Ihnen für etwas gehalten wird, das wir erfasst haben.

## Sichtbare Zeit {#visible-time}

Ab 0.6.0, bei eingeschalteter automatischer Erfassung, erfasst das SDK, wie lange eine Seite
sichtbar war. Wenn die Seite verborgen oder geschlossen wird oder eine Single-Page-App zu einem
anderen Pfad wechselt, sendet es ein Ereignis `page_engagement`, dessen `$engaged_ms` sagt, wie
lange die Seite seit dem letzten sichtbar war. Zeit in einem Hintergrund-Tab zählt nicht. Unter
einer Sekunde wird nichts gesendet und auf das nächste gewartet; ein Ereignis sagt höchstens 30
Minuten, sodass ein über Nacht offener Tab einen Besuch nicht in die Länge ziehen kann.

Daraus werden [Besuchsdauer und Absprungrate](/de/guide/reports#visits-bounce-rate-and-visit-duration)
berechnet. Es trägt keine Identität über die zufällige Kennung hinaus, die jedes Ereignis hat, und
erscheint sonst nirgends in Ihren Berichten.

Es ist eine neue Art der Erfassung, die **standardmäßig eingeschaltet** ist, also prüfen Sie, ob
Ihr eigener Datenschutztext abdeckt, wie lange Seiten angesehen werden. Schalten Sie es allein mit
`init({ engagement: false })` oder `data-engagement="false"` aus; `autoCapture: false` schaltet es
mit dem Rest aus. Der Name `page_engagement` ist reserviert: Ein eigenes Ereignis mit diesem Namen
wird als eines davon gelesen.

## Link-Ereignisse {#link-events}

Ab 0.5.0 erfassen drei Optionen, welchen Links Besucher auf Ihren Seiten folgen. Jede ist aus, bis
Sie sie einschalten, denn jede ist eine Art der Erfassung, die Ihr eigener Datenschutztext zuerst
erwähnen sollte.

| Option | Ereignis | Eigenschaften |
| --- | --- | --- |
| `outboundLinks` | `outbound_click` | `$host`: der Hostname der anderen Website, nie ihr Pfad oder ihre Query |
| `fileDownloads` | `file_download` | `$file`: der Name der Datei, etwa `guide.pdf`, und `$host`, wenn die Datei auf einer anderen Website liegt |
| `contactLinks` | `email_click`, `phone_click` | keine: Die E-Mail-Adresse oder Telefonnummer wird nie gelesen |

Ein Download ist ein Link mit einem Attribut `download` oder einer, dessen Name auf eine gängige
Dateiendung endet: pdf, zip, rar, 7z, gz, dmg, exe, msi, pkg, apk, doc, docx, xls, xlsx, ppt, pptx,
csv, txt, epub, mp3, wav, mp4, mov oder webm. Ein Link zur selben Website, mit oder ohne `www.`, ist
nicht ausgehend. Mittelklicks zählen; der Klick selbst wird nie verzögert oder verhindert, und ein
Klick, der die Seite verlässt, wird beim Entladen der Seite gesendet.

Jedes Ereignis trägt außerdem die Seite, auf der es passiert ist, `$path`, wie jedes Ereignis.

Schalten Sie eine ein, sagen Sie es dort, wo Sie beschreiben, was Ihre Website misst. Zum Beispiel:

- *Ausgehende Links:* „Wenn Sie einem Link zu einer anderen Website folgen, erfassen wir den Namen
  dieser Website, nicht die Adresse der Seite.“
- *Downloads:* „Wenn Sie eine Datei herunterladen, erfassen wir den Namen der Datei.“
- *E-Mail- und Telefonlinks:* „Wenn Sie auf einen E-Mail- oder Telefonlink tippen, erfassen wir,
  dass Sie das getan haben, nie die Adresse oder Nummer.“

## Formularübermittlungen {#form-submissions}

Ab 0.7.0 sendet `formSubmissions: true` jedes Mal `form_submit`, wenn ein Formular auf der Seite
abgeschickt wird. Es ist aus, bis Sie es einschalten, denn es ist eine Art der Erfassung, die Ihr
eigener Datenschutztext zuerst erwähnen sollte.

| Option | Ereignis | Eigenschaften |
| --- | --- | --- |
| `formSubmissions` | `form_submit` | `$form`: die `id` des Formulars oder sein `name`, wenn es keine ID hat, bis zu 64 Zeichen; keine, wenn es keins von beiden hat |

Es liest nie ein Feld, einen Wert oder die Adresse, an die das Formular gesendet wird. Ein
Formular, das der Browser als ungültig ablehnt, löst kein Absenden aus und wird deshalb nicht
gezählt, und das Absenden wird nie verhindert oder verzögert: Eines, das die Seite verlässt, wird
beim Entladen der Seite gesendet. Geben Sie jedem Formular, das Sie unterscheiden wollen, eine
`id`, etwa `<form id="newsletter">`, und legen Sie ein [Ziel](/de/guide/goals) für `form_submit` an,
bei dem `$form` gleich `newsletter` ist.

Schalten Sie es ein, sagen Sie es dort, wo Sie beschreiben, was Ihre Website misst. Zum Beispiel:
„Wenn Sie ein Formular absenden, erfassen wir, welches Formular es war, nie, was Sie eingegeben
haben.“

## `client.track(name, props?)` {#client-track-name-props}

Reiht ein Ereignis ein.

```js
analytics.track("page_view", { path: location.pathname });
```

Der Name muss auf `^[a-z0-9_]{1,64}$` passen. Ein ungültiger Name wird über `onError` gemeldet und
gelangt nie in die Warteschlange.

## `client.flush()` {#client-flush}

Sendet alles Eingereihte. Erfüllt sich immer, wird nie abgelehnt.

Sie brauchen es selten: Die Handler fürs Entladen decken das Verlassen der Seite ab, und die
Warteschlange sendet sich bei 50 Ereignissen selbst.

## Single-Page-Apps {#single-page-applications}

Eine Single-Page-App ändert die Adresse, ohne ein neues Dokument zu laden. Ab 0.5.0 sendet
`init({ pageViews: "history" })` beim Start ein `page_view` und jedes Mal, wenn sich der Pfad
ändert, über `history.pushState`, `history.replaceState` oder die Zurück- und Vorwärts-Schaltflächen.
Nur ein neuer Pfad zählt: Eine Änderung nur an der Query-String oder nur am Hash ist dieselbe
Seite, und ein Router, der die Startadresse durch sich selbst ersetzt, wie es die meisten beim
Laden tun, ist kein zweiter Aufruf. Das Script-Tag tut das standardmäßig.

Ohne die Option erfassen Sie Routenwechsel selbst, sonst zählen Ihre Seitenaufrufe nur das erste
Laden. Siehe [die Installationsanleitung](/de/guide/install-web#single-page-applications). Mit
eingeschalteter Option wird ein `page_view`, das Sie selbst für die gerade gezählte Seite senden,
nicht noch einmal gesendet, sodass eine Website, die ihre Routen schon erfasst, nicht jede Seite
doppelt zählt.

## Mehr als eine Instanz auf einer Seite {#running-more-than-one-instance-on-a-page}

Unterstützt. Ein Tag-Manager und ein fest eingebautes Snippet können nebeneinander bestehen, und
jeder Schreibschlüssel bekommt seine eigene Warteschlange, sodass die Ereignisse eines Produkts nie
einem anderen berechnet werden. Ab 0.8.0 startet eine zweite Kopie des Skript-Tags mit demselben
Schreibschlüssel nichts und lässt den ersten Client bestehen, sodass eine Website mit dem Tag von
Hand, die zusätzlich ein Plugin installiert, nicht doppelt gezählt wird.

## Speicher, der den Dienst verweigert {#storage-that-refuses-to-work}

Das private Surfen in Safari, ein blockierter Frame eines Drittanbieters und eine Website über
ihrem Kontingent lassen den Browserspeicher Fehler werfen, in manchen Fällen schon beim Zugriff auf
die Eigenschaft selbst, vor jedem Lesen. Das SDK weicht auf eine Warteschlange im Arbeitsspeicher
aus. Ereignisse werden während dieses Besuchs weiter gesendet; sie überstehen kein Neuladen. Dieses
Skript legt Ihre Seite nie lahm.

## Senden beim Entladen der Seite {#sending-as-the-page-unloads}

Das letzte Senden nutzt den Keep-alive-Mechanismus des Browsers, damit es das Verlassen der Seite
übersteht. Browser begrenzen diese Anfragen auf 64 KB, sodass eine ungewöhnlich große
Warteschlange für dieses eine Senden auf die Garantie verzichtet, statt zu scheitern: Die
Ereignisse bleiben eingereiht und gehen beim nächsten Seitenladen hinaus.

## Was das SDK garantiert {#what-the-sdk-guarantees}

- **Ein Neuladen kostet nichts.** Ereignisse werden vor jedem Senden gespeichert.
- **Nichts wird zweimal gesendet.** Der Fortschritt wird nach jedem Stapel festgehalten.
- **Die Warteschlange ist begrenzt** auf 500 Ereignisse, die ältesten werden zuerst verworfen.
- **Wiederholungen werden seltener**, 30 Sekunden nach einem Fehler, sodass ein Besucher ohne
  Verbindung nicht eine Anfrage pro Ereignis stellt.
