---
description: "Ce qu’AnalyticsTrend mesure pour les sites web, les extensions de navigateur et les applications, avec chaque chiffre qui l’encadre : objectifs, entonnoirs, parcours, durée de conservation des données, offres, membres et jetons."
source: 4c57225470259681
---

# Fonctionnalités et limites

Ce que chaque projet peut faire, et les chiffres qui l’encadrent. Chaque chiffre est appliqué dans
le produit ; les tests de la documentation lisent la plupart d’entre eux dans le code, si bien que
cette page et le produit ne peuvent pas diverger. Ce que le collecteur accepte, événement par
événement, se trouve dans [Limites du collecteur](/fr/reference/limits).

## Projets et types {#projects-and-kinds}

| Quoi | Détail |
| --- | --- |
| Projets | Illimités, dans chaque offre |
| Types | Un site web, une extension de navigateur ou une application : mobile, ordinateur, serveur ou jeu |
| Chaque type a | Événements, objectifs, entonnoirs, parcours, rétention, lieux, appareils et langues, export CSV et MCP, et versions dès qu’une version est envoyée |
| Un site web ajoute | Pages et pages d’entrée, sources, sites référents et campagnes, visites, taux de rebond et durée des visites |
| Une extension ajoute | Installations et désinstallations, dans Chrome, les autres navigateurs Chromium et Firefox |
| Une application ajoute | Écrans et premiers écrans |

Un site web et une extension sont mesurés par leurs SDK ; une application envoie ses événements
par HTTP, sans SDK (voir [Installer dans une application](/fr/guide/install-app)).

## Rapports {#reports}

