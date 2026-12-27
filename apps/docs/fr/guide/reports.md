---
description: Ce que montrent les rapports Vue d’ensemble, Pages, Sources, Sites référents, Événements, Objectifs, Entonnoirs, Lieux, Appareils et Rétention, comment choisir une période et les filtrer, et comment ils comptent.
source: d5f655915a3ee15e
---

# Lire vos rapports

Un site web a dix rapports : Vue d’ensemble, Pages, Sources, Sites référents, Événements,
Objectifs, Entonnoirs, Lieux, Appareils et Rétention. Une extension a les sept qui la concernent,
sans Pages, Sources ni Sites référents. Les applications et les extensions ont aussi
[Versions](/fr/guide/versions), tout comme un site web dès qu’il envoie une version. Tous
affichent la même période et les mêmes filtres, choisis en haut de la page, et ils restent
choisis quand vous passez d’un rapport à l’autre.

Les rapports d’un site web comptent des **visiteurs** et ceux d’une extension des **utilisateurs**.
Dans les deux cas, un, c’est un navigateur. Une extension, ou un site web dont le
[stockage](/fr/guide/storage) est activé, le reconnaît à l’identifiant aléatoire que le SDK
garde dans le stockage de ce navigateur, et quelqu’un qui efface les données de son site
recommence comme quelqu’un de nouveau. Un site web dont le stockage est désactivé, par défaut,
ne le reconnaît que pendant une journée : un visiteur qui revient le lendemain compte une
seconde fois, et n’est jamais compté comme nouveau visiteur. La même personne sur un ordinateur
portable et sur un téléphone compte pour deux. C’est le prix à payer pour n’identifier personne.

## Choisir une période {#choosing-a-range}

Choisissez **7 jours**, **30 jours**, **90 jours**, **12 mois** ou **Depuis le début**, ou
**Personnalisée…** pour choisir le premier et le dernier jour sur un calendrier. Une période
prédéfinie désigne toujours les jours qui se terminent aujourd’hui, si bien qu’un « 30 jours »
mis en favori affiche encore les 30 derniers jours le mois suivant ; une période personnalisée
est fixe. Les jours sont des jours UTC, et aujourd’hui compte tel qu’il est à ce moment.

Chaque chiffre comparable affiche son évolution par rapport à la période de même durée qui
précède : les 30 jours précédents pour une période de 30 jours. Depuis le début n’a rien avant
lui, alors il n’affiche aucune évolution.

Les graphiques affichent une période allant jusqu’à 90 jours par jour, jusqu’à un an par semaine
(une semaine commence le lundi), et au-delà par mois. Une semaine ou un mois que la période coupe
est marqué **partiel**, pour ne pas se lire comme une baisse. Chaque semaine ou chaque mois compte
chaque visiteur une seule fois, pas une fois par jour.

## Filtrer {#filtering}

Cliquez sur un pays, une région, un navigateur, un système d’exploitation, un type d’appareil, un
canal, une source, un support, une campagne, un contenu, un terme, une page d’entrée ou un site
référent dans n’importe quel rapport pour restreindre chaque rapport à cet élément. Le filtre
apparaît comme une puce en haut de la page ; son **×** le retire, et **Effacer les filtres** les
retire tous. Les filtres se combinent : Canada et Chrome affiche les visiteurs qui étaient au
Canada sur Chrome le même jour. Chaque type de filtre ne garde qu’une valeur, si bien que cliquer
sur un autre pays remplace le premier. Une région est toujours une région du pays filtré, car les
noms de régions se répètent d’un pays à l’autre.

L’adresse dans votre navigateur contient la période et les filtres, si bien qu’un rapport filtré
peut être mis en favori, ou partagé avec un membre de votre compte. Il ne s’ouvre pour personne
d’autre.

Les filtres restreignent les nombres de visiteurs sur n’importe quelle période. Ils restreignent
aussi les **nombres d’événements**, mais seulement sur les 90 derniers jours, car un filtre porte
sur le visiteur, et un événement ne peut être rattaché à son visiteur que tant que l’événement
brut est conservé, soit 90 jours. Une période filtrée qui commence plus tôt affiche chaque chiffre
de visiteurs en entier et indique à partir de quel jour comptent ses chiffres d’événements. Sans
filtre, les nombres d’événements couvrent n’importe quelle période.

