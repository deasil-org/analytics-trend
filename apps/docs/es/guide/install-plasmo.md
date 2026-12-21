---
description: "Añade AnalyticsTrend a una extensión Plasmo: inicia el SDK de extensiones en segundo plano y envía a través de él los eventos de las ventanas emergentes y las páginas."
source: 7786957ba4eebb9e
---

# Instalar con Plasmo

[Plasmo](https://www.plasmo.com) construye el manifiesto a partir de tus archivos y de
`package.json`. El SDK de extensiones de AnalyticsTrend no necesita nada específico de Plasmo:
inícialo en el segundo plano y envía desde las páginas a través de él.

Probado con Plasmo 0.90.5 en Node 24. Las versiones de Plasmo se han espaciado desde 2025; para un
proyecto nuevo, [WXT](/es/guide/install-wxt) es el framework que estas guías cubren más de cerca.

```bash
npm install @analyticstrend/extension
```

## El segundo plano {#the-background}

```ts
// background.ts
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: process.env.PLASMO_PUBLIC_ANALYTICSTREND_WRITE_KEY,
  uninstallTracking: true,
});

analytics.track("background_started");
```

En el nivel superior, para que se ejecute en cada inicio del segundo plano, y sin `await`: Chrome
no ejecuta un service worker que use `await` de nivel superior. Plasmo incrusta al compilar las
variables que empiezan por `PLASMO_PUBLIC_`, desde tu archivo `.env` o el entorno.

La `version` del manifiesto va con cada lote, para [Versiones](/es/guide/versions).

## Desde el popup {#from-the-popup}

```tsx
import { trackFromContentScript } from "@analyticstrend/extension";

trackFromContentScript("popup_opened");
```

## El manifiesto {#the-manifest}

Plasmo lee los ajustes del manifiesto de `manifest` en `package.json`:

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

Plasmo deja fuera por sí solo `browser_specific_settings` en la compilación de Chrome, así que un
solo `package.json` sirve para ambos navegadores.

## Compilar para Firefox {#build-for-firefox}

```bash
plasmo build --target=firefox-mv3
```

La compilación queda en `build/firefox-mv3-prod`, con scripts de segundo plano en lugar del service
worker de Chrome. El SDK respeta por sí mismo la elección de recopilación de datos de la persona, como
explica la [guía de Firefox](/es/guide/install-firefox).

El [ejemplo de Plasmo](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/plasmo)
se compila para ambos navegadores en CI.