| Rapport | Ce qu’il fait | Limites |
| --- | --- | --- |
| [Objectifs](/fr/guide/goals) | Un événement, un événement avec une propriété, ou une page ou les pages sous une page, avec conversions, réalisations et taux de conversion, et le revenu d’un objectif d’événement dans une devise | Jusqu’à 20 par projet. Un nouvel objectif compte à partir des 90 derniers jours. Le revenu de moins de 5 conversions est masqué |
| [Entonnoirs](/fr/guide/funnels) | Des objectifs dans l’ordre, et combien de visiteurs ont continué à chaque étape | Jusqu’à 10 par projet, chacun de 2 à 8 étapes, en 1 heure, 1 jour ou 7 jours |
| [Parcours](/fr/guide/journeys) | Ce que font les visites dans l’ordre, depuis le début, après une étape ou avant une étape | 3 à 8 étapes, 3 à 10 lignes par étape |
| [Rétention](/fr/guide/reports#retention) | Cohortes hebdomadaires par première visite, et combien sont revenus chaque semaine ensuite | Il faut une semaine complète |
| [Sources](/fr/guide/reports#sources) | Canal, source, support, campagne, contenu et terme, avec visites, taux de rebond, durée et conversions d’un objectif | Une source par visiteur et par jour, la première vue |
| [Lieux](/fr/guide/reports#locations) | Pays, et régions dans 21 d’entre eux | |
| [Appareils](/fr/guide/reports#devices) | Navigateur, système d’exploitation et type d’appareil, par famille | Jamais une version |

Chaque rapport accepte une période de 7, 30 ou 90 jours, 12 mois, depuis le début ou des jours
choisis, et chaque filtre, et compare la période avec la précédente.

## Combien de temps ce qui est conservé {#how-long-what-is-kept}

| Données | Conservées | Donc |
| --- | --- | --- |
| Nombre quotidien de visiteurs, selon chaque dimension | Sans limite de durée | Les chiffres de visiteurs couvrent n’importe quelle période |
| Totaux quotidiens d’événements | Sans limite de durée | Les nombres d’événements sans filtre couvrent n’importe quelle période |
| Événements individuels | 90 jours | Les entonnoirs, les parcours, les visiteurs par page et les nombres d’événements filtrés couvrent les 90 derniers jours |
| Un compte sans offre | Supprimé 60 jours après la fin de son essai ou de son abonnement | Les projets et les clés d’écriture restent |

## Seuils de confidentialité {#privacy-floors}

| Quoi | Détail |
| --- | --- |
| Entonnoirs et parcours | Une étape ou un passage atteint par moins de 5 visiteurs est masqué, jamais affiché sous forme de nombre |
| Visites | Moins de 5 visites n’affiche que le nombre, sans taux de rebond ni durée |
| Identité | Personne n’est identifié : un visiteur est un navigateur, reconnu par un identifiant aléatoire pour un projet ou, sur un site web dont le stockage est désactivé, par une empreinte qui change chaque jour |
| Stockage désactivé | Les visiteurs d’un site web sont comptés un jour à la fois : la rétention, les nouveaux visiteurs, ainsi que les entonnoirs et les parcours qui passent minuit ne comptent que les visiteurs ayant un identifiant conservé |

## Historique importé {#imported-history}

| Quoi | Détail |
| --- | --- |
| Sources | Google Analytics 4 (en se connectant avec Google), Plausible (son export CSV) et Fathom (un jeton d’API), pour un site web. Voir [Importer un historique](/fr/guide/import) |
| Ce qui est importé | Les totaux quotidiens des visiteurs, des vues, des visites, des rebonds et de la durée, par page, page d’entrée, source, pays, région, appareil et langue, et le total quotidien de chaque événement |
| Limites | 5 imports par projet, un seul à la fois ; chaque jour garde ses 1 000 valeurs les plus fréquentes par ventilation ; un fichier Plausible jusqu’à 50 Mo |
| Prix | Gratuit dans chaque offre et pendant l’essai ; jamais compté dans les événements du mois |
| Avec un filtre | Écarté, et le rapport le dit |

## Offres {#plans}

| Quoi | Détail |
| --- | --- |
| Événements par mois | De 100 000 à 5 000 000, selon l’offre. Voir [Offres et utilisation](/fr/guide/plans-and-usage) |
| Fonctionnalités | Chaque offre a toutes les fonctionnalités |
| Avertissements | Les Admins reçoivent un e-mail à 80 % et à 100 % de l’offre |
| Au-delà de l’offre | La collecte continue jusqu’à 120 %, puis s’interrompt jusqu’au mois suivant |
| Débit | 50 événements par seconde et par projet, pics de 500 ; 10 par seconde d’une même adresse |
| Auto-hébergement | Gratuit et open source sous AGPL-3.0 : hébergez votre propre copie, avec toutes les fonctionnalités et sans limite mensuelle. Voir [Auto-hébergement](/fr/guide/self-hosting) |

## Personnes et accès {#people-and-access}

| Quoi | Détail |
| --- | --- |
| Membres | 100 par compte avec l’essai gratuit, illimités avec une offre payante, en Lecture, Écriture ou Admin. Un Admin voit tous les projets ; un membre en Lecture ou en Écriture ne voit que ceux qu’un Admin a choisis. Voir [Membres et rôles](/fr/guide/members-and-roles) |
| Jetons d’accès | Jusqu’à 10 par personne dans chaque compte, chacun expirant au bout d’une semaine, de 2 semaines, d’un mois ou de 6 mois. Une application connectée depuis Claude ou ChatGPT en est un |
| Assistants IA | Par MCP, en se connectant ou avec un jeton : les totaux que montre le tableau de bord, chacun avec un lien vers la page qui les montre, les événements et les propriétés d’un projet, une vérification que des événements arrivent, la recherche dans cette documentation, des projets créés, et des objectifs et entonnoirs créés ou modifiés. Jamais d’événements bruts ni d’identifiants. Voir [Connecter un assistant IA](/fr/guide/connect-ai) |
| Exports | Chaque tableau de rapport en CSV, par quiconque peut le lire ; les événements bruts des 7, 30 ou 90 derniers jours par un Admin, avec les identifiants remplacés |

## E-mails {#emails}

| Quoi | Détail |
| --- | --- |
| Le rapport hebdomadaire | Le lundi matin, dans le fuseau horaire du compte, pour chaque membre qui l’active |
| L’alerte d’absence d’événements | Quand un projet qui recevait des événements n’en reçoit plus pendant 24 heures, et quand les événements reviennent |
| L’alerte de pic de trafic | Le jour où les visiteurs d’un projet atteignent le double de sa journée habituelle sur quatre semaines, et au moins 100 ; une fois par jour au plus |

Les deux alertes sont choisies par chaque membre pour chaque compte, dans
[Compte → Notifications](/fr/guide/accounts#email-notifications).
