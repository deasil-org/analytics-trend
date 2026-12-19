---
description: "Ajouter AnalyticsTrend à une extension Plasmo : lancer le SDK d’extension en arrière-plan et envoyer par lui les événements des popups et des pages."
source: 7786957ba4eebb9e
---

# Installer avec Plasmo

[Plasmo](https://www.plasmo.com) construit le manifeste à partir de vos fichiers et de
`package.json`. Le SDK d’extension d’AnalyticsTrend n’a besoin de rien de propre à Plasmo :
démarrez-le dans l’arrière-plan, et envoyez depuis les pages en passant par lui.

Testé avec Plasmo 0.90.5 sous Node 24. Les versions de Plasmo se sont raréfiées depuis 2025 ; pour
un nouveau projet, [WXT](/fr/guide/install-wxt) est le framework que ces guides couvrent de plus
près.

```bash
npm install @analyticstrend/extension
```

## L’arrière-plan {#the-background}

```ts
// background.ts
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: process.env.PLASMO_PUBLIC_ANALYTICSTREND_WRITE_KEY,
  uninstallTracking: true,
});

analytics.track("background_started");
```

Au niveau supérieur, pour qu’il s’exécute à chaque démarrage de l’arrière-plan, et sans `await` :
Chrome n’exécute pas un service worker qui utilise un `await` de niveau supérieur. Plasmo intègre
au build les variables qui commencent par `PLASMO_PUBLIC_`, depuis votre fichier `.env` ou
l’environnement.

La `version` du manifeste accompagne chaque lot, pour [Versions](/fr/guide/versions).

## Depuis la popup {#from-the-popup}

```tsx
import { trackFromContentScript } from "@analyticstrend/extension";

trackFromContentScript("popup_opened");
```

## Le manifeste {#the-manifest}

Plasmo lit les réglages du manifeste dans `manifest` de `package.json` :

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

Plasmo omet de lui-même `browser_specific_settings` du build Chrome, si bien qu’un seul
`package.json` sert aux deux navigateurs.

## Construire pour Firefox {#build-for-firefox}

```bash
plasmo build --target=firefox-mv3
```

Le build se trouve dans `build/firefox-mv3-prod`, avec des scripts d’arrière-plan à la place du
service worker de Chrome. Le SDK respecte lui-même le choix de collecte de données de la personne,
comme l’explique le [guide Firefox](/fr/guide/install-firefox).

L’[exemple Plasmo](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/plasmo)
se construit pour les deux navigateurs en CI.
