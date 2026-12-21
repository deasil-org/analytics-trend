---
description: "Ajouter AnalyticsTrend à une extension CRXJS : installer le SDK d’extension et déclarer l’arrière-plan des versions Chrome et Firefox dans le manifeste."
source: 6e840c2e16a50870
---

# Installer avec CRXJS

[CRXJS](https://crxjs.dev) transforme un projet Vite en extension, avec le manifeste écrit dans
`manifest.config.ts`. Le SDK d’extension d’AnalyticsTrend n’a besoin de rien de propre à CRXJS.

```bash
npm install @analyticstrend/extension
```

## Le manifeste {#the-manifest}

CRXJS construit un navigateur à la fois, et prend l’arrière-plan tel que ce navigateur le déclare :
un service worker pour Chrome, des scripts d’arrière-plan pour Firefox. Il ne convertit pas l’un en
l’autre, alors déclarez les deux, selon le build :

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

Un build Firefox à partir d’un manifeste qui n’a que `service_worker` échoue dans le chargeur
d’arrière-plan de CRXJS, avec « Cannot read properties of undefined (reading '0') ».

## L’arrière-plan {#the-background}

```ts
// src/background.ts
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY,
  uninstallTracking: true,
});

analytics.track("background_started");
```

Au niveau supérieur, et sans `await`. Depuis une popup ou un content script, utilisez
`trackFromContentScript`.

La `version` du manifeste accompagne chaque lot, pour [Versions](/fr/guide/versions).

## Construire pour chaque navigateur {#build-for-each-browser}

Passez le navigateur au plugin, et construisez deux fois :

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

L’[exemple CRXJS](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/crxjs)
se construit pour les deux navigateurs en CI.
