---
description: "Ajouter AnalyticsTrend à une extension WXT, par le module d’analyse de WXT ou directement par le SDK d’extension, pour Chrome et Firefox depuis un seul projet."
source: e7ea2598cb041a81
---

# Installer avec WXT

[WXT](https://wxt.dev) construit pour vous le manifeste, l’arrière-plan et chaque page de
l’extension, pour Chrome et Firefox à partir d’un seul projet. AnalyticsTrend s’y intègre de deux
façons :

- **Avec le module d’analytique de WXT.** `@analyticstrend/wxt-analytics` en est un fournisseur.
  Appelez `analytics.track` depuis n’importe quelle page, popup ou content script, et activez ou
  désactivez l’analytique avec l’interrupteur de WXT lui-même.
- **Directement.** Appelez vous-même le SDK d’extension, dans `defineBackground`.

Les deux gardent ce que le SDK garantit : les événements survivent à un arrière-plan suspendu, le
choix de collecte de données de Firefox est respecté, et les désinstallations peuvent être
enregistrées.

## Partir du modèle {#start-from-the-template}

```bash
npx giget@latest gh:deasil-org/analytics-trend-integrations/templates/wxt my-extension
cd my-extension
cp .env.example .env
npm install
```

Mettez votre clé d’écriture dans `.env`, puis lancez `npm run dev`. Le
[modèle](https://github.com/deasil-org/analytics-trend-integrations/tree/main/templates/wxt)
utilise le module d’analytique, et sa popup a un interrupteur « Share anonymous usage ».

## Avec le module d’analytique de WXT {#with-wxt-s-analytics-module}

```bash
npm install @analyticstrend/wxt-analytics @analyticstrend/extension @wxt-dev/analytics@0.5.4
```

::: warning Utilisez @wxt-dev/analytics 0.5.4 avec npm
Les versions 0.5.5 et 0.5.6 publient un script `postinstall` de développement qui échoue sous npm,
si bien que l’installation s’arrête. pnpm ignore les scripts d’installation des dépendances et
fonctionne avec chacune d’elles.
:::

Ajoutez le module, et le bloc Firefox, dans `wxt.config.ts` :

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

Puis le fournisseur, dans `app.config.ts` :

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

L’interrupteur de WXT est désactivé par défaut : nommez donc un élément `enabled` comme ci-dessus,
ou appelez `analytics.setEnabled(true)` une fois que la personne a accepté. Dans les deux cas, le
fournisseur le suit : tant qu’il est désactivé, rien n’est envoyé ni stocké, et le lien de
désinstallation est effacé.

Envoyez des événements de n’importe où :

```ts
import { analytics } from "#analytics";

analytics.track("popup_opened");
```

### Ce qui parvient à AnalyticsTrend {#what-reaches-analyticstrend}

Le module de WXT joint à chaque événement plus que ce qu’AnalyticsTrend collecte. Le fournisseur
l’écarte.

| WXT transmet au fournisseur | Ce qui se passe |
| --- | --- |
| `track` : le nom de l’événement et ses propriétés | Envoyés comme l’événement et ses propriétés |
| Un clic suivi automatiquement : balise, id, classe | Envoyés |
| Un clic suivi automatiquement : texte et lien | Écartés. Sur un site web, ce sont le contenu de ce site et une adresse complète |
| `page(url)` | `page_viewed`, avec `path` uniquement pour les pages propres à l’extension ; une page de site web n’a pas de chemin |
| `identify` : un identifiant utilisateur et des propriétés | Ignorés. Le SDK garde son propre identifiant aléatoire |
| Langue, écran, référent, adresse, titre, session, version du navigateur | Jamais envoyés |

Les noms d’événements suivent les [règles de nommage](/fr/guide/naming) : lettres minuscules,
chiffres et tirets bas. Un nom qui les enfreint est écarté.

La `version` du manifeste accompagne chaque lot, pour [Versions](/fr/guide/versions).

## Directement, sans le module {#directly-without-the-module}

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

::: danger Dans main(), jamais au niveau supérieur
WXT importe le fichier d’arrière-plan dans Node pendant le build, pour lire ses options. Le code de
son niveau supérieur s’exécute alors, dans Node, pas dans le navigateur. `main()` s’exécute à chaque
démarrage de l’arrière-plan, et ne peut pas être `async`, ce qui convient à `initBackground` : il
ne doit de toute façon pas être attendu.
:::

Depuis une popup ou un content script, utilisez `trackFromContentScript`, comme dans le
[guide Chrome](/fr/guide/install-chrome#_4-track-from-a-popup-or-content-script).
L’[exemple direct](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/wxt-direct)
fait les deux.

## Construire pour chaque store {#build-for-each-store}

```bash
wxt build                  # Chrome, in .output/chrome-mv3
wxt build -b firefox --mv3 # Firefox, in .output/firefox-mv3
```

WXT construit Firefox en Manifest V2 sauf indication contraire. `--mv3` correspond au reste de ces
guides. L’[assistant de déclaration pour les stores](https://analyticstrend.com/tools/store-disclosure)
donne les réponses pour le Chrome Web Store et le bloc Firefox, et la
[page sur la politique des stores](/fr/guide/store-policy) les explique.
