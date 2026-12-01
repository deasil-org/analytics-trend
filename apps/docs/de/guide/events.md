---
description: Wie Sie Ihre eigenen Ereignisse von einer Website oder einer Browsererweiterung aus erfassen, mit Eigenschaften, und wie Sie prüfen, ob sie angekommen sind.
source: d7b04994bdb792a1
---

# Ereignisse erfassen

Ein Ereignis ist eine Sache, die passiert ist, mit einem Namen und, wenn Sie möchten, ein paar
Eigenschaften: eine Newsletter-Anmeldung, ein gespeichertes Rezept, ein fehlgeschlagener Export.
Seitenaufrufe und, wenn Sie sie einschalten, Linkklicks werden für Sie gesendet. Alles andere ist
eine Zeile Code.

## Was ohne Code gesendet wird {#what-is-sent-without-code}

- **Seitenaufrufe.** Das Script-Tag sendet ein `page_view`, wenn die Seite lädt, und jedes Mal,
  wenn sich der Pfad ändert. Aus dem Paket macht `init({ pageViews: "history" })` dasselbe; siehe
  [Single-Page-Anwendungen](/de/guide/install-web#single-page-applications).
- **Linkklicks und Downloads**, sobald Sie sie einschalten: `outbound_click`, `file_download`,
  `email_click` und `phone_click`. Siehe [Link-Ereignisse](/de/reference/web-sdk#link-events).
- **Woher ein Besuch kam und auf welcher Seite er ist**, als Eigenschaften jedes Ereignisses. Siehe
  [was automatisch erfasst wird](/de/reference/web-sdk#what-is-captured-automatically).

In einer Erweiterung werden Installationen, aktive Nutzer und, mit `uninstallTracking: true`,
Deinstallationen für Sie gezählt. Alles, was jemand darin tut, benennen Sie selbst.

## Auf einer Website, aus dem Paket {#on-a-website-from-the-package}

`init` gibt den Client zurück. Rufen Sie `track` mit dem Namen des Ereignisses auf und, falls das
Ereignis welche hat, mit einem Objekt von Eigenschaften:

```js
import { init } from "@analyticstrend/web";

const analytics = init({ writeKey: "wk_your_key_here", pageViews: "history" });

document.querySelector("#newsletter").addEventListener("submit", () => {
  analytics.track("newsletter_signup", { placement: "footer" });
});
```

`track` wirft nie, kann also ohne `try` in jedem Handler stehen, und es ist kein `await` nötig: Ein
ungültiger Name wird an `onError` gemeldet und verworfen. Ereignisse werden in eine Warteschlange
gestellt und in Stapeln gesendet, und was übrig ist, wird gesendet, wenn der Besucher die Seite
verlässt.

## Auf einer Website, aus dem Script-Tag {#on-a-website-from-the-script-tag}

Das [Script-Tag](/de/guide/install-web#without-a-build-step) stellt denselben Client auf der Seite
als `window.analyticsTrend` bereit:

```html
<button id="save-recipe">Save this recipe</button>

<script>
  document.getElementById("save-recipe").addEventListener("click", () => {
    window.analyticsTrend?.track("recipe_saved", { category: "dessert" });
  });
</script>
```

Das `?.` hält den Button funktionsfähig, wenn das Tag nicht geladen wurde, etwa unter einem
Inhaltsblocker.

## In einer Browsererweiterung {#in-a-browser-extension}

Der Hintergrund besitzt die Warteschlange, also erfassen Sie dort, mit dem Client, den
`initBackground` zurückgibt:

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({ writeKey: "wk_your_key_here", uninstallTracking: true });

chrome.contextMenus.onClicked.addListener((info) => {
  analytics.track("selection_saved", { menu: info.menuItemId });
});
```

Ein Popup oder ein Content-Script sendet seine Ereignisse mit `trackFromContentScript` an den
Hintergrund:

```js
// popup.js
import { trackFromContentScript } from "@analyticstrend/extension";

document.getElementById("export").addEventListener("click", () => {
  trackFromContentScript("export_started", { format: "csv" });
});
```

Läuft der Hintergrund in diesem Moment nicht, wird das Ereignis eines Content-Scripts verworfen
statt in die Warteschlange gestellt; siehe die [Chrome-Anleitung](/de/guide/install-chrome#_4-track-from-a-popup-or-content-script).

## Namen und Eigenschaften {#names-and-properties}

- **Namen** bestehen aus Kleinbuchstaben, Ziffern und Unterstrichen, bis zu 64 Zeichen, etwa
  `newsletter_signup`. Benennen Sie, was passiert ist, in der Vergangenheit, wo es natürlich klingt.
- **Eigenschaften** sind bis zu 2048 Byte JSON pro Ereignis. Beschränken Sie sie auf ein paar Werte,
  nach denen Sie gruppieren werden, etwa einen Tarif oder ein Format, statt Freitext.
- **Nie personenbezogene Daten**: keine E-Mail-Adressen, keine Namen und keine IDs aus Ihrem eigenen
  System.
- **Ein Name pro Aktion**, mit dem veränderlichen Teil als Eigenschaft. Ein Projekt kann 200
  verschiedene Ereignisnamen haben, und ein aus einer ID gebauter Name verbraucht sie in einer
  Stunde.

Der [Leitfaden zur Benennung](/de/guide/naming) enthält die Regeln vollständig, mit Beispielen zu
jeder.

## Prüfen, ob es angekommen ist {#check-that-it-arrived}

Öffnen Sie den Bericht **Ereignisse** des Projekts. Jeder Ereignisname, den das Projekt empfangen
hat, ist mit seiner Anzahl aufgeführt, und die neuesten Ereignisse erscheinen darunter, sobald sie
ankommen. Steht ein Ereignis nicht dort, ist es nicht angekommen: Suchen Sie im Netzwerk-Panel des
Browsers die Anfrage an `analyticstrend.com` und prüfen Sie die Option `onError` auf einen
abgelehnten Namen.

## Dann machen Sie ein Ziel daraus {#then-make-it-a-goal}

Ein Ereignis, auf das es ankommt, etwa `newsletter_signup`, kann zu einem [Ziel](/de/guide/goals)
werden, mit seiner Conversion-Rate nach Quelle, Seite, Land und Gerät, und Ziele der Reihe nach
ergeben einen [Funnel](/de/guide/funnels).