## Historique importé {#imported-history}

Un site qui a [importé son historique](/fr/guide/import) depuis Google Analytics, Plausible ou
Fathom le montre dans chaque rapport : **Depuis le début** et toute période remontent jusqu’à son
premier jour importé, et les jours importés sont ombrés et marqués sur les graphiques. Leurs
visiteurs sont des totaux quotidiens additionnés : sur plusieurs jours importés, ils sont plus
nombreux que des visiteurs distincts ne le seraient. Avec un filtre, les jours importés sont
écartés, car les totaux importés ne peuvent pas être découpés selon une autre dimension, et le
graphique le dit.

## Vue d’ensemble {#overview}

Les chiffres clés de la période : visiteurs ou utilisateurs, événements, nouveaux visiteurs
(installations, pour une extension), et combien étaient actifs le dernier jour de la période. Une
extension affiche aussi les désinstallations, comptées à partir de la page de désinstallation que
le SDK enregistre. Un site web affiche aussi ses visites, son taux de rebond et sa durée de visite
moyenne : voir
[visites, taux de rebond et durée de visite](#visits-bounce-rate-and-visit-duration).

En dessous figurent les visiteurs dans le temps, les événements les plus fréquents, les pays d’où
viennent les visites, les pages les plus vues d’un site web, les navigateurs, les systèmes
d’exploitation et les types d’appareil, et les événements les plus récents. Chaque liste mène à
son rapport complet par son lien « Voir tout » (par exemple **Voir toutes les pages**). La vue
d’ensemble se rafraîchit d’elle-même chaque minute tant qu’elle est ouverte.

## Pages {#pages}

Les pages d’un site web, en deux onglets :

- **Pages les plus vues** : les vues de chaque page, leur évolution par rapport à la période
  précédente, et combien de visiteurs l’ont vue. Les pages vues couvrent n’importe quelle période.
  Qui a vu quelle page n’est conservé que tant que les événements bruts le sont, 90 jours, si bien
  que la colonne des visiteurs couvre les 90 derniers jours et le dit quand la période est plus
  longue. Sous un filtre, les pages vues couvrent aussi les 90 derniers jours.
- **Pages d’entrée** : la page sur laquelle chaque visiteur est arrivé, avec les visiteurs et les
  nouveaux visiteurs. La première page vue du jour d’un visiteur est sa page d’entrée, conservée
  comme sa source, si bien que cet onglet couvre n’importe quelle période. Cliquez sur une page
  pour restreindre chaque rapport aux visiteurs qui y sont arrivés.

Sur un site monopage, les pages vues ne comptent chaque page que si le SDK le lui demande : voir
[les applications monopages](/fr/guide/install-web#single-page-applications).

## Écrans {#screens}

Les écrans d’une application, en deux onglets, comme Pages pour un site web :

- **Écrans** : les vues de chaque écran, leur évolution par rapport à la période précédente, et
  combien d’utilisateurs l’ont vu, à partir des événements `screen_view` que votre application
  envoie (voir [Écrans](/fr/guide/install-app#screens)). Les vues d’écran couvrent n’importe quelle
  période ; la colonne des utilisateurs couvre les 90 derniers jours, comme dans Pages les plus
  vues.
- **Premiers écrans** : l’écran sur lequel la journée de chaque utilisateur a commencé, avec les
  utilisateurs et les nouveaux utilisateurs, sur n’importe quelle période. Choisissez un objectif
  pour voir combien de ceux qui ont commencé sur chaque écran l’ont atteint, et cliquez sur un
  écran pour restreindre chaque rapport aux utilisateurs qui ont commencé là.

## Sources {#sources}

D’où viennent les visiteurs, pour les sites web. Regroupez le tableau par :

- **Canal** : le type de source, comme Organic Search, Paid Search, Social, Paid Social, Email,
  AI Assistants, Referral ou Direct. AI Assistants, ce sont les visites venant d’assistants
  conversationnels, comme ChatGPT, Perplexity, Gemini ou Copilot, qu’elles arrivent avec un
  référent ou un lien balisé. Une publicité cliquée sur YouTube compte dans Paid Social quand le
  navigateur indique que la visite en vient ; balisez le lien de la publicité pour en être sûr, et
  pour nommer la campagne.
- **Source** : le site ou le réseau lui-même, comme Google ou un blog en particulier.
- **Support** : le `utm_medium` avec lequel un lien a été balisé, comme `email` ou `cpc`, tel
  qu’il a été écrit.
- **Campagne** : le `utm_campaign` avec lequel un lien a été balisé.
- **Contenu** : le `utm_content`, qui distingue les liens d’une même campagne, comme un bouton
  d’en-tête et un lien de pied de page.
- **Terme** : le `utm_term`, généralement un mot-clé payant.

Chaque balise est conservée telle que le lien l’a écrite, si bien que `Email` et `email` font deux
lignes. Sous l’une des balises, **(not set)** signifie que le lien n’avait pas cette balise.

Chaque ligne a aussi ses visites, son taux de rebond et sa durée de visite : les visites arrivées
de cette façon, selon la source du jour où elles ont commencé.

Chaque visiteur a une source par jour : la première source vue ce jour-là, avec **(direct)**
seulement quand rien de mieux n’est arrivé. **(not set)** signifie que le SDK n’a rien envoyé sur
quoi se baser : un SDK antérieur à 0.2.0, ou un SDK dont la capture est désactivée.

Choisissez un **objectif** pour ajouter deux colonnes : ses conversions, et le taux de conversion,
c’est-à-dire la part des visites quotidiennes arrivées de cette façon pendant lesquelles
l’objectif a eu lieu. Le graphique au-dessus trace alors ce taux dans le temps pour chaque ligne,
ou ses conversions. Sites référents, Pages d’entrée, Lieux, Appareils et Versions offrent le même
choix.

Les nombres de visiteurs sont en direct. Les totaux d’événements et les taux de conversion sont
comptés toutes les heures, si bien que l’heure la plus récente peut ne pas encore y figurer.

## Sites référents {#referrals}

Les sites externes qui ont envoyé des visiteurs, pour les sites web : chacun par son nom et son
adresse, comme Reddit · reddit.com, ou par sa seule adresse pour un site sans nom connu. Chacun
affiche ses visiteurs, ses nouveaux visiteurs et son évolution. Cliquez sur un site pour filtrer
sur lui, et la page affiche alors les pages sur lesquelles ses visiteurs sont arrivés.

Seules les visites avec un site référent figurent ici. Les visites saisies à la main, mises en
favori ou arrivées par un seul lien balisé sont dans Sources.

## Visites, taux de rebond et durée de visite {#visits-bounce-rate-and-visit-duration}

Pour les sites web : la Vue d’ensemble affiche les chiffres de la période, et Sources, Sites
référents et Pages d’entrée ceux de chaque ligne.

- **Une visite**, c’est l’activité d’un visiteur jusqu’à ce que 30 minutes passent sans rien, la
  même règle que celle des Parcours. Elle appartient au jour où elle a commencé et, dans Pages
  d’entrée, à la page où elle a commencé, si bien qu’une deuxième visite dans la journée y compte
  aussi.
- **La durée de visite**, c’est le temps pendant lequel ses pages étaient visibles, tel que le
  SDK web le rapporte depuis 0.6.0 (voir [le temps visible](/fr/reference/web-sdk#visible-time)).
  Une visite venant d’un SDK plus ancien, ou dont le signal est désactivé, compte de son premier
  à son dernier événement, si bien qu’une visite d’une page compte pour 0 seconde. Le chiffre
  affiché est la moyenne.
- **Un rebond**, c’est une visite avec une seule page vue, rien d’autre que vous suiviez, et moins
  de 10 secondes de visibilité. Une visite venant d’un SDK plus ancien qui n’a vu qu’une page est
  un rebond, quelle que soit sa durée. **Le taux de rebond** est la part des visites qui ont
  rebondi ; une baisse est présentée comme positive.
- **Moins de 5 visites** affiche le nombre, et un tiret pour le taux de rebond et la durée, pour
  qu’un petit site ne puisse jamais isoler qui que ce soit.

Sans filtre, ces chiffres couvrent n’importe quelle période à partir du moment où les visites ont
commencé à être comptées, ce qu’une période plus longue indique (« Les visites sont comptées
depuis… »). Sous un filtre, ils sont comptés à partir des événements bruts, conservés 90 jours,
et la page indique depuis quand.

## Événements {#events}

Les cinq événements les plus actifs dans le temps, puis chaque nom d’événement que le projet a
reçu, avec son nombre, sa part du total et son évolution, et en dessous les derniers événements
au fil de leur arrivée. C’est l’écran à vérifier en premier après l’installation : si un
événement n’y est pas, c’est qu’il n’est pas arrivé. [Suivre des événements](/fr/guide/events)
montre comment envoyer les vôtres, depuis un site web ou une extension.

## Objectifs {#goals}

Un objectif, c’est une action qui compte : un événement, comme `newsletter_signup` ; un événement
avec une propriété, comme `affiliate_click` où `store` vaut `amazon` ; ou, sur un site web, une
page, comme `/thank-you`, ou chaque page sous une autre, comme `/recipes/*`. Un projet peut en
avoir jusqu’à 20. Les membres Écriture ou Admin les définissent sur cette page.

Chaque objectif affiche ses **conversions**, les jours de visiteurs où il a eu lieu, ses
**réalisations**, chaque fois qu’il a eu lieu, et son **taux de conversion** sur l’ensemble des
jours de visiteurs, avec l’évolution par rapport à la période précédente. Cliquez sur un objectif
pour voir quelles sources, ou pour une extension quels endroits, convertissent.

Un nouvel objectif est compté à partir des 90 derniers jours d’événements, et la page indique
« Calcul des 90 derniers jours… » jusqu’à ce que ce soit fait. Changer ce que compte un objectif
fait repartir son historique des 90 derniers jours ; le renommer, non.

[Objectifs](/fr/guide/goals) donne un exemple détaillé de chaque type, et explique comment lire un
objectif dans Sources et les autres répartitions.

## Entonnoirs {#funnels}

Un entonnoir, ce sont deux à huit objectifs dans l’ordre, comme ouvrir une recette puis
l’enregistrer, avec une fenêtre de 1 heure, 1 jour ou 7 jours. Il montre combien de visiteurs ont
atteint chaque étape après la précédente, dans la fenêtre de la première, et quelle part d’entre
eux a poursuivi.

Les entonnoirs comptent à partir des événements des 90 derniers jours, si bien qu’une période plus
longue indique depuis quand. Une étape atteinte par moins de 5 visiteurs s’affiche comme « moins
de 5 », et ses pourcentages comme un tiret, pour qu’un petit site ne puisse jamais isoler qui que
ce soit. Seuls des totaux sont affichés : jamais qui.

[Entonnoirs](/fr/guide/funnels) montre comment en construire un, de ses objectifs au choix de sa
fenêtre.

## Parcours {#journeys}

Ce que les gens font dans l’ordre, par visite : depuis le début de chaque visite, après une étape
que vous choisissez, ou avant elle, en remontant. Chaque colonne est une étape, dessinée comme un
flux, avec ses six pages ou événements les plus courants, Autres, et combien de visites se sont
terminées là. Cliquer sur une étape suit les visites qui sont passées par elle. Une étape ou un
passage fait par moins de 5 visites n’est pas affiché, et les parcours comptent à partir des 90
derniers jours d’événements.

[Parcours](/fr/guide/journeys) donne un exemple de chaque façon de les lire.

## Exporter {#exporting}

Chaque tableau de rapport a un lien **Télécharger le CSV** en dessous. Le fichier contient toutes
les lignes du rapport, pas seulement la page de 15 à l’écran, sous les mêmes colonnes, pour la
même période, les mêmes filtres, le même objectif et le même onglet. Ses premières lignes disent
de quoi il s’agit. Les nombres sont écrits comme des nombres, si bien qu’un taux de conversion de
12 % s’écrit `0.12`, et une étape d’entonnoir atteinte par moins de 5 visiteurs reste « fewer
than 5 ». Quiconque peut lire un rapport peut le télécharger.

Un Admin peut aussi télécharger les événements bruts, depuis **Paramètres → Exporter les
événements bruts** : chaque événement des 7, 30 ou 90 derniers jours, avec son heure, son nom, son
client, son pays et ses propriétés. L’identifiant de chaque visiteur est remplacé par un jeton qui
ne correspond qu’à l’intérieur de ce seul fichier, si bien que deux exports ne peuvent pas être
croisés, et qu’aucun jeton ne peut être rattaché à un navigateur.

## Depuis un assistant IA {#from-an-ai-assistant}

Les mêmes rapports peuvent être lus par un assistant IA par MCP, avec un jeton d’accès personnel
qu’un Admin autorise : les totaux qu’affichent ces écrans, jamais les événements bruts ni des
identifiants, et les étapes d’entonnoir sous 5 visiteurs masquées comme ici. Voir
[connecter un assistant IA](/fr/guide/connect-ai).

## Lieux {#locations}

Les pays, avec leurs visiteurs, leur part et leur évolution. Cliquez sur un pays pour filtrer sur
lui, et la page devient celle des États, provinces ou territoires de ce pays. Les régions sont
enregistrées pour les 21 pays listés dans [Ce qu’il collecte](./what-is-analyticstrend.md), où la
base de localisation les nomme de façon fiable ; tout autre pays n’affiche que son total. Les
visiteurs sans pays ni région enregistrés, parce qu’ils datent d’avant leur enregistrement, que
leur navigateur a refusé de partager sa localisation ou qu’ils ont été envoyés depuis un serveur,
sont comptés dans une note sous le tableau.

Au-dessus du tableau, une carte colore chaque pays selon ses visiteurs, en cinq tranches au plus
nommées dans la légende, recalculées pour chaque période afin qu’un petit site comme un grand
utilisent toutes les nuances. Cliquez sur un pays, ou rejoignez-le avec les flèches du clavier et
appuyez sur Entrée, pour filtrer sur lui ; la carte affiche alors les régions de ce pays, et
**← Monde** revient en arrière. Les pays trop petits pour être dessinés à l’échelle du monde,
comme Singapour, sont tout de même dans le tableau, et la carte indique combien il y en a. Ses
formes viennent de [Natural Earth](https://www.naturalearthdata.com/), qui est dans le domaine
public, et sont servies par AnalyticsTrend : la carte ne fait aucune requête à qui que ce soit
d’autre.

L’onglet **Langues** liste les langues dans lesquelles les navigateurs de vos visiteurs demandent
les pages, par leur nom, comme le portugais, avec leurs visiteurs, leur part et leur évolution.
Les filtres passent d’un onglet à l’autre, et c’est ainsi qu’ils se répondent : filtrez sur un
pays et l’onglet Langues liste ce que lisent ses visiteurs ; filtrez sur une langue et l’onglet
Pays montre sur la carte où elle est lue. Les langues sont enregistrées depuis le 12 octobre
2026, et les visiteurs d’avant, ou dont le navigateur n’en a envoyé aucune, sont comptés dans une
note sous le tableau. Les conversions de chaque objectif sont aussi réparties par langue.

## Appareils {#devices}

Les navigateurs, les systèmes d’exploitation et les types d’appareil, chacun dans un rapport. Un
navigateur construit sur Chrome, comme Brave ou Edge, apparaît sous son propre nom quand il dit
lequel il est. Quelqu’un qui a utilisé deux navigateurs pendant la période compte sous les deux,
si bien que les parts peuvent faire un peu plus de 100 % au total. Les visiteurs d’avant
l’enregistrement des appareils, et les événements envoyés depuis un serveur, n’en ont pas et sont
comptés dans la note sous le tableau.

## Versions {#versions}

Quelles versions les gens utilisent, à quelle vitesse une nouvelle version s’impose, et chaque
rapport pour une version, pour comparer les versions entre elles. Voir [Versions](/fr/guide/versions).

## Rétention {#retention}

Parmi les visiteurs ou utilisateurs vus pour la première fois une semaine donnée, combien sont
revenus chacune des semaines suivantes. Chaque ligne correspond aux nouveaux venus d’une semaine
et chaque colonne au nombre de semaines écoulées depuis. Un tiret est une semaine qui n’a pas
encore eu lieu. La rétention a besoin d’au moins une semaine complète d’activité avant d’avoir
quoi que ce soit à comparer.

Les filtres s’appliquent ici, si bien que la rétention peut se lire pour un seul pays ou un seul
navigateur. La période, non : les cohortes sont comptées par la semaine de la première visite de
chaque visiteur.
