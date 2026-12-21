---
description: "AnalyticsTrend in eine Plasmo-Erweiterung einbauen: das Erweiterungs-SDK im Hintergrund starten und Ereignisse aus Pop-ups und Seiten darüber senden."
source: 7786957ba4eebb9e
---

# Mit Plasmo installieren

[Plasmo](https://www.plasmo.com) baut das Manifest aus Ihren Dateien und `package.json`. Das
Erweiterungs-SDK von AnalyticsTrend braucht nichts Plasmo-Spezifisches: Starten Sie es im
Hintergrund, und senden Sie aus Seiten über ihn.

Getestet mit Plasmo 0.90.5 unter Node 24. Die Releases von Plasmo sind seit 2025 seltener geworden;
für ein neues Projekt ist [WXT](/de/guide/install-wxt) das Framework, das diese Anleitungen am
genauesten abdecken.

```bash
npm install @analyticstrend/extension
```

## Der Hintergrund {#the-background}

```ts
// background.ts
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: process.env.PLASMO_PUBLIC_ANALYTICSTREND_WRITE_KEY,
  uninstallTracking: true,
});

analytics.track("background_started");
```

Auf oberster Ebene, damit es bei jedem Start des Hintergrunds läuft, und ohne `await`: Chrome führt
keinen Service Worker aus, der `await` auf oberster Ebene verwendet. Plasmo setzt Variablen, die mit
`PLASMO_PUBLIC_` beginnen, beim Build ein, aus Ihrer `.env`-Datei oder der Umgebung.

Die `version` des Manifests geht mit jedem Stapel mit, für [Versionen](/de/guide/versions).

## Aus dem Popup {#from-the-popup}

```tsx
import { trackFromContentScript } from "@analyticstrend/extension";

trackFromContentScript("popup_opened");
```

## Das Manifest {#the-manifest}

Plasmo liest Manifest-Einstellungen aus `manifest` in `package.json`:

```json
{
  "manifest": {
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
}
```

Plasmo lässt `browser_specific_settings` im Chrome-Build von selbst weg, sodass eine
`package.json` für beide Browser reicht.

## Für Firefox bauen {#build-for-firefox}

```bash
plasmo build --target=firefox-mv3
```

Der Build liegt in `build/firefox-mv3-prod`, mit Hintergrundskripten anstelle des Service Workers
von Chrome. Das SDK befolgt die Wahl der Person zur Datenerhebung selbst, wie die
[Firefox-Anleitung](/de/guide/install-firefox) erklärt.

Das [Plasmo-Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/plasmo)
wird in der CI für beide Browser gebaut.
