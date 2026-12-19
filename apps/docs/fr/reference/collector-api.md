---
description: L’API HTTP du collecteur, pour envoyer des événements depuis une plateforme sans SDK.
source: c9b7768779f8641d
---

# API HTTP du collecteur

Les SDK sont la façon prise en charge d’envoyer des événements, et ils gèrent pour vous la file
d’attente, les nouvelles tentatives et la déduplication. Cette page sert à tout le reste : une
application mobile, de bureau, serveur ou de jeu, ou la vérification à la main qu’une clé d’écriture
fonctionne. [Installer dans une application](/fr/guide/install-app) détaille l’envoi depuis chaque
plateforme, avec des exemples exécutables.

## `POST /v1/collect` {#post-v1-collect}

```
POST https://analyticstrend.com/v1/collect
Content-Type: application/json
```

N’importe quelle origine peut l’appeler depuis un navigateur ; la clé d’écriture est le seul
identifiant, et elle ne peut qu’[écrire](/fr/guide/projects#the-write-key).

```bash
curl https://analyticstrend.com/v1/collect \
  -H "content-type: application/json" \
  -d '{
    "writeKey": "wk_your_key_here",
    "client": "web",
    "clientVersion": "my-app-1.0.0",
    "anonymousId": "5f0c6c0e-7f7e-4a51-9d0b-1f9f3c1b2a77",
    "events": [
      { "id": "0b6f4c2e-1", "name": "settings_opened", "ts": "2026-09-28T14:03:11.000Z", "props": { "tab": "privacy" } }
    ]
  }'
```

### Le lot {#the-batch}

| Champ | Obligatoire | Ce que c’est |
| --- | --- | --- |
| `writeKey` | oui | La clé d’écriture du projet. |
| `client` | oui | `"web"`, `"extension"` ou `"app"` : une application, c’est tout ce qui envoie sans SDK. |
| `clientVersion` | oui | Ce qui envoie : votre propre chaîne de version convient. Jusqu’à 64 caractères. |
| `appVersion` | non | La version du produit mesuré, telle que vous la nommez, pour [Versions](/fr/guide/versions). Jusqu’à 64 caractères, conservée telle qu’envoyée. |
| `anonymousId` | oui, sauf depuis `web` | Un identifiant aléatoire par installation ou par navigateur, jusqu’à 64 caractères. Un lot `web` peut s’en passer, pour être compté sans rien enregistrer sur l’appareil. |
| `location` | non | `false` pour ne garder ni pays ni région pour ce lot, comme le fait un serveur qui envoie au nom d’un utilisateur. |
| `os` | non | Ce sur quoi tourne une application, puisque le User-Agent d’une application native ne nomme rien : `"iOS"`, `"Android"`, `"macOS"`, `"Windows"`, `"Linux"` ou `"ChromeOS"`. Utilisé seulement quand le User-Agent ne nomme aucun système. |
| `deviceType` | non | `"mobile"`, `"tablet"` ou `"desktop"`. Utilisé seulement avec `os`. |
| `events` | oui | De 1 à 100 événements. |

L’`anonymousId` est ce qui permet à AnalyticsTrend de compter les personnes : générez-le une fois,
au hasard, stockez-le, et envoyez le même à chaque fois. N’utilisez jamais une adresse e-mail, un
identifiant de compte ou quoi que ce soit d’autre qui identifie une personne : cela ferait de vos
données des données personnelles, et pourrait être recoupé avec d’autres données comme une valeur
aléatoire ne le peut pas.

Un lot `web` sans `anonymousId` est compté comme un site web dont le stockage est désactivé :
par une empreinte du secret du jour, du projet, de l’adresse IP et du User-Agent, pour ce jour
seulement. Voir [Quand activer le stockage](/fr/guide/storage).

### Chaque événement {#each-event}

| Champ | Obligatoire | Ce que c’est |
| --- | --- | --- |
| `name` | oui | Correspond à `^[a-z0-9_]{1,64}$`. Voir [le nommage](/fr/guide/naming). |
| `ts` | oui | Quand il s’est produit, sous forme d’horodatage ISO 8601, à moins de 7 jours de maintenant. |
| `id` | non | Un identifiant unique pour cet événement, jusqu’à 64 caractères. Envoyez le même identifiant quand vous retentez. |
| `props` | non | Un objet de vos propres propriétés, jusqu’à 2 048 octets en JSON. |

La livraison sur un réseau se fait au moins une fois : une requête peut réussir et sa réponse se
perdre quand même. Avec un `id`, le collecteur stocke l’événement une seule fois, quel que soit le
nombre de fois où il arrive : envoyez-en donc toujours un, et gardez-le identique d’une tentative à
l’autre.

Les clés qui commencent par `$` sont réservées à ce que les SDK capturent eux-mêmes. Seules celles
qui sont documentées, comme `$path` et `$referrer`, sont acceptées ; toute autre clé `$` fait
refuser l’événement. Une application en envoie une elle-même : `$screen`, l’écran qu’elle affiche,
sur un événement `screen_view` (voir [Écrans](/fr/guide/install-app#screens)).

`page_engagement` est l’enregistrement, par le SDK web, de la durée pendant laquelle une page a été
visible, avec `$engaged_ms` : un nombre entier de millisecondes de 1 000 à 1 800 000. Un
`$engaged_ms` hors de cet intervalle, ou sur tout autre événement, est écarté et l’événement
conservé. L’événement est stocké, utilisé pour la durée des visites et le taux de rebond, et compté
nulle part ailleurs : ce n’est pas un événement de vos rapports, ni une étape, ni un objectif, et il
ne rend jamais un visiteur actif.

`form_submit` est l’enregistrement, par le SDK web, qu’un formulaire a été envoyé, depuis 0.7.0 et
seulement quand le site active `formSubmissions`, avec `$form` : l’`id` du formulaire, ou son
`name` s’il n’a pas d’id, jusqu’à 64 caractères. Jamais un champ, une valeur ni l’adresse à laquelle
le formulaire est envoyé. Voir [les envois de formulaires](/fr/reference/web-sdk#form-submissions).

### Réponses {#responses}

| Statut | Signification | Retenter ? |
| --- | --- | --- |
| `202` | Accepté. Le corps dit ce qui a été conservé et ce qui ne l’a pas été. | Non |
| `400` | Le lot lui-même est mal formé : pas de clé d’écriture, un `client` invalide, aucun événement ou plus de 100. | Non |
| `401` | Clé d’écriture inconnue : erronée, ou renouvelée. | Non |
| `402` | Le compte n’a plus d’offre depuis 30 jours après la fin de son essai ou de son abonnement. Rien n’est stocké. Voir [Quand un essai se termine](/fr/guide/plans-and-usage#when-a-trial-ends). | Non |
| `408`, `429`, `5xx` | Réessayez plus tard, avec les mêmes identifiants d’événement. Un `429` signifie que le projet a envoyé plus de 50 événements par seconde, ou une même adresse plus de 10 ; son en-tête `Retry-After` indique combien de secondes attendre. | Oui |

Un `202` ne prouve pas que chaque événement a été conservé. Un mauvais événement ne fait pas
refuser le lot :

```json
{
  "accepted": 1,
  "rejectedNames": ["event_number_201"],
  "invalidEvents": [{ "index": 2, "error": "event ts must be an ISO timestamp for event opened" }]
}
```

- `accepted` compte les événements stockés par cette requête. Un doublon renvoyé n’est pas compté
  une deuxième fois.
- `rejectedNames` sont les noms refusés parce que le projet en a déjà 200 distincts.
- `invalidEvents` sont les événements qui ont échoué à la validation, par leur position dans
  `events`.
- `filtered: "bot"` signifie que la requête venait d’un robot d’exploration ou d’un navigateur
  headless, et que rien n’y a été stocké. Une requête d’une bibliothèque HTTP comme curl ou Node
  n’est jamais traitée comme un bot, puisque l’envoi depuis un serveur est pris en charge ; elle
  n’enregistre simplement ni navigateur ni appareil.
- `filtered: "origin"` signifie que le projet liste qui peut lui envoyer des événements, et que
  l’`Origin` de cette requête n’est pas sur la liste, ou qu’elle n’en avait pas. Rien n’y a été
  stocké. Voir
  [Limiter les sites qui peuvent envoyer des événements](/fr/guide/projects#limit-which-sites-can-send-events).
- `filtered: "paused"` signifie que le compte a dépassé son seuil d’interruption ce mois-ci, et que
  rien de la requête n’a été stocké, jusqu’au premier du mois suivant ou jusqu’à une offre plus
  grande, comme dans
  `{ "accepted": 0, "rejectedNames": [], "invalidEvents": [], "filtered": "paused" }`. Voir
  [Quand la collecte s’arrête](/fr/guide/plans-and-usage#when-collection-pauses).

## `GET /v1/uninstall` {#get-v1-uninstall}

Utilisé par le SDK d’extension comme page qu’un navigateur ouvre quand une extension est supprimée,
avec `k` défini à la clé d’écriture et `u` à l’identifiant anonyme. Il répond `204`, quoi qu’on lui
donne, sauf si le projet a une page de désinstallation : une fois la désinstallation comptée, il
répond alors `302` vers cette page, telle qu’enregistrée, sans rien reprendre de la requête et
sans référent. Voir [Ouvrir une page après une désinstallation](/fr/guide/projects#after-an-uninstall).

## Ce que le collecteur déduit de chaque requête {#what-the-collector-works-out-from-each-request}

En plus du lot, le collecteur lit trois choses dans une requête, ne garde que ce qu’il en déduit,
et efface le reste :

- **L’adresse IP**, pour un pays, et dans 21 pays une région : un État, une province ou un
  territoire d’une liste fixe, jamais une ville. L’adresse elle-même n’est pas stockée.
- **Les en-têtes `User-Agent` et `Sec-CH-UA`**, pour une famille de navigateur, une famille de
  système d’exploitation et un type d’appareil, jamais une version. Les en-têtes eux-mêmes ne sont
  pas stockés. Quand ils ne nomment aucun système, comme ceux d’une application native, les `os` et
  `deviceType` du lot sont utilisés à la place, et aucun navigateur n’est enregistré.
- **L’en-tête `Accept-Language`**, pour la langue principale du navigateur, comme `pt` à partir de
  `pt-BR,pt;q=0.9`, dans une liste fixe de codes. L’en-tête lui-même n’est pas stocké.

Rien d’autre de la requête n’est conservé. Le journal des requêtes n’enregistre que la méthode et
la route. La liste complète de ce qui est collecté se trouve dans
[Ce qu’il collecte](/fr/guide/what-is-analyticstrend#what-it-collects).

## Limites {#limits}

Chaque limite qu’applique le collecteur figure sur la page des [limites](/fr/reference/limits).
