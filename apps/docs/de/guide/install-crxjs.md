---
description: "AnalyticsTrend in eine CRXJS-Erweiterung einbauen: das Erweiterungs-SDK installieren und den Hintergrund für Chrome- und Firefox-Builds im Manifest angeben."
source: 6e840c2e16a50870
---

# Mit CRXJS installieren

[CRXJS](https://crxjs.dev) macht aus einem Vite-Projekt eine Erweiterung, mit dem Manifest in
`manifest.config.ts`. Das Erweiterungs-SDK von AnalyticsTrend braucht nichts CRXJS-Spezifisches.

```bash
npm install @analyticstrend/extension
```

## Das Manifest {#the-manifest}

CRXJS baut jeweils einen Browser und übernimmt den Hintergrund so, wie dieser Browser ihn
deklariert: einen Service Worker für Chrome, Hintergrundskripte für Firefox. Es wandelt das eine
nicht ins andere um, also deklarieren Sie beides, abhängig vom Build:

```ts
// manifest.config.ts
import { defineManifest } from "@crxjs/vite-plugin";

export default defineManifest(({ mode }) => {
  const firefox = mode === "firefox";
  return {
    manifest_version: 3,
    name: "Your extension",
    version: "0.1.0",
    permissions: ["storage"],
    background: firefox
      ? { scripts: ["src/background.ts"], type: "module" }
      : { service_worker: "src/background.ts", type: "module" },
    ...(firefox && {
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
  };
});
```

Ein Firefox-Build aus einem Manifest, das nur `service_worker` enthält, schlägt im
Hintergrund-Loader von CRXJS fehl, mit „Cannot read properties of undefined (reading '0')“.

## Der Hintergrund {#the-background}

```ts
// src/background.ts
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY,
  uninstallTracking: true,
});

analytics.track("background_started");
```

Auf oberster Ebene, und ohne `await`. Aus einem Popup oder Content Script verwenden Sie
`trackFromContentScript`.

Die `version` des Manifests geht mit jedem Stapel mit, für [Versionen](/de/guide/versions).

## Für jeden Browser bauen {#build-for-each-browser}

Übergeben Sie dem Plugin den Browser, und bauen Sie zweimal:

```ts
// vite.config.ts
import { crx } from "@crxjs/vite-plugin";
import { defineConfig } from "vite";
import manifest from "./manifest.config";

export default defineConfig(({ mode }) => ({
  plugins: [crx({ manifest, browser: mode === "firefox" ? "firefox" : "chrome" })],
  build: { outDir: mode === "firefox" ? "dist/firefox" : "dist/chrome" },
}));
```

```bash
vite build && vite build --mode firefox
```

Das [CRXJS-Beispiel](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/crxjs)
wird in der CI für beide Browser gebaut.
