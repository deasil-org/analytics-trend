---
description: "Adicione o AnalyticsTrend a uma extensão Plasmo: inicie o SDK de extensão em segundo plano e envie por ele os eventos dos pop-ups e das páginas."
source: 7786957ba4eebb9e
---

# Instalar com Plasmo

O [Plasmo](https://www.plasmo.com) monta o manifesto a partir dos seus arquivos e do
`package.json`. O SDK de extensões do AnalyticsTrend não precisa de nada específico do Plasmo:
inicie-o no segundo plano e envie das páginas por meio dele.

Testado com Plasmo 0.90.5 no Node 24. As versões do Plasmo ficaram mais raras desde 2025; para um
projeto novo, o [WXT](/pt/guide/install-wxt) é o framework que estes guias cobrem mais de perto.

```bash
npm install @analyticstrend/extension
```

## O segundo plano {#the-background}

```ts
// background.ts
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: process.env.PLASMO_PUBLIC_ANALYTICSTREND_WRITE_KEY,
  uninstallTracking: true,
});

analytics.track("background_started");
```

No nível superior, para que rode a cada início do segundo plano, e sem `await`: o Chrome não
executa um service worker que use `await` de nível superior. O Plasmo embute no build as variáveis
que começam com `PLASMO_PUBLIC_`, a partir do seu arquivo `.env` ou do ambiente.

A `version` do manifesto vai com todo lote, para [Versões](/pt/guide/versions).

## A partir do popup {#from-the-popup}

```tsx
import { trackFromContentScript } from "@analyticstrend/extension";

trackFromContentScript("popup_opened");
```

## O manifesto {#the-manifest}

O Plasmo lê as configurações do manifesto em `manifest` no `package.json`:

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

O Plasmo deixa `browser_specific_settings` de fora do build do Chrome sozinho, então um único
`package.json` serve para os dois navegadores.

## Build para o Firefox {#build-for-firefox}

```bash
plasmo build --target=firefox-mv3
```

O build fica em `build/firefox-mv3-prod`, com scripts de segundo plano no lugar do service worker
do Chrome. O SDK respeita sozinho a escolha de coleta de dados da pessoa, como explica o
[guia do Firefox](/pt/guide/install-firefox).

O [exemplo do Plasmo](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/plasmo)
gera o build para os dois navegadores na CI.
