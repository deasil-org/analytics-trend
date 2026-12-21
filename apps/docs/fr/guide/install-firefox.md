---
description: "Ajouter AnalyticsTrend à une extension Firefox : le manifeste, le cycle de vie de l’arrière-plan et le suivi des désinstallations qui diffèrent de Chrome, étape par étape."
source: 429c9b2732388813
---

# Installer dans une extension Firefox

::: tip Vous utilisez un framework ?
Il existe des guides pour [WXT](/fr/guide/install-wxt), [Plasmo](/fr/guide/install-plasmo) et
[CRXJS](/fr/guide/install-crxjs), ainsi qu’un modèle de démarrage WXT déjà mesuré.
:::

Le SDK est le même que celui de Chrome. Ce qui diffère, c’est le manifeste, le cycle de vie de
l’arrière-plan, et un comportement du suivi des désinstallations qui casse sans bruit si vous suivez
ici le guide Chrome. C’est pour cela que cette page est à part.

## 1. Installer le paquet {#_1-install-the-package}

```bash
npm install @analyticstrend/extension
```

::: info Versions
Le SDK est encore en dessous de `1.0.0` : un changement incompatible peut donc arriver dans une
version mineure. Fixez une version exacte si cela compte pour vous.
:::

## 2. Initialiser dans le script d’arrière-plan {#_2-initialise-in-the-background-script}

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
});

analytics.track("extension_started");
```

Identique à Chrome, et c’est voulu. Le SDK résout lui-même l’espace de noms `browser` de Firefox
ou l’espace de noms `chrome` de Chromium, si bien que vous n’avez besoin d’aucun polyfill et
n’écrivez pas deux chemins de code. Firefox tolérerait ici un `await` de niveau supérieur, mais
Chrome n’exécute pas un service worker qui en utilise un, donc du code partagé entre les deux ne
doit pas en avoir.

Depuis `@analyticstrend/extension` 0.6.0, chaque lot porte la `version` de votre manifeste, si bien
que [Versions](/fr/guide/versions) fonctionne sans code supplémentaire.

## 3. Déclarer le manifeste {#_3-declare-the-manifest}

Firefox prend en charge Manifest V3, mais les pages d’arrière-plan y sont des pages d’événements
plutôt que des service workers, et Firefox exige un identifiant d’extension explicite pour
plusieurs API :

```json
{
  "manifest_version": 3,
  "background": { "scripts": ["background.js"], "type": "module" },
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
```

Notez `background.scripts`, et non `background.service_worker`. Un manifeste qui ne porte que la
forme Chrome se charge dans Firefox et n’exécute jamais votre code d’arrière-plan, ce qui se
présente comme « aucun événement du tout » sans rien dans la console pour l’expliquer.

## 4. Déclarer ce que vous collectez, et respecter la réponse {#_4-declare-what-you-collect-and-respect-the-answer}

Depuis novembre 2025, les nouvelles extensions Firefox doivent déclarer leur collecte de données
dans le manifeste, et à partir de 2026 Mozilla l’exige de toutes les extensions. L’analytique
relève de `technicalAndInteraction`, que le schéma de Mozilla accepte **uniquement comme
facultatif** : Firefox l’affiche comme un interrupteur pendant l’installation, et la personne peut
le changer ensuite dans les paramètres de l’extension.

Firefox n’impose pas la réponse techniquement. Il enregistre le choix et laisse à l’extension le
soin de le respecter, si bien qu’un SDK qui l’ignorerait mettrait discrètement chaque extension qui
l’utilise en infraction avec la politique. Celui-ci ne l’ignore pas : quand l’autorisation est
déclarée et non accordée, `track` abandonne l’événement plutôt que de le mettre en file, et rien
n’est stocké ni envoyé. Si la personne l’active plus tard, l’envoi reprend sans redémarrage.

Rien de tout cela ne concerne Chrome, qui n’a pas une telle autorisation. Et cela ne s’applique que
si vous déclarez l’autorisation : une extension qui ne déclare rien n’a proposé aucun interrupteur,
il n’y a donc rien à respecter et le SDK envoie normalement.

Le collecteur déduit aussi un pays, et dans certains pays un État ou une province, de l’adresse de
chaque requête. Mozilla compte cela comme `locationInfo`, donc le manifeste ci-dessus le déclare
aussi, comme second interrupteur facultatif. Depuis 0.4.0, le SDK le respecte de lui-même : avec la
localisation désactivée et l’analytique activée, les événements sont toujours envoyés, marqués pour
que le collecteur n’en déduise ni pays ni région, et le lien de désinstallation porte le même
choix. Désactiver l’analytique arrête toujours tout.

Pour offrir un retour en arrière après un refus, demandez l’autorisation depuis un clic :

```js
import { getBrowserApi, hasDataConsent, ANALYTICS_DATA_PERMISSION } from "@analyticstrend/extension";

button.addEventListener("click", async () => {
  // Firefox refuses a permission request that did not come from a user action.
  await getBrowserApi().permissions.request({ data_collection: [ANALYTICS_DATA_PERMISSION] });
});

// Anywhere you want to show whether analytics are on:
const on = await hasDataConsent(getBrowserApi());
```

L’[exemple simple](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/plain)
fait exactement cela, dans sa popup.

## La différence du suivi des désinstallations {#the-uninstall-tracking-difference}

C’est celle qui fait mal.

Chrome se souvient d’une URL de désinstallation d’un redémarrage du service worker à l’autre.
**Firefox, non.** Sa page d’événements doit rappeler `setUninstallURL` à chaque exécution du script
d’arrière-plan, sinon le suivi des désinstallations cesse de fonctionner la première fois que la
page se décharge, soit dans la minute environ qui suit l’installation.

Passer `uninstallTracking: true` à `initBackground` s’en charge, car `initBackground` s’exécute à
chaque démarrage de l’arrière-plan dans les deux navigateurs. Si vous appelez plutôt
`enableUninstallTracking` vous-même, appelez-le sans condition au niveau supérieur :

```js
// Correct on both browsers.
enableUninstallTracking({ writeKey, anonymousId, endpoint });
```

```js
// Works on Chrome forever. Stops working on Firefox within the minute.
browser.runtime.onInstalled.addListener(() => {
  enableUninstallTracking({ writeKey, anonymousId, endpoint });
});
```

`onInstalled` ne se déclenche qu’une fois. Dans Chrome, l’URL qu’il a définie persiste, si bien que
le bug ne se montre jamais. Dans Firefox, la page d’événements se décharge, l’URL est oubliée et les
désinstallations cessent discrètement d’être enregistrées, avec un tableau de bord qui a l’air
normal, simplement faux.

## Avant de soumettre à AMO {#before-you-submit-to-amo}

Mozilla examine les extensions à la main, et l’examinateur lit votre code source. La
[page sur la politique des stores](/fr/guide/store-policy) explique ce qu’ils cherchent et quoi
écrire dans votre déclaration de collecte de données.

## Vérifier {#verify-it}

Chargez l’extension temporairement depuis `about:debugging`, utilisez-la, puis regardez l’écran
Événements de votre tableau de bord. Supprimez-la ensuite et vérifiez qu’un événement `uninstall`
arrive, puisque c’est le chemin que cette page existe pour protéger.

Un piège si vous déclarez `technicalAndInteraction` : une extension temporaire ne passe jamais par
le parcours d’installation, elle démarre donc avec cette autorisation **non** accordée, et le SDK
n’envoie à juste titre rien. Demandez-la d’abord depuis un clic, comme le fait la popup de
l’extension d’exemple, sinon vous déboguerez un silence qui fonctionne comme prévu.
