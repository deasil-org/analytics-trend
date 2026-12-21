---
description: "Les formules et les prix d’AnalyticsTrend en dollars et en euros, l’essai gratuit de trois mois, ce qui compte comme événement et ce qui se passe en cas de dépassement."
source: 8615e3b5986f7060
---

# Offres et utilisation

AnalyticsTrend facture selon les événements que vos projets envoient chaque mois. Chaque offre
comprend toutes les fonctionnalités et des projets illimités. Chaque nouveau compte commence par un
essai gratuit de trois mois.

| Offre | Événements par mois | La collecte s’arrête à | Dollars américains | Dollars canadiens | Euros |
| --- | --- | --- | --- | --- | --- |
| Starter | 100 000 | 120 000 | 9 $US | 12 $CA | 9 € |
| Growth | 500 000 | 600 000 | 19 $US | 26 $CA | 19 € |
| Pro | 2 000 000 | 2 400 000 | 39 $US | 54 $CA | 39 € |
| Scale | 5 000 000 | 6 000 000 | 79 $US | 109 $CA | 79 € |
| Starter annuel | 100 000 | 120 000 | 90 $US | 120 $CA | 90 € |
| Growth annuel | 500 000 | 600 000 | 190 $US | 260 $CA | 190 € |
| Pro annuel | 2 000 000 | 2 400 000 | 390 $US | 540 $CA | 390 € |
| Scale annuel | 5 000 000 | 6 000 000 | 790 $US | 1 090 $CA | 790 € |

Une année coûte dix mois. Sur une offre annuelle, les événements restent une limite mensuelle. Les
prix sont en dollars canadiens ($CA) au Canada, en euros (€) dans l’Union européenne et en dollars
américains ($US) partout ailleurs. C’est le pays de facturation indiqué au paiement qui décide. Les
prix en euros incluent la TVA ; les prix en dollars s’entendent hors taxes, ajoutées au paiement là
où elles s’appliquent.

## L’essai gratuit {#the-free-trial}

Sans carte. Chaque nouveau compte a droit à trois mois. Un essai n’a pas de limite d’événements ; la
collecte ne s’arrête qu’au-delà de 6 000 000 d’événements dans un mois, comme sur Scale.
**Facturation**, dans les paramètres de votre compte, indique l’offre qui correspond à votre
utilisation, pour que vous sachiez ce que vous paierez avant la fin de l’essai.

## Quand un essai se termine {#when-a-trial-ends}

Un essai dure trois mois. S’il se termine sans offre, rien n’est perdu tout de suite :

| Jours après la fin de l’essai | Ce qui se passe |
| --- | --- |
| 14 et 3 avant | Les Admins du compte reçoivent un rappel par e-mail |
| 0 à 30 | Tout continue de fonctionner. Les Admins reçoivent un e-mail, et un bandeau indique quand la collecte s’arrête |
| 30 | La collecte s’arrête : le collecteur répond `402` et ne stocke rien. Les rapports gardent tout ce qui a été collecté jusque-là |
| 53 | Les Admins reçoivent un dernier avertissement : les données sont supprimées dans 7 jours |
| 60 | Les événements et les rapports sont supprimés |

Votre compte, ses membres et ses projets restent, clés d’écriture comprises, si bien que vos
installations continuent de pointer vers les mêmes projets. Choisissez une offre à tout moment
et la collecte reprend en moins d’une minute. Si votre application envoie encore une fois la
collecte arrêtée, les Admins reçoivent un e-mail, au plus une fois par mois, pour le signaler.

Un abonnement qui prend fin, résilié ou après des paiements qui n’ont pas abouti, suit les mêmes
jours à compter de la fin de la période payée.

## Payer {#paying}

Les Admins d’un compte choisissent une offre dans **Facturation**, dans les paramètres du compte, au
mois ou à l’année, et y gèrent la carte, les factures et la résiliation. Une offre se renouvelle
jusqu’à sa résiliation.

Les offres sont vendues via Link, la page de paiement de Stripe, qui en est le vendeur : le paiement
se fait sur les pages de Link, les reçus viennent de Link, et les relevés de carte indiquent
`LINK.COM*`. Votre e-mail, le nom du compte et ce que Link demande au paiement vont à Stripe et à
Link pour mettre en place l’abonnement. Les données de carte ne nous parviennent jamais.

Résilier dans **Facturation** met fin à l’offre aussitôt et rembourse le temps non utilisé sur la
carte qui a payé, moins les frais prélevés sur ce paiement. Supprimer le compte fait de même. La
[politique de remboursement](https://analyticstrend.com/fr/refunds) donne les détails.

## Ce qui compte {#what-counts}

Chaque événement que vos projets envoient au cours d’un mois civil, compté en UTC, comme les jours
des rapports. L’enregistrement par le SDK web de la durée pendant laquelle une page a été visible
n’est pas un événement et ne compte pas, pas plus que ce qui vient d’un robot d’indexation ou
d’un navigateur sans interface, écarté avant d’être stocké. Les compteurs sont mis à jour toutes
les heures.

**Utilisation** affiche le mois en cours, la part de chaque projet et les six mois
précédents. Seuls les Admins du compte peuvent le voir.

## Avertissements {#warnings}

Sur une offre payante, les Admins du compte reçoivent un e-mail quand ses événements du mois
atteignent 80 % de l’offre, puis de nouveau à 100 %. Si le compte avait aussi dépassé le mois
précédent, le second e-mail nomme l’offre qui convient. Les Admins voient aussi un
bandeau dans le tableau de bord tant que le compte dépasse.

Ces e-mails concernent votre compte, alors ils vont toujours à ses Admins.

## Quand la collecte s’arrête {#when-collection-pauses}

Au-delà de 120 % des événements d’une offre, la collecte s’arrête jusqu’au premier du mois
suivant, ou jusqu’à ce que le compte passe à une offre plus grande. Le collecteur répond aux SDK
`202` avec `"filtered": "paused"`, si bien qu’ils ne réessaient pas, et rien de nouveau n’est
stocké. Tout ce qui a déjà été collecté reste.

L’utilisation est comptée toutes les heures, si bien qu’un compte peut dépasser 120 % d’au plus
une heure d’événements avant que l’arrêt ne commence. Les Admins reçoivent un e-mail quand il
commence.

## La limite de débit {#the-rate-limit}

Chaque projet peut envoyer 50 événements par seconde, avec des pointes jusqu’à 500. Au-delà, le
collecteur répond `429` avec un en-tête `Retry-After`, et les SDK renvoient les événements un peu
plus tard avec les mêmes identifiants, si bien qu’une brève pointe ne perd rien. Un projet sur
Scale envoie en moyenne environ 2 événements par seconde, alors aucune offre n’en approche.

Dans cette limite, une même adresse peut envoyer 10 événements par seconde à un projet, avec des
pointes jusqu’à 200, pour qu’un seul expéditeur ne puisse pas épuiser ce dont les autres visiteurs
du site ont besoin. L’adresse n’est gardée en mémoire que pendant qu’elle envoie, jamais enregistrée.
