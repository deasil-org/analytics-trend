---
description: Comment lire ce que font les visiteurs dans l’ordre, depuis le début d’une visite, après une étape ou avant elle, dessiné comme un flux, avec un exemple de chaque.
source: 092b72f79235b7e1
---

# Parcours

Un parcours, c’est ce que les gens font dans l’ordre : la page sur laquelle ils arrivent, la page
d’après, l’événement d’après encore. Là où un [entonnoir](/fr/guide/funnels) demande combien ont
atteint des étapes que vous nommez à l’avance, la page **Parcours** montre les étapes que les gens
ont réellement suivies, pour que vous trouviez les chemins auxquels vous n’auriez pas pensé.

Les parcours sont dessinés comme un flux. Chaque colonne est une étape, chaque bloc une page ou un
événement, aussi haut que les visites qui l’ont atteint, et les bandes entre les colonnes montrent
combien sont passées de l’un au suivant. Pointer un bloc ou une bande affiche ses chiffres ; un
tableau des mêmes chiffres est à un clic, sous **Tableau**, et sur un téléphone les étapes sont
listées l’une sous l’autre.

## Visites et étapes {#visits-and-steps}

- **Une visite**, c’est l’activité d’un visiteur jusqu’à ce que 30 minutes passent sans rien.
  L’étape suivante commence alors une nouvelle visite. Une visite est comptée dans la période par
  sa première étape.
- **Une étape**, c’est une page vue, nommée par son chemin comme `/pricing`, une vue d’écran d’une
  application, nommée par son écran comme `Note editor`, ou tout autre événement, nommé par son
  nom d’événement comme `signup`. Pour une extension, chaque étape est un événement.
- **Les répétitions fusionnent.** Recharger une page, ou envoyer deux fois de suite le même
  événement, compte pour une étape.
- **Pages uniquement**, sur un site web, écarte les événements et n’affiche que les pages. Sur une
  application, c’est **Écrans uniquement**, qui n’affiche que les écrans.

Chaque colonne affiche ses six étapes les plus courantes et **Autres** pour le reste, et indique
combien de visites se sont terminées là.

## Depuis l’entrée {#from-entry}

La première étape de chaque visite, puis les quatre suivantes. Cela répond à la question de savoir
comment les gens arrivent et où ils vont ensuite.

Un site de recettes voit la plupart des visites commencer sur `/` et un tiers de celles-ci
continuer vers `/recipes/lemon-pasta`, alors que les visites qui commencent sur
`/blog/knife-skills` s’arrêtent surtout là. L’article de blog fait venir des gens, et en envoie
peu ailleurs.

## Après une étape {#after-a-step}

Choisissez une étape, ou un [objectif](/fr/guide/goals), et voyez ce que les visites ont fait après
l’avoir atteinte pour la première fois. Cela répond à la question de ce que les gens font ensuite.

Un site web choisit `/pricing`. La colonne suivante montre `/signup` pour certains,
`/docs/guide/install-web` pour d’autres, et beaucoup qui s’arrêtent aux tarifs. Si la colonne de
la documentation est grande, les gens veulent savoir comment ça marche avant de s’inscrire.

Une extension choisit `popup_opened`. La colonne suivante montre `settings_opened` et
`export_started`, et combien ont fermé la popup sans rien faire, étape par étape.

## Avant une étape {#before-a-step}

Choisissez une étape ou un objectif, et voyez les étapes qui ont mené à la première fois qu’une
visite l’a atteint, en remontant : la dernière colonne est votre étape, celle d’avant ce qui est
venu juste avant, et ainsi de suite. Cela répond à la question de ce qui y mène.

Un site web choisit son objectif **Inscrit**. Les colonnes qui le précèdent montrent quelles pages
les gens ont lues en chemin, comme `/pricing` puis `/signup`, ou un article, puis la page
d’accueil, puis l’inscription.

## Lire le flux {#reading-the-flow}

Chaque colonne est une étape. Une étape affiche sa part du départ : des visites de la première
colonne (la dernière, en remontant). **Abandon** dans une colonne, ce sont les visites qui ne sont
pas allées plus loin que l’étape précédente ; en remontant, **Aucune étape avant**, ce sont les
visites qui ont commencé là. **Autres**, c’est chaque étape au-delà des lignes affichées.

- **Barres ou Cartes :** deux façons de dessiner le même parcours. Les barres montrent le flux le
  plus clairement ; les cartes laissent plus de place au nom de chaque étape. Le choix est gardé
  dans le lien, si bien qu’un lien partagé ouvre la même vue.
- **Sélectionnez une étape** pour suivre son chemin : le chemin reste plein, tout le reste
  s’estompe, et les colonnes qui la suivent (qui la précèdent, en remontant) ne comptent que les
  visites passées par elle. Sélectionnez une étape de la colonne suivante pour aller plus loin ;
  **Effacer la sélection** recommence. Pointer une étape affiche son chemin sans la sélectionner.
- **+** ajoute une étape à l’extrémité, jusqu’à 8 ; **−** retire l’étape de l’extrémité, jusqu’à 3.
- **Lignes par étape** affiche de 3 à 10 étapes dans chaque colonne avant Autres.
- **Masquer des événements** retire une étape de chaque visite, si bien que l’étape suivante
  remonte. Utile pour un événement qui se déclenche entre chaque page, comme un défilement ou un
  battement de cœur. L’étape par laquelle un parcours commence ou se termine ne peut pas être
  masquée.

## Ce qui n’est pas affiché {#what-is-not-shown}

Une étape, une bande, Autres ou un Abandon atteint par moins de 5 visites n’est pas affiché, à
aucune profondeur ni avec aucune étape masquée, pour que personne ne puisse être isolé sur un petit
site. Une étape sous 5 est comptée dans Autres ; une bande sous 5 est comptée dans la bande vers
Autres. Les parcours sont comptés à partir des événements bruts, conservés 90 jours, si bien
qu’une période plus longue compte ses 90 derniers jours et le dit.

Les parcours peuvent aussi être demandés par un assistant IA, sous le nom `get_journeys` : voir
les [outils MCP](/fr/reference/mcp-tools).
