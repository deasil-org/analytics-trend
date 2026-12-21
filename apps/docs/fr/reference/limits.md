---
description: "Toutes les limites qu’applique le collecteur d’AnalyticsTrend : noms d’événements, taille des propriétés, lots, événements par mois et débit, et ce qui se passe à chacune."
source: ab705e80c40ca25c
---

# Limites du collecteur

Chaque limite de cette page est appliquée par le collecteur et partagée avec les deux SDK à partir
d’une seule définition, si bien que le chiffre documenté et le chiffre appliqué ne peuvent pas
diverger.

| Limite | Valeur | Ce qui se passe à la limite |
| --- | --- | --- |
| Nom d’événement | `^[a-z0-9_]{1,64}$` | Refusé et signalé ; le reste du lot est tout de même accepté |
| Propriétés par événement | 2 048 octets de JSON | L’événement est refusé et signalé |
| Événements par lot | 100 | Le SDK découpe automatiquement les files plus longues |
| Événements par mois | Selon l’offre : de 100 000 à 5 000 000 | Avertissements à 80 % et 100 % ; la collecte s’interrompt au-delà de 120 % jusqu’au mois suivant. Voir [Offres et utilisation](/fr/guide/plans-and-usage) |
| Événements par seconde, par projet | 50 par seconde, pics de 500 | Réponse `429` avec `Retry-After` ; les SDK retentent |
| Événements par seconde, d’une même adresse vers un projet | 10 par seconde, pics de 200 | Réponse `429` avec `Retry-After` ; les SDK retentent |
| Noms d’événements distincts par projet | 200 | Les nouveaux noms au-delà du plafond sont refusés et signalés |
| Longueur de la clé d’écriture | 64 caractères | Plus long est refusé |
| Longueur de l’identifiant anonyme | 64 caractères | Plus long est refusé |
| Décalage d’horloge | 7 jours de part et d’autre | Au-delà, l’événement est refusé plutôt que classé sous le mauvais jour |
| Profondeur de la file | 500 événements | Les plus anciens sont abandonnés en premier |
| Longueur d’une valeur capturée | 64 caractères | Tronquée par le SDK avant l’envoi |
| Longueur d’un chemin capturé | 128 caractères | Tronqué par le SDK avant l’envoi |
| Conservation des événements bruts | 90 jours | Puis supprimés. Les agrégats quotidiens sont conservés sans limite de durée |
| Données d’un compte sans offre | Supprimées 60 jours après la fin de son essai ou de son abonnement | Les projets et les clés d’écriture restent. Voir [Quand un essai se termine](/fr/guide/plans-and-usage#when-a-trial-ends) |

## Pourquoi les valeurs capturées sont bornées {#why-captured-values-are-bounded}

Les propriétés que le SDK capture pour vous sont prises sur le même budget de 2 048 octets que vos
propres propriétés. Sans borne, un lien que quelqu’un aurait étiqueté avec cinq kilo-octets d’UTM
ferait dépasser cette limite à votre événement, qui serait refusé : vos données perdues pour notre
commodité. Aux longueurs ci-dessus, l’ensemble capturé tient dans la moitié du budget, et le reste
est à vous.

Les chemins ont la borne la plus longue parce que tronquer un chemin est pire que raccourcir une
valeur : deux pages différentes qui partagent un long préfixe se fondraient en une seule ligne dans
chaque rapport, alors qu’un libellé de campagne tronqué reste reconnaissable.

## Les refus se font par événement, pas par lot {#rejections-are-per-event-not-per-batch}

Un événement mal formé ne fait pas perdre les quatre-vingt-dix-neuf qui voyageaient avec lui. Le
collecteur les filtre, accepte le reste, et signale ce qu’il a écarté et pourquoi.

Seule une **enveloppe** mal formée (une mauvaise clé d’écriture, un champ client manquant) fait
refuser toute la requête, car dans ce cas rien de son contenu ne peut être attribué à qui que ce
soit.

## Pourquoi le plafond de noms distincts existe {#why-the-distinct-name-cap-exists}

Deux cents, c’est généreux pour des événements nommés et tout de suite restrictif pour des
événements générés. Le plafond existe pour repérer tôt `saved_session_${id}`, avant qu’un projet
n’ait cent mille noms d’événements selon lesquels personne ne peut regrouper. Voir
[le nommage](/fr/guide/naming#the-distinct-name-limit).

## Pourquoi la fenêtre de décalage d’horloge est de sept jours {#why-the-clock-skew-window-is-seven-days}

Parce qu’une file durable signifie que des événements arrivent en retard par conception : un
portable hors ligne, un service worker suspendu, un appareil à l’heure fausse. Sept jours couvrent
les trois. Les agrégats sont recalculés assez loin en arrière pour inclure tout ce que la fenêtre
admet, si bien qu’un événement en retard atterrit quand même dans le bon jour au lieu d’être
accepté et jamais compté.
