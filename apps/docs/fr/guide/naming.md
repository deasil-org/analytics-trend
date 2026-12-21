---
description: "Comment nommer les événements et les propriétés dans AnalyticsTrend : caractères autorisés, limite de noms distincts, horodatages, et pourquoi jamais de données personnelles."
source: 381b28ff890b349d
---

# Nommer les événements et les propriétés

## Noms d’événements {#event-names}

Lettres minuscules, chiffres et tirets bas, jusqu’à 64 caractères : `^[a-z0-9_]{1,64}$`.

```js
analytics.track("popup_opened");
analytics.track("session_saved");
analytics.track("export_failed");
```

Un événement dont le nom ne correspond pas est refusé et signalé en retour, et le reste du lot est
tout de même accepté. Rien d’autre n’est perdu parce qu’un nom contenait une espace.

Nommez les événements d’après **ce qui s’est passé**, au passé, et non d’après l’endroit où vit le
code. Un nom comme `popup_opened` aura encore un sens dans six mois. `handleClick`, non.

## La limite de noms distincts {#the-distinct-name-limit}

Un projet peut accumuler **200 noms d’événements distincts**. C’est un plafond délibéré, et
l’atteindre signifie presque toujours qu’un nom est généré plutôt que choisi :

```js
// Wrong. Every user creates a new event name, and the budget is gone in an hour.
analytics.track(`saved_session_${sessionId}`);

// Right. One name, with the varying part as a property.
analytics.track("session_saved", { sessionId });
```

Les noms qui ne servent plus libèrent leur place une fois qu’ils ont dépassé les 90 jours de
conservation des données brutes. Mais la limite existe pour détecter cette erreur tôt, pas pour
être contournée.

## Propriétés {#properties}

Jusqu’à 2 048 octets de JSON par événement, après sérialisation.

```js
analytics.track("export_failed", {
  format: "csv",
  rowCount: 1200,
  reason: "timeout",
});
```

Préférez une poignée de valeurs à faible cardinalité selon lesquelles vous regrouperez vraiment.
Une propriété qui contient un message d’erreur en texte libre est une propriété que vous ne pourrez
jamais agréger.

## Ne jamais mettre de données personnelles dans les propriétés {#never-put-personal-data-in-properties}

Pas d’adresses e-mail, pas de noms, pas d’identifiants d’utilisateur de votre propre système, et pas
d’URL qui contiennent l’un de ceux-ci. Ce n’est pas seulement une position sur la vie privée. C’est
ce qui garde votre extension dans le cadre de la User Data Policy du Chrome Web Store et de son
équivalent chez Mozilla, traités sur la [page sur la politique des stores](/fr/guide/store-policy).

L’identifiant que génère le SDK est aléatoire et propre à votre seule extension. Dès que vous
attachez votre propre identifiant de compte à un événement, vous avez relié cet identifiant à une
personne, et la déclaration que vous avez déposée auprès du store n’est plus exacte.

```js
// Never.
analytics.track("signed_in", { email: user.email });

// Fine: a fact about the account, not a way to identify it.
analytics.track("signed_in", { plan: user.plan });
```

## Horodatages {#timestamps}

Le SDK horodate chaque événement au moment où vous appelez `track`, pas au moment de l’envoi, si
bien qu’un événement mis en file hors ligne garde l’heure à laquelle il s’est réellement produit.

Les événements sont acceptés jusqu’à **sept jours** d’écart avec l’horloge du serveur, dans un sens
comme dans l’autre. Cette fenêtre couvre un portable hors ligne, un service worker suspendu et une
horloge d’appareil très déréglée. Au-delà, un événement est refusé plutôt que classé en silence
sous le mauvais jour.
