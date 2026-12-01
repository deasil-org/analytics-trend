---
description: Comment construire un entonnoir à partir d’objectifs, choisir sa fenêtre et lire combien de visiteurs ont poursuivi à chaque étape, avec un exemple détaillé.
source: f58203c3f6f449f7
---

# Entonnoirs

Un entonnoir, ce sont deux à huit [objectifs](/fr/guide/goals) dans l’ordre où les gens les
atteignent, comme voir la page des tarifs, commencer une inscription puis la terminer. Il montre
combien de visiteurs ont atteint chaque étape après la précédente, et quelle part d’entre eux a
poursuivi, pour que vous voyiez où les gens s’arrêtent.

Un projet peut avoir jusqu’à 10 entonnoirs. Les membres Écriture ou Admin les construisent sur la
page **Entonnoirs** du projet ; quiconque peut lire le projet les voit.

## Un exemple détaillé {#a-worked-example}

Un site web veut savoir combien de visiteurs qui consultent ses tarifs vont jusqu’à s’inscrire.

**1. Faites de chaque étape un objectif.** Sur **Objectifs**, ajoutez-en trois :

| Objectif | Compte |
| --- | --- |
| Tarifs consultés | Une page : `/pricing` |
| Inscription commencée | Un événement : `signup_started` |
| Inscription terminée | Un événement : `signup_completed` |

Les deux événements viennent du propre code du site, comme dans
[suivre des événements](/fr/guide/events) :

```js
analytics.track("signup_started");
// …and once the account exists:
analytics.track("signup_completed", { plan: "starter" });
```

**2. Construisez l’entonnoir.** Sur **Entonnoirs**, appuyez sur **Nouvel entonnoir**,
nommez-le « Des tarifs à l’inscription », et choisissez les étapes dans l’ordre : **Étape 1**
Tarifs consultés, **Étape 2** Inscription commencée, **Étape 3** Inscription terminée. Laissez les
autres étapes sur **Aucun**. Sous **Dans un délai de**, choisissez **1 jour**.

**3. Lisez-le.** Avec des chiffres inventés :

| Étape | Visiteurs | Par rapport à la première étape | Depuis l’étape précédente |
| --- | ---: | ---: | ---: |
| 1. Tarifs consultés | 1 200 | — | — |
| 2. Inscription commencée | 300 | 25,0 % | 25,0 % |
| 3. Inscription terminée | 240 | 20,0 % | 80,0 % |

- **Visiteurs** : combien ont atteint cette étape après la précédente, dans la fenêtre.
- **Par rapport à la première étape** : ce nombre en part des visiteurs de l’étape 1.
- **Depuis l’étape précédente** : en part de l’étape juste au-dessus. La plus forte chute ici, des
  tarifs au début de l’inscription, est l’endroit où regarder en premier.

## La fenêtre {#the-window}

**Dans un délai de** fixe combien de temps après la première étape les autres comptent encore :
**1 heure**, **1 jour** ou **7 jours**. Un visiteur qui a vu la page des tarifs le lundi et s’est
inscrit le vendredi figure à la dernière étape d’un entonnoir sur 7 jours, et pas d’un entonnoir sur
1 jour.

Choisissez la fenêtre la plus courte qui correspond à la façon dont les gens décident vraiment. Un
achat mûri pendant une semaine demande 7 jours ; un formulaire rempli d’une traite demande 1 heure,
et une fenêtre plus longue compterait quelqu’un revenu des jours plus tard pour une autre raison.

## Comment il compte {#how-it-counts}

- **L’étape 1**, c’est la première fois que chaque visiteur l’atteint dans la période.
- **Chaque étape suivante**, c’est la première fois que ce visiteur l’atteint après l’étape
  précédente, et au plus tard dans la fenêtre comptée depuis l’étape 1. Une étape faite dans le
  désordre ne compte pas.
- **Les filtres s’appliquent.** Filtrez sur le Canada, ou sur les visiteurs d’une campagne, et
  l’entonnoir ne compte que les leurs.
- **Les 90 derniers jours au plus.** Les entonnoirs comptent à partir des événements bruts,
  conservés 90 jours, si bien qu’une période plus longue indique à partir de quel jour elle compte.

## Les étapes atteintes par moins de 5 {#steps-reached-by-fewer-than-5}

Une étape atteinte par moins de 5 visiteurs affiche « moins de 5 » au lieu de son nombre, et ses
pourcentages affichent un tiret. Sinon, l’entonnoir d’un petit site pourrait isoler quelqu’un :
deux visiteurs qui ont atteint une étape un même jour depuis un même pays pourraient être deux
personnes que vous connaissez. L’entonnoir n’affiche jamais que des totaux, jamais qui.

L’[export CSV](/fr/guide/reports#exporting) suit la même règle : une étape masquée y est écrite
« fewer than 5 », avec ses pourcentages laissés vides.

## Modifier un entonnoir {#changing-a-funnel}

Changez ses étapes, leur ordre ou sa fenêtre à tout moment : un entonnoir est compté quand vous
l’ouvrez, à partir des événements déjà détenus, si bien que le changement apparaît aussitôt. Chaque
étape doit être un objectif différent.
