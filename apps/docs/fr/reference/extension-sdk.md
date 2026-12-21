---
description: "Référence de @analyticstrend/extension, le SDK des extensions Chrome et Firefox : initBackground, track, flush, consentement et suivi des désinstallations."
source: 3c066fb4c3dfa82f
---

# Référence du SDK d’extension

`@analyticstrend/extension`. Chromium et Firefox, un seul paquet.

## `initBackground(options)` {#initbackground-options}

À appeler au niveau supérieur de votre script d’arrière-plan, à chaque démarrage. Renvoie un client
immédiatement. Ne l’attendez pas avec `await` : Chrome n’exécute pas un service worker qui utilise
un `await` de niveau supérieur, et l’extension n’envoie alors rien.

```js
const analytics = initBackground({
  writeKey: "wk_...",
  uninstallTracking: true,
});
```

| Option | Type | Par défaut | Remarques |
| --- | --- | --- | --- |
| `writeKey` | `string` | obligatoire | Sur l’écran Paramètres de votre tableau de bord. Publique par conception. |
| `endpoint` | `string` | `https://analyticstrend.com` | Un collecteur autre que celui d’AnalyticsTrend. |
| `appVersion` | `string` | la `version` du manifeste | La version de votre extension, pour [Versions](/fr/guide/versions). Depuis 0.6.0, celle du manifeste est envoyée quand vous n’en donnez aucune. |
| `uninstallTracking` | `boolean` | `false` | Enregistre l’URL de désinstallation à chaque démarrage. Nécessaire au bon fonctionnement sur Firefox : voir plus bas. La page que le navigateur ouvre ensuite se choisit dans les paramètres du projet. |
| `onError` | `(error) => void` | aucune | Diagnostic uniquement. Ne lève jamais d’exception, ne change jamais le comportement. |
| `respectGlobalPrivacyControl` | `boolean` | `true` | Tant que le navigateur envoie Global Privacy Control, rien n’est envoyé ni stocké. Ne mettez `false` qu’après une position juridique réfléchie. Voir [plus bas](#global-privacy-control). |
| `clearDataOnGlobalPrivacyControl` | `boolean` | `false` | Supprime aussi l’identifiant et la file stockés quand le signal apparaît. Ignoré quand le signal n’est pas respecté. |
| `consent` | `() => boolean \| Promise<boolean>` | aucune | L’interrupteur propre à votre extension. Interrogé avant chaque événement et chaque envoi ; tout ce qui n’est pas `true`, une erreur ou une promesse rejetée vaut désactivé. Voir [plus bas](#your-own-consent-switch). |

Renvoie `{ track, flush, enabled, consentChanged }`, de façon synchrone. Son écouteur de messages est
attaché avant que la fonction ne rende la main, si bien qu’un événement d’un content script qui
réveille un arrière-plan suspendu n’est pas perdu. Les événements sont envoyés environ cinq
secondes après avoir été suivis, avec un délai croissant tant que le collecteur échoue, et ce qui
reste en file est envoyé au démarrage suivant de l’arrière-plan.

### Pourquoi `uninstallTracking` a sa place ici {#why-uninstalltracking-belongs-here}

Chrome se souvient d’une URL de désinstallation d’un redémarrage du service worker à l’autre ;
Firefox l’oublie quand la page d’événements se décharge. L’enregistrer depuis `initBackground`
signifie que cela se fait à chaque démarrage de l’arrière-plan dans les deux navigateurs, si bien
que la différence ne compte plus. L’enregistrer plutôt depuis un gestionnaire `onInstalled`
fonctionne pour toujours dans Chrome et cesse de fonctionner dans Firefox en moins d’une minute.

## Global Privacy Control {#global-privacy-control}

Depuis 0.3.0, le SDK vérifie Global Privacy Control avant chaque événement, en plus de
l’accord de collecte de données de Firefox, et n’envoie rien tant qu’il est présent. C’est au
mieux : le signal est destiné aux sites web, et tous les navigateurs ne l’exposent pas à
l’arrière-plan d’une extension.

L’identifiant n’est créé qu’une fois la collecte autorisée. L’URL de désinstallation est effacée
dès que la collecte cesse d’être autorisée, par le signal ou par un accord retiré, et enregistrée à
nouveau quand elle reprend. `await client.enabled()` indique si quelque chose est compté. Les deux
options fonctionnent comme dans le [SDK web](/fr/reference/web-sdk#global-privacy-control).

## L’interrupteur de localisation de Firefox {#firefox-s-location-toggle}

Depuis 0.4.0, si votre manifeste déclare `locationInfo` comme autorisation facultative de collecte
de données et que la personne l’a désactivée, les événements sont toujours envoyés, chaque lot
marqué `location: false`, et le collecteur ne déduit ni pays ni région de la requête. Le lien de
désinstallation porte le même choix. C’est vérifié à chaque envoi, si bien qu’un changement d’avis
s’applique sans redémarrage, et `hasLocationConsent(api)` vous donne la réponse actuelle. Une
extension qui ne la déclare pas, et toute extension Chrome, n’est pas concernée. Voir le
[guide d’installation Firefox](/fr/guide/install-firefox) pour le manifeste.

## Votre propre interrupteur d’accord {#your-own-consent-switch}

Depuis 0.5.0, `consent` laisse le réglage propre à votre extension décider, dans n’importe quel
navigateur. Chrome n’a pas de choix intégré pour l’analytique : c’est donc ainsi qu’une extension y
demande d’abord.

```js
const analytics = initBackground({
  writeKey: "wk_...",
  uninstallTracking: true,
  consent: async () => (await chrome.storage.local.get("shareUsage")).shareUsage === true,
});

// After the person changes the setting:
analytics.consentChanged();
```

Il est interrogé avant chaque événement et chaque envoi, avec l’accord de Firefox et Global
Privacy Control, et tous doivent l’autoriser. Tant qu’il dit non, les événements sont abandonnés
plutôt que mis en file, aucun identifiant n’est créé, et le lien de désinstallation est effacé.
Tout ce qui n’est pas `true`, une erreur ou une promesse rejetée vaut non. `consentChanged()` fait
suivre aussitôt un changement au lien de désinstallation ; il n’envoie rien.

## `client.track(name, props?)` {#client-track-name-props}

Met un événement en file. Renvoie une promesse qui se résout une fois l’événement enregistré.

```js
analytics.track("session_saved", { itemCount: 12 });
```

Ne l’attendez pas avec `await` sur un chemin où une personne attend. Les opérations sur la file
sont sérialisées, si bien qu’un `track` lancé pendant un envoi lent attend la fin de cet envoi. Il
est conçu pour être appelé puis oublié.

Le nom doit correspondre à `^[a-z0-9_]{1,64}$`. Un nom invalide est signalé par `onError` et
n’entre jamais dans la file, il ne peut donc pas toucher les événements mis en file à côté de lui.

## `client.flush()` {#client-flush}

Envoie tout ce qui est en file. Se résout toujours, n’est jamais rejetée, même quand le réseau est
coupé, ce qui permet de l’appeler sans risque depuis un minuteur sans `catch`.

Vous en avez rarement besoin. `initBackground` vide la file au démarrage, et la file s’envoie
d’elle-même dès qu’elle atteint 50 événements.

## `trackFromContentScript(name, props?)` {#trackfromcontentscript-name-props}

Envoie un événement depuis un content script ou une popup vers le contexte d’arrière-plan, qui
possède la file.

```js
trackFromContentScript("popup_opened", { source: "toolbar" });
```

Rend la main immédiatement et ne lève jamais d’exception. Si aucun écouteur d’arrière-plan n’est
actif (le service worker démarre encore, ou l’extension se recharge), l’événement est abandonné
plutôt que mis en file, car un content script n’a aucun endroit durable où le garder.

## `enableUninstallTracking(options)` {#enableuninstalltracking-options}

Enregistre directement l’URL de désinstallation. Préférez `uninstallTracking: true` sur
`initBackground`.

```js
enableUninstallTracking({ writeKey, anonymousId, endpoint });
```

Si vous l’appelez vous-même, appelez-le sans condition à chaque démarrage de l’arrière-plan, jamais
dans `onInstalled`.

## `getBrowserApi()` {#getbrowserapi}

Renvoie l’espace de noms `browser` de Firefox ou `chrome` de Chromium, selon celui qui existe. Lève
une exception avec un message clair hors d’un contexte d’extension.

## `getOrCreateAnonymousId(api)` {#getorcreateanonymousid-api}

Lit l’identifiant stocké, en le générant et en l’enregistrant au premier appel.

C’est une vérification suivie d’une action. L’appeler en même temps depuis deux contextes peut
générer deux identifiants, dont l’un l’emporte. En usage normal, il n’y a pas de concurrence, car
seul `initBackground` l’appelle et un navigateur exécute un seul contexte d’arrière-plan à la fois.

## Ce que le SDK garantit {#what-the-sdk-guarantees}

- **Rien n’est perdu lors d’un arrêt.** Les événements sont enregistrés avant tout envoi, si bien
  qu’un service worker suspendu en plein envoi ne coûte rien.
- **Rien n’est envoyé deux fois.** La progression est enregistrée après chaque lot, si bien qu’un
  redémarrage reprend au lieu de tout rejouer.
- **La file est bornée.** À 500 événements, les plus anciens sont abandonnés, ce qui garde le
  comportement le plus récent plutôt qu’un début périmé.
- **Les nouvelles tentatives s’espacent.** Après un envoi échoué, la tentative automatique attend
  30 secondes, si bien qu’un navigateur hors ligne ne fait pas une requête par événement.
