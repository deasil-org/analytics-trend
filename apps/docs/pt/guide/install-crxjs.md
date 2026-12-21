---
description: "Adicione o AnalyticsTrend a uma extensão CRXJS: instale o SDK de extensão e declare o segundo plano das versões para Chrome e Firefox no manifesto."
source: 6e840c2e16a50870
---

# Instalar com CRXJS

O [CRXJS](https://crxjs.dev) transforma um projeto Vite em uma extensão, com o manifesto escrito em
`manifest.config.ts`. O SDK de extensões do AnalyticsTrend não precisa de nada específico do CRXJS.

```bash
npm install @analyticstrend/extension
```

## O manifesto {#the-manifest}

O CRXJS gera um navegador de cada vez, e usa o segundo plano como esse navegador o declara: um
service worker para o Chrome, scripts de segundo plano para o Firefox. Ele não converte um no
outro, então declare os dois, de acordo com o build:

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

Um build para o Firefox a partir de um manifesto só com `service_worker` falha dentro do carregador
de segundo plano do CRXJS, com "Cannot read properties of undefined (reading '0')".

## O segundo plano {#the-background}

```ts
// src/background.ts
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY,
  uninstallTracking: true,
});

analytics.track("background_started");
```

No nível superior, e sem `await`. De um popup ou content script, use `trackFromContentScript`.

A `version` do manifesto vai com todo lote, para [Versões](/pt/guide/versions).

## Build para cada navegador {#build-for-each-browser}

Passe o navegador para o plugin e gere o build duas vezes:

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

O [exemplo do CRXJS](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/crxjs)
gera o build para os dois navegadores na CI.
