---
description: Comment définir un objectif à partir d’un événement, d’une propriété d’événement ou d’une page, avec des exemples détaillés, et comment lire les conversions, les réalisations et les taux de conversion.
source: 8c1aef06b3c82eeb
---

# Objectifs

Un objectif, c’est une action qui compte pour vous : une inscription, un lien d’achat suivi, une
page de remerciement atteinte. Une fois qu’elle est un objectif, AnalyticsTrend compte combien de
fois elle a lieu et combien de visiteurs l’accomplissent, et montre quelles sources, pages, pays et
appareils convertissent le mieux.

Un projet peut avoir jusqu’à 20 objectifs. Les membres Écriture ou Admin en ajoutent un avec
**Nouvel objectif**, sur la page **Objectifs** du projet, et en modifient ou en suppriment un depuis
le menu au bout de sa ligne ; quiconque peut lire le projet les voit.

## Les types {#the-kinds}

Un objectif compte l’un de ces éléments :

| Type | Compte | Exemple |
| --- | --- | --- |
| **Un événement** | chaque événement portant ce nom | `newsletter_signup` |
| **Un événement avec une propriété** | cet événement, seulement quand une propriété a une valeur donnée | `affiliate_click` où `store` vaut `amazon` |
| **Une page**, pour un site web | les pages vues de cette page, ou de chaque page sous elle | `/thank-you`, ou `/recipes/*` |
| **Un écran**, pour une application | les vues de cet écran, ou de chaque écran dont le nom commence par lui | `Settings`, ou `Settings*` |

## Exemples {#examples}

### Une inscription {#a-signup}

Votre site envoie `newsletter_signup` quand le formulaire est soumis (voir
[suivre des événements](/fr/guide/events)) :

```js
analytics.track("newsletter_signup", { placement: "footer" });
```

Sur **Objectifs**, appuyez sur **Nouvel objectif** et remplissez le formulaire :

- **Nom** : Inscription à la newsletter
- **Compte** : Un événement
- **Nom de l’événement** : `newsletter_signup`

Laissez **Propriété** et **Valeur** vides, pour que chaque inscription compte, où que se trouve le
formulaire.

### Un lien d’achat vers une seule boutique {#a-purchase-link-to-one-store}

Un site de recettes renvoie vers plusieurs boutiques et ne veut qu’Amazon. Il envoie :

```js
analytics.track("affiliate_click", { store: "amazon" });
```

L’objectif est l’événement avec une propriété :

- **Nom** : Clic Amazon
- **Compte** : Un événement
- **Nom de l’événement** : `affiliate_click`
- **Propriété** : `store`, **Valeur** : `amazon`

La valeur est comparée exactement, comme du texte, si bien que `amazon` ne correspond pas à
`Amazon`, et un nombre envoyé sous la forme `7` correspond à la valeur `7`.

### Un lien vers un autre site, sans écrire de code {#a-link-to-another-site-without-writing-code}

