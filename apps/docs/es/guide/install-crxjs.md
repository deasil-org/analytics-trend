---
description: "Añade AnalyticsTrend a una extensión CRXJS: instala el SDK de extensiones y declara el segundo plano para las versiones de Chrome y de Firefox en el manifiesto."
source: 6e840c2e16a50870
---

# Instalar con CRXJS

[CRXJS](https://crxjs.dev) convierte un proyecto de Vite en una extensión, con el manifiesto escrito
en `manifest.config.ts`. El SDK de extensiones de AnalyticsTrend no necesita nada específico de
CRXJS.

```bash
npm install @analyticstrend/extension
```

## El manifiesto {#the-manifest}

CRXJS compila un navegador cada vez, y toma el segundo plano tal como lo declara ese navegador: un
service worker para Chrome, scripts de segundo plano para Firefox. No convierte uno en el otro, así
que declara ambos, según la compilación:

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

Una compilación para Firefox a partir de un manifiesto que solo tiene `service_worker` falla dentro
del cargador de segundo plano de CRXJS, con «Cannot read properties of undefined (reading '0')».

## El segundo plano {#the-background}

```ts
// src/background.ts
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY,
  uninstallTracking: true,
});

analytics.track("background_started");
```

En el nivel superior, y sin `await`. Desde un popup o un content script, usa
`trackFromContentScript`.

La `version` del manifiesto va con cada lote, para [Versiones](/es/guide/versions).

## Compilar para cada navegador {#build-for-each-browser}

Pasa el navegador al plugin y compila dos veces:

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

El [ejemplo de CRXJS](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/crxjs)
se compila para ambos navegadores en CI.
