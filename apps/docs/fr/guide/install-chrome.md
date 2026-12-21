---
description: "Ajouter AnalyticsTrend à une extension Chrome, Edge, Brave, Opera ou Arc : installer le SDK, le lancer dans le service worker, déclarer les permissions et vérifier."
source: 7e3249c3e6ec28a6
---

# Installer dans une extension Chrome

::: tip Vous utilisez un framework ?
Il existe des guides pour [WXT](/fr/guide/install-wxt), [Plasmo](/fr/guide/install-plasmo) et
[CRXJS](/fr/guide/install-crxjs), ainsi qu’un modèle de démarrage WXT déjà mesuré.
:::

Pour les navigateurs Chromium : Chrome, Edge, Brave, Opera, Arc. Firefox a
[son propre guide](/fr/guide/install-firefox) : le SDK est le même, mais le manifeste et le cycle
de vie de l’arrière-plan diffèrent assez pour que suivre la mauvaise page mène à un échec qui ne
s’explique pas.

## 1. Installer le paquet {#_1-install-the-package}

```bash
npm install @analyticstrend/extension
```

::: info Versions
Le SDK est encore en dessous de `1.0.0` : un changement incompatible peut donc arriver dans une
version mineure. Fixez une version exacte si cela compte pour vous.
:::

## 2. Initialiser dans le service worker d’arrière-plan {#_2-initialise-in-the-background-service-worker}

Manifest V3 exécute votre code d’arrière-plan comme un service worker que le navigateur suspend
après une trentaine de secondes d’inactivité et redémarre à la demande. Appelez `initBackground` au
niveau supérieur de ce fichier, pour qu’il s’exécute à chaque démarrage.

::: danger Pas de `await`
Chrome n’exécute pas un service worker qui utilise un `await` de niveau supérieur. L’extension
s’installe, l’arrière-plan ne s’exécute jamais et rien n’est envoyé, sans aucune erreur là où vous
iriez regarder. C’est exactement pour cela que `initBackground` renvoie son client immédiatement.
:::

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
});

analytics.track("extension_started");
```

Depuis `@analyticstrend/extension` 0.6.0, chaque lot porte la `version` de votre manifeste, si bien
que [Versions](/fr/guide/versions) fonctionne sans code supplémentaire.

Votre clé d’écriture se trouve sur l’écran Paramètres de votre tableau de bord. Elle est publique
par conception et peut être livrée sans risque dans votre extension : elle autorise l’écriture
d’événements et rien d’autre. Elle ne peut pas lire vos données.

## 3. Déclarer les autorisations {#_3-declare-the-permissions}

```json
{
  "manifest_version": 3,
  "background": { "service_worker": "background.js", "type": "module" },
  "permissions": ["storage"]
}
```

`storage` est la seule autorisation dont le SDK a besoin : c’est là que vivent la file d’attente et
l’identifiant anonyme. Aucune entrée `host_permissions` n’est nécessaire pour joindre le collecteur,
car le collecteur répond lui-même aux requêtes cross-origin. S’en passer évite à l’invite
d’installation un avertissement « lire et modifier vos données », que les examinateurs comme les
utilisateurs remarquent.

## 4. Suivre depuis une popup ou un content script {#_4-track-from-a-popup-or-content-script}

Seul le contexte d’arrière-plan possède la file d’attente durable. Une popup ou un content script y
envoie son événement à la place :

```js
import { trackFromContentScript } from "@analyticstrend/extension";

trackFromContentScript("popup_opened", { source: "toolbar" });
```

Si l’arrière-plan ne tourne pas à ce moment-là, l’événement est abandonné plutôt que mis en file,
car un content script n’a aucun endroit durable où le garder. C’est le bon compromis pour une page
que vous ne contrôlez pas, mais cela signifie que les événements des content scripts sont envoyés
au mieux, là où ceux de l’arrière-plan ne le sont pas.

## Votre propre interrupteur d’accord {#your-own-opt-in-switch}

Chrome n’a pas de choix intégré pour l’analytique, si bien qu’une extension qui demande d’abord
garde elle-même la réponse. Passez-la comme `consent`, et appelez `consentChanged()` quand la
personne la change :

```js
const analytics = initBackground({
  writeKey: "wk_your_key_here",
  uninstallTracking: true,
  consent: async () => (await chrome.storage.local.get("shareUsage")).shareUsage === true,
});

chrome.storage.onChanged.addListener((changes) => {
  if ("shareUsage" in changes) analytics.consentChanged();
});
```

Tant qu’elle dit non, rien n’est envoyé ni stocké et le lien de désinstallation est effacé. La
[référence](/fr/reference/extension-sdk#your-own-consent-switch) donne les détails.

## Ce qui se passe quand le service worker est suspendu {#what-happens-when-the-service-worker-is-suspended}

Rien n’est perdu. Les événements sont écrits dans `chrome.storage.local` avant toute tentative
d’envoi, si bien qu’un arrêt en plein envoi laisse la file intacte et que le démarrage suivant la
vide. Les lots déjà acceptés par le serveur ne sont jamais envoyés deux fois.

## Limiter les extensions qui peuvent envoyer des événements {#limit-which-extensions-can-send-events}

Une fois que tout fonctionne, vous pouvez lister les identifiants de votre extension, pour que ses
copies, ou quelqu’un qui réutilise votre clé d’écriture, ne comptent pas. Les événements des
content scripts passent par l’arrière-plan, ils portent donc aussi l’identifiant de votre
extension. Voir
[Limiter les sites qui peuvent envoyer des événements](/fr/guide/projects#limit-which-sites-can-send-events).

## Vérifier {#verify-it}

Chargez l’extension non empaquetée, ouvrez-la, puis regardez l’écran Événements de votre tableau de
bord. Les événements apparaissent immédiatement dans la table brute ; les totaux de la Vue
d’ensemble se mettent à jour avec l’agrégation horaire, si bien que les utilisateurs actifs
quotidiens peuvent avoir jusqu’à une heure de retard sur un tout nouveau projet.