Avec [les événements de lien](/fr/reference/web-sdk#link-events) activés, chaque lien suivi vers un
autre site envoie `outbound_click` avec le nom d’hôte du site dans `$host`. Un objectif peut y
correspondre :

- **Nom de l’événement** : `outbound_click`
- **Propriété** : `$host`, **Valeur** : `www.amazon.ca`

`$host`, `$file`, issue de `file_download`, et `$form`, issue de `form_submit`, sont les seules
propriétés propres à AnalyticsTrend auxquelles un objectif peut correspondre. Ainsi, le
téléchargement d’un fichier précis, c’est l’événement `file_download` avec `$file` égal à son nom,
comme `price-list.pdf`.

### Un formulaire envoyé, sans écrire de code {#a-form-sent-without-writing-code}

Avec [les envois de formulaire](/fr/reference/web-sdk#form-submissions) activés, chaque formulaire
soumis envoie `form_submit` avec l’`id` du formulaire, ou son `name`, dans `$form`. Un objectif
pour un formulaire :

- **Nom de l’événement** : `form_submit`
- **Propriété** : `$form`, **Valeur** : `newsletter`

Il compte que le formulaire a été envoyé, pas que votre serveur a accepté ce qu’il contenait. Quand
cette différence compte, comme pour une inscription, envoyez votre propre événement une fois
qu’elle a réussi.

### Une page atteinte {#a-page-reached}

L’objectif d’un site web peut être une page, comptée à partir de ses pages vues :

- **Nom** : Formulaire de contact envoyé
- **Compte** : Une page
- **Page** : `/thank-you`

Terminez la page par `*` pour compter chaque page sous elle : `/recipes/*` compte
`/recipes/lasagna` et `/recipes/soup/winter`, mais pas `/recipes` lui-même. Un `*` ne peut venir
qu’en dernier.

Un objectif de page a besoin des pages vues. La balise script les envoie, et le paquet aussi avec
`pageViews: "history"` ; voir [installer sur un site web](/fr/guide/install-web#_2-initialise-once).

### Un écran atteint {#a-screen-reached}

L’objectif d’une application peut être un écran, compté à partir des événements `screen_view`
qu’elle envoie. Un objectif d’écran :

- **Nom** : Réglages ouverts
- **Compte** : Un écran
- **Écran** : `Settings`

Terminez l’écran par `*` pour compter chaque écran dont le nom commence par lui : `Settings*`
compte `Settings` et `Settings › Account`. Un `*` ne peut venir qu’en dernier. Voir
[Écrans](/fr/guide/install-app#screens) pour les envoyer.

## Revenu {#revenue}

Un objectif d’événement peut aussi additionner une propriété de l’événement comme revenu : le
montant d’un achat, par exemple. Sous **Propriété de revenu**, indiquez la propriété, comme
`amount`, et choisissez la **Devise** dans laquelle elle est exprimée. Envoyez le montant dans
l’unité principale de la devise, sous forme de nombre ou de chaîne qui se lit comme un nombre :

```js
analytics.track("checkout_completed", { amount: 19.99 });
```

L’objectif affiche alors son revenu à côté de ses conversions, et chaque répartition où l’objectif
est choisi affiche celui de chaque ligne : quelle campagne, quelle source ou quelle page d’entrée a
apporté l’argent, pas seulement les personnes. Un objectif a une seule devise, et les montants sont
additionnés tels qu’envoyés, jamais convertis ; une boutique qui vend dans deux devises crée un
objectif pour chacune. Un événement sans montant utilisable compte quand même comme conversion et
n’ajoute rien au revenu.

Un revenu issu de moins de 5 conversions s’affiche comme un tiret, dans le tableau de bord, le CSV
et par MCP : avec un seul acheteur, le revenu d’une ligne serait ce que cette personne a payé.
N’envoyez que le montant, jamais un numéro de commande ni quoi que ce soit sur l’acheteur. Ajouter,
modifier ou retirer le revenu change ce que compte l’objectif, si bien que son historique repart
des 90 derniers jours.

## Lire un objectif {#reading-a-goal}

Chaque objectif affiche :

- **Conversions** : les jours de visiteurs où il a eu lieu. Quelqu’un qui s’inscrit deux fois dans
  la journée fait une conversion ; deux jours différents, deux.
- **Réalisations** : chaque fois qu’il a eu lieu.
- **Taux de conversion** : les conversions rapportées à l’ensemble des jours de visiteurs de la
  période.
- **Évolution** par rapport à la période précédente de même durée.

Cliquez sur un objectif pour voir ses conversions par source ou, pour une extension, par endroit.

## Un objectif sur chaque répartition {#a-goal-on-every-breakdown}

Sources, Sites référents, Pages d’entrée, Lieux, Appareils et [Versions](/fr/guide/versions) ont
chacun un choix **Objectif** au-dessus du tableau. Choisissez-en un, et deux colonnes rejoignent
le tableau : ses conversions, et le taux de conversion de chaque ligne. Le graphique au-dessus
suit : il trace le taux de conversion de chaque ligne dans le temps, ou ses conversions, au choix
avec **Taux de conversion** et **Conversions** au-dessus de lui. C’est ainsi qu’on répond à « quelle
campagne a amené des gens qui se sont inscrits », et pas seulement « laquelle a amené le plus de
monde », et qu’on voit une version qui convertit moins bien que la précédente.

## Quand un objectif change {#when-a-goal-changes}

Un nouvel objectif est compté à partir des 90 derniers jours d’événements, les seuls encore
conservés, et la page indique « Calcul des 90 derniers jours… » jusqu’à ce que ce soit fait. Ensuite,
il est compté toutes les heures, aussi longtemps qu’il existe.

Changer ce que compte un objectif fait repartir son historique des 90 derniers jours. Le renommer,
non. Le supprimer supprime aussi son historique. Un objectif qui est une étape d’un entonnoir ne peut
pas être supprimé tant que l’entonnoir l’utilise.

## Puis mettez les objectifs dans l’ordre {#then-put-goals-in-order}

Deux à huit objectifs dans l’ordre où les gens les atteignent forment un
[entonnoir](/fr/guide/funnels) : combien de visiteurs sont passés de l’un au suivant.
