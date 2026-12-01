---
description: "Comment importer l’historique d’un site depuis Google Analytics, Plausible ou Fathom, ce qui est importé et ce qui ne peut pas l’être, et comment lire les chiffres importés à côté des vôtres."
source: d1fb01b6eb9a0579
---

# Importer un historique

Passer à AnalyticsTrend depuis un autre outil ne veut pas dire repartir d’un graphique vide.
Vous pouvez reprendre l’historique d’un site depuis **Google Analytics 4**, **Plausible** ou
**Fathom**, et vos graphiques continuent là où il s’arrête.

Seuls les admins importent, depuis **Réglages → Importer un historique** du projet. Les imports
sont gratuits sur toutes les offres et pendant l’essai, et ne comptent jamais dans vos
événements du mois.

## Ce qui est importé {#what-comes-in}

Pour chaque jour importé :

- les visiteurs, les nouveaux visiteurs, les pages vues, les visites, le taux de rebond et la
  durée des visites ;
- les pages les plus vues et les pages d’entrée ;
- les canaux, les sources, les supports, les campagnes et les sites référents ;
- les pays, les régions (quand AnalyticsTrend connaît leur nom), les appareils, les
  navigateurs, les systèmes d’exploitation et les langues ;
- le total quotidien de chaque événement, si bien qu’un [objectif](/fr/guide/goals) sur un
  événement ou une page importés montre son historique.

Chaque jour garde ses 1 000 pages, sources, etc. les plus fréquentées ; le reste est compté
ensemble sous **(other)**, comme pour les totaux quotidiens d’AnalyticsTrend.

## Ce qui ne peut pas être importé {#what-cannot-come-in}

Les entonnoirs, les parcours, la rétention, les versions et le chiffre d’affaires ne peuvent
pas être importés, et rien qui concerne une personne ne l’est jamais : les totaux quotidiens des
autres outils ne les contiennent pas. Ces rapports commencent avec vos propres données.

## Comment lire les jours importés {#how-imported-days-read}

- **Ombrés et marqués.** Sur chaque graphique, les jours importés sont ombrés et marqués de
  leur provenance, par exemple *Importé de Google Analytics*.
- **Des totaux quotidiens additionnés.** AnalyticsTrend compte un visiteur une seule fois sur
  n’importe quelle période de ses propres jours. Les jours importés ne portent que le total de
  chaque jour : un visiteur venu trois jours importés compte trois fois. Sur une période de jours
  importés, les visiteurs sont donc plus nombreux que dans l’autre outil pour la même période.
  Google Analytics compte aussi les *utilisateurs* en partie grâce à des cookies, là où
  AnalyticsTrend compte des navigateurs.
- **Pas de filtres.** Les totaux importés arrivent une ventilation à la fois et ne peuvent pas
  être découpés selon une autre. Avec un filtre, un rapport écarte les jours importés et le dit.
- **Les jours de l’autre outil.** Les jours sont pris dans le fuseau horaire où l’autre outil les
  a comptés.
- **Aucun jour deux fois.** L’historique s’arrête la veille du premier événement de votre
  projet. Si un événement arrive en retard pour un jour importé, ce jour devient le vôtre.

Les comparaisons avec la période précédente, et le jour habituel de
l’[alerte de pic de trafic](/fr/guide/accounts#email-notifications), utilisent aussi les jours importés.

## Depuis Google Analytics {#from-google-analytics}

1. Choisissez **Se connecter avec Google** et autorisez AnalyticsTrend à lire vos données
   Analytics.
2. Choisissez la propriété GA4. Si elle a vu plusieurs sites, choisissez celui que mesure ce
   projet.
3. Choisissez le premier jour à importer, ou laissez vide pour tout importer, et lancez l’import.

AnalyticsTrend lit la propriété une fois, en arrière-plan, puis supprime l’accès que Google lui
a donné. Chaque admin reçoit un e-mail quand l’import se termine.

::: info La vérification de Google
Pour lire des données Google Analytics, Google doit vérifier l’application d’AnalyticsTrend.
D’ici là, 100 personnes au plus peuvent se connecter, et Google affiche un écran « application
non vérifiée » avant la connexion.
:::

## Depuis Plausible {#from-plausible}

1. Dans Plausible, ouvrez les réglages de votre site, puis **Imports & Exports**, et choisissez
   l’export CSV. Plausible vous envoie un fichier zip par e-mail.
2. Envoyez ce fichier zip, jusqu’à 50 Mo, et lancez l’import.

Plausible donne les régions sous forme de codes et non de noms : elles ne sont donc pas
importées depuis Plausible.

## Depuis Fathom {#from-fathom}

1. Dans Fathom, créez un jeton d’API avec un accès en lecture (**Settings → API**).
2. Collez-le, choisissez le site et le premier jour à importer, et lancez l’import.

Le jeton n’est conservé, chiffré, que pendant l’import. Chaque requête de l’import compte dans
vos pages vues Fathom, comme toute requête à l’API de Fathom.

## Deux imports, et en supprimer un {#two-imports-and-deleting-one}

Un projet contient jusqu’à 5 imports, et un seul tourne à la fois. Deux imports peuvent
coexister si leurs jours ne se chevauchent pas, par exemple Google Analytics jusqu’en 2024 puis
Plausible. Un import qui en chevaucherait un autre propose de le remplacer.

Supprimer un import, depuis la même page, retire ses jours de tous les rapports d’un coup.
