---
description: "AnalyticsTrend in eine Erweiterung für Chrome, Edge, Brave, Opera oder Arc einbauen: SDK installieren, im Service Worker starten, Berechtigungen angeben und prüfen."
source: 7e3249c3e6ec28a6
---

# In einer Chrome-Erweiterung installieren

::: tip Sie nutzen ein Framework?
Es gibt Anleitungen für [WXT](/de/guide/install-wxt), [Plasmo](/de/guide/install-plasmo) und
[CRXJS](/de/guide/install-crxjs) sowie eine WXT-Startvorlage, die bereits misst.
:::

Für Chromium-Browser: Chrome, Edge, Brave, Opera, Arc. Firefox hat
[eine eigene Anleitung](/de/guide/install-firefox): Das SDK ist dasselbe, aber das Manifest und der
Lebenszyklus des Hintergrunds unterscheiden sich so weit, dass die falsche Seite zu einem Fehler
führt, der sich nicht von selbst erklärt.

## 1. Das Paket installieren {#_1-install-the-package}

```bash
npm install @analyticstrend/extension
```

::: info Versionierung
Das SDK liegt noch unter `1.0.0`, daher kann eine inkompatible Änderung in einer Minor-Version
kommen. Legen Sie eine exakte Version fest, wenn Ihnen das wichtig ist.
:::

## 2. Im Hintergrund-Service-Worker initialisieren {#_2-initialise-in-the-background-service-worker}

Manifest V3 führt Ihren Hintergrundcode als Service Worker aus, den der Browser nach etwa dreißig
Sekunden Inaktivität anhält und bei Bedarf neu startet. Rufen Sie `initBackground` auf der obersten
Ebene dieser Datei auf, damit es bei jedem Start läuft.

::: danger Kein `await`
Chrome führt keinen Service Worker aus, der `await` auf oberster Ebene verwendet. Die Erweiterung
wird installiert, der Hintergrund läuft nie, und nichts wird gesendet, ohne einen Fehler an einer
Stelle, an der Sie nachsehen würden. Genau deshalb gibt `initBackground` seinen Client sofort
zurück.
:::

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
});

analytics.track("extension_started");
```

Ab `@analyticstrend/extension` 0.6.0 trägt jeder Stapel die `version` Ihres Manifests, sodass
[Versionen](/de/guide/versions) ohne weiteren Code funktioniert.

Ihr Schreibschlüssel steht im Bereich Einstellungen Ihres Dashboards. Er ist absichtlich öffentlich
und kann gefahrlos in Ihrer Erweiterung ausgeliefert werden: Er erlaubt das Schreiben von
Ereignissen und sonst nichts. Ihre Daten kann er nicht lesen.

## 3. Die Berechtigungen deklarieren {#_3-declare-the-permissions}

```json
{
  "manifest_version": 3,
  "background": { "service_worker": "background.js", "type": "module" },
  "permissions": ["storage"]
}
```

`storage` ist die einzige Berechtigung, die das SDK braucht: Dort liegen die Warteschlange und die
anonyme ID. Ein Eintrag `host_permissions` ist nicht nötig, um den Collector zu erreichen, weil der
Collector selbst auf Cross-Origin-Anfragen antwortet. Ohne ihn bleibt die Installationsabfrage frei
von einer Warnung „Ihre Daten lesen und ändern“, die Prüfer wie Nutzer bemerken.

## 4. Aus einem Popup oder Content Script erfassen {#_4-track-from-a-popup-or-content-script}

Nur der Hintergrundkontext besitzt die dauerhafte Warteschlange. Ein Popup oder Content Script
schickt sein Ereignis stattdessen dorthin:

```js
import { trackFromContentScript } from "@analyticstrend/extension";

trackFromContentScript("popup_opened", { source: "toolbar" });
```

Läuft der Hintergrund in diesem Moment nicht, wird das Ereignis verworfen statt eingereiht, weil
ein Content Script keinen dauerhaften Ort hat, um es aufzubewahren. Für eine Seite, die Sie nicht
kontrollieren, ist das der richtige Kompromiss, aber es bedeutet, dass Ereignisse aus Content
Scripts nach bestem Bemühen gesendet werden, die aus dem Hintergrund nicht.

## Ihr eigener Einwilligungsschalter {#your-own-opt-in-switch}

Chrome hat keine eingebaute Auswahl für Analytics, also bewahrt eine Erweiterung, die zuerst fragt,
die Antwort selbst auf. Übergeben Sie sie als `consent`, und rufen Sie `consentChanged()` auf, wenn
die Person sie ändert:

```js
const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
  consent: async () => (await chrome.storage.local.get("shareUsage")).shareUsage === true,
});

chrome.storage.onChanged.addListener((changes) => {
  if ("shareUsage" in changes) analytics.consentChanged();
});
```

Solange sie Nein sagt, wird nichts gesendet oder gespeichert, und der Deinstallationslink wird
geleert. Die [Referenz](/de/reference/extension-sdk#your-own-consent-switch) hat die Einzelheiten.

## Was passiert, wenn der Service Worker angehalten wird {#what-happens-when-the-service-worker-is-suspended}

Nichts geht verloren. Ereignisse werden in `chrome.storage.local` geschrieben, bevor ein Senden
versucht wird, sodass ein Abbruch mitten im Senden die Warteschlange unversehrt lässt und der
nächste Start sie leert. Stapel, die der Server schon angenommen hat, werden nie zweimal gesendet.

## Einschränken, welche Erweiterungen Ereignisse senden dürfen {#limit-which-extensions-can-send-events}

Sobald es funktioniert, können Sie die IDs Ihrer Erweiterung eintragen, damit Kopien davon oder
jemand, der Ihren Schreibschlüssel wiederverwendet, nicht mitzählen. Ereignisse aus Content Scripts
laufen über den Hintergrund, sie tragen also ebenfalls die ID Ihrer Erweiterung. Siehe
[Einschränken, welche Websites Ereignisse senden dürfen](/de/guide/projects#limit-which-sites-can-send-events).

## Prüfen {#verify-it}

Laden Sie die Erweiterung entpackt, öffnen Sie sie, und sehen Sie sich dann den Bereich Ereignisse
in Ihrem Dashboard an. Ereignisse erscheinen sofort in der Rohtabelle; die Summen der Übersicht
werden mit der stündlichen Zusammenfassung aktualisiert, sodass die täglich aktiven Nutzer bei
einem ganz neuen Projekt bis zu einer Stunde hinterherhinken können.
