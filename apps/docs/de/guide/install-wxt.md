---
description: "AnalyticsTrend in eine WXT-Erweiterung einbauen, über das Analytics-Modul von WXT oder direkt mit dem Erweiterungs-SDK, für Chrome und Firefox aus einem Projekt."
source: e7ea2598cb041a81
---

# Mit WXT installieren

[WXT](https://wxt.dev) baut für Sie das Manifest, den Hintergrund und jede Seite der Erweiterung,
für Chrome und Firefox aus einem einzigen Projekt. AnalyticsTrend passt auf zwei Arten hinein:

- **Mit dem Analytics-Modul von WXT.** `@analyticstrend/wxt-analytics` ist ein Provider dafür.
  Rufen Sie `analytics.track` aus jeder Seite, jedem Popup oder Content Script auf, und schalten
  Sie Analytics mit dem eigenen Schalter von WXT ein oder aus.
- **Direkt.** Rufen Sie das Erweiterungs-SDK selbst auf, in `defineBackground`.

Beide behalten, was das SDK garantiert: Ereignisse überstehen einen angehaltenen Hintergrund, die
Wahl zur Datenerhebung in Firefox wird befolgt, und Deinstallationen lassen sich erfassen.

## Mit der Vorlage beginnen {#start-from-the-template}

```bash
npx giget@latest gh:deasil-org/analytics-trend-integrations/templates/wxt my-extension
cd my-extension
cp .env.example .env
npm install
```

Tragen Sie Ihren Schreibschlüssel in `.env` ein, dann `npm run dev`. Die
[Vorlage](https://github.com/deasil-org/analytics-trend-integrations/tree/main/templates/wxt)
nutzt das Analytics-Modul, und ihr Popup hat einen Schalter „Share anonymous usage“.

## Mit dem Analytics-Modul von WXT {#with-wxt-s-analytics-module}

```bash
npm install @analyticstrend/wxt-analytics @analyticstrend/extension @wxt-dev/analytics@0.5.4
```

::: warning @wxt-dev/analytics 0.5.4 mit npm verwenden
0.5.5 und 0.5.6 veröffentlichen ein `postinstall`-Skript für die Entwicklung, das unter npm
fehlschlägt, sodass die Installation abbricht. pnpm überspringt die Installationsskripte von
Abhängigkeiten und funktioniert mit jeder davon.
:::

Fügen Sie das Modul und den Firefox-Block in `wxt.config.ts` hinzu:

```ts
import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/analytics/module"],
  manifest: ({ browser }) => ({
    permissions: ["storage"],
    ...(browser === "firefox" && {
      browser_specific_settings: {
        gecko: {
          id: "your-extension@example.com",
          strict_min_version: "140.0",
          data_collection_permissions: {
            required: ["none"],
            optional: ["technicalAndInteraction", "locationInfo"],
          },
        },
      },
    }),
  }),
});
```

Dann den Provider, in `app.config.ts`:

```ts
import { analyticsTrend } from "@analyticstrend/wxt-analytics";

export default defineAppConfig({
  analytics: {
    enabled: storage.defineItem<boolean>("local:analytics-enabled", { fallback: true }),
    providers: [
      analyticsTrend({ writeKey: import.meta.env.WXT_ANALYTICSTREND_WRITE_KEY, uninstallTracking: true }),
    ],
  },
});
```

Der Schalter von WXT ist standardmäßig aus, also benennen Sie ein Element `enabled` wie oben, oder
rufen Sie `analytics.setEnabled(true)` auf, sobald die Person zustimmt. In beiden Fällen folgt der
Provider ihm: Solange er aus ist, wird nichts gesendet oder gespeichert, und der
Deinstallationslink wird geleert.

Senden Sie Ereignisse von überall:

```ts
import { analytics } from "#analytics";

analytics.track("popup_opened");
```

### Was bei AnalyticsTrend ankommt {#what-reaches-analyticstrend}

Das Modul von WXT hängt an jedes Ereignis mehr an, als AnalyticsTrend erhebt. Der Provider
verwirft es.

| WXT übergibt dem Provider | Was passiert |
| --- | --- |
| `track`: Ereignisname und Eigenschaften | Als Ereignis und seine Eigenschaften gesendet |
| Ein automatisch erfasster Klick: Tag, ID, Klasse | Gesendet |
| Ein automatisch erfasster Klick: Text und Link | Verworfen. Auf einer Website sind das deren Inhalte und eine vollständige Adresse |
| `page(url)` | `page_viewed`, mit `path` nur für die eigenen Seiten der Erweiterung; eine Website-Seite bekommt keinen Pfad |
| `identify`: eine Nutzer-ID und Eigenschaften | Ignoriert. Das SDK behält seine eigene zufällige Kennung |
| Sprache, Bildschirm, Referrer, Adresse, Titel, Sitzung, Browserversion | Nie gesendet |

Ereignisnamen folgen den [Benennungsregeln](/de/guide/naming): Kleinbuchstaben, Ziffern und
Unterstriche. Ein Name, der sie verletzt, wird verworfen.

Die `version` des Manifests geht mit jedem Stapel mit, für [Versionen](/de/guide/versions).

## Direkt, ohne das Modul {#directly-without-the-module}

```ts
// entrypoints/background.ts
import { initBackground } from "@analyticstrend/extension";

export default defineBackground(() => {
  const analytics = initBackground({
    writeKey: import.meta.env.WXT_ANALYTICSTREND_WRITE_KEY,
    uninstallTracking: true,
  });
  analytics.track("background_started");
});
```

::: danger In main(), nie auf oberster Ebene
WXT importiert die Hintergrunddatei beim Build in Node, um ihre Optionen zu lesen. Code auf ihrer
obersten Ebene läuft dann, in Node, nicht im Browser. `main()` läuft bei jedem Start des
Hintergrunds und kann nicht `async` sein, was zu `initBackground` passt: Es darf ohnehin nicht
abgewartet werden.
:::

Aus einem Popup oder Content Script verwenden Sie `trackFromContentScript`, wie in der
[Chrome-Anleitung](/de/guide/install-chrome#_4-track-from-a-popup-or-content-script). Das
[direkte Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/wxt-direct)
macht beides.

## Für jeden Store bauen {#build-for-each-store}

```bash
wxt build                  # Chrome, in .output/chrome-mv3
wxt build -b firefox --mv3 # Firefox, in .output/firefox-mv3
```

WXT baut Firefox als Manifest V2, sofern nicht anders angegeben. `--mv3` passt zum Rest dieser
Anleitungen. Die [Hilfe für die Store-Angaben](https://analyticstrend.com/tools/store-disclosure)
liefert die Antworten für den Chrome Web Store und den Firefox-Block, und die
[Seite zu den Store-Richtlinien](/de/guide/store-policy) erklärt sie.
