---
description: "Documentation d’AnalyticsTrend : installation sur un site web, une extension de navigateur ou une application, référence des SDK, événements, objectifs et entonnoirs."
layout: home

hero:
  name: AnalyticsTrend
  text: L’analyse produit sans bandeau cookies.
  tagline: >
    Analyse produit respectueuse de la vie privée pour les sites web, les extensions de
    navigateur et les applications mobiles, de bureau et serveur. Événements, objectifs,
    entonnoirs, parcours et rétention, sans rien collecter sur l’identité des gens et sans rien
    charger à l’exécution qu’un store pourrait refuser.
  actions:
    - theme: brand
      text: Commencer
      link: /fr/guide/what-is-analyticstrend
    - theme: alt
      text: Sur un site web
      link: /fr/guide/install-web
    - theme: alt
      text: Dans une extension de navigateur
      link: /fr/guide/install-chrome
    - theme: alt
      text: Applications mobiles, de bureau et serveur
      link: /fr/guide/install-app
    - theme: alt
      text: Démo en direct
      link: https://analyticstrend.com/fr/demo

# Each card has an icon, drawn in the theme's colours by home.css. The icons are decoration: the title beside each says it.
features:
  - title: Manifest V3 natif, Chrome et Firefox
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8.3 7 9.5 4-1.2 7-5 7-9.5V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>'
    details: >
      Aucun code distant : dans une extension, le SDK est un paquet que vous intégrez, et un
      site web peut charger un seul fichier figé dont le navigateur vérifie l’empreinte
      d’intégrité. Les événements sont conservés avant d’être envoyés, si bien qu’un service
      worker suspendu en plein envoi ne perd rien.
    link: /fr/guide/store-policy
    linkText: Règles des stores
  - title: Une balise script, pour n’importe quel site
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/></svg>'
    details: >
      WordPress, Squarespace ou HTML simple : une balise dans le head, depuis jsDelivr,
      figée sur une version. Elle compte les pages vues d’elle-même, applications monopages
      comprises.
    link: /fr/guide/install-web#without-a-build-step
    linkText: Ajouter la balise
  - title: Interrogez votre assistant IA
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v4M15 3v4M6 7h12v4a6 6 0 0 1-12 0V7ZM12 17v4"/></svg>'
    details: >
      Connectez un client IA par MCP avec un jeton qu’un Admin autorise, posez-lui des questions
      sur vos chiffres et laissez-le créer projets, objectifs et entonnoirs. Des totaux seulement,
      jamais les événements bruts.
    link: /fr/guide/connect-ai
    linkText: Connecter un assistant IA
  - title: Vos propres événements, en une ligne
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/></svg>'
    details: >
      Une inscription, une recette enregistrée, un export qui a échoué : nommez ce qui s’est
      passé, ajoutez une propriété ou deux pour regrouper, et il apparaît parmi les derniers
      événements dès son arrivée.
    link: /fr/guide/events
    linkText: Suivre un événement
  - title: Objectifs
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/></svg>'
    details: >
      Un événement, un événement avec une propriété, ou une page, compté comme conversion, avec
      son taux par source, site référent, page d’entrée, pays et appareil.
    link: /fr/guide/goals
    linkText: Définir un objectif
  - title: Entonnoirs
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z"/></svg>'
    details: >
      De deux à huit objectifs dans l’ordre, en une heure, un jour ou une semaine, et combien de
      visiteurs ont poursuivi à chaque étape. Des totaux seulement, jamais qui.
    link: /fr/guide/funnels
    linkText: Construire un entonnoir
  - title: Parcours
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-3-3M20 16H6l3 3"/></svg>'
    details: >
      Ce que les gens font, dans l’ordre, depuis le début d’une visite, après une étape ou avant
      elle, dessiné comme un flux à suivre étape par étape. Des totaux seulement, jamais qui.
    link: /fr/guide/journeys
    linkText: Lire les parcours
  - title: D’où viennent les visiteurs
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>'
    details: >
      Recherche, réseaux sociaux, e-mail, campagnes balisées et assistants IA comme canaux, les
      sites qui ont envoyé des visiteurs, par leur nom, et les pages où ils sont arrivés.
    link: /fr/guide/reports#sources
    linkText: Sources et sites référents
  - title: Rétention par cohorte
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>'
    details: >
      Les visiteurs regroupés par la semaine de leur première venue, pour voir si une version a
      changé qui revient.
    link: /fr/guide/reports#retention
    linkText: Lire la rétention
  - title: Pays et appareils
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/></svg>'
    details: >
      Les pays sur une carte, avec les régions de 21 d’entre eux, les langues que lisent les
      gens, et les navigateurs par leur nom, les systèmes d’exploitation et les types d’appareil.
    link: /fr/guide/reports#locations
    linkText: Lieux et appareils
  - title: Vos données, en CSV
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>'
    details: >
      Chaque tableau de rapport se télécharge en feuille de calcul. Un Admin peut aussi
      télécharger les événements bruts, l’identifiant de chaque visiteur remplacé par un jeton
      qui ne correspond qu’à l’intérieur de ce fichier.
    link: /fr/guide/reports#exporting
    linkText: Exporter
  - title: Personne n’est identifié, par conception
    icon: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'
    details: >
      Par défaut, un site web n’enregistre rien sur l’appareil : les visiteurs sont comptés par
      une empreinte dont le secret est supprimé chaque jour. Activez le stockage pour un
      identifiant aléatoire propre à votre seul projet. Aucun cookie, aucune empreinte durable,
      et les adresses IP sont effacées après la recherche de la région.
    link: /fr/guide/what-is-analyticstrend#what-it-collects
    linkText: Ce qu’il collecte
source: 92d056ebd560060a
---
