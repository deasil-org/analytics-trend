---
description: Quelles versions de votre application ou extension les gens utilisent, à quelle vitesse une nouvelle version s’impose, et chaque rapport pour une version, pour comparer les versions.
source: 290838ee5595b2be
---

# Versions

Versions répond à trois questions sur vos versions : quelles versions les gens utilisent, à quelle
vitesse une nouvelle remplace les anciennes, et si une version a changé ce que font les gens. Le
rapport se trouve dans le menu après Appareils pour chaque application et extension de navigateur,
et pour un site web dès qu’il a envoyé une version.

Une version, c’est ce que votre produit envoie comme `appVersion`, conservé exactement tel
qu’envoyé : `2.4.0` et `v2.4.0` sont deux versions. Chaque jour d’utilisateur garde la version du
dernier événement de ce jour-là, si bien que quelqu’un qui met à jour à midi compte sur la nouvelle
version à partir de ce moment.

## Lire l’adoption {#reading-adoption}

Le graphique montre, pour chaque jour, comment les utilisateurs de ce jour se répartissent entre
les versions, en parts dont la somme fait 100 %. Chaque utilisateur compte une fois par jour, sur
la dernière version qu’il a utilisée ce jour-là ; sur des périodes plus longues, une fois par
semaine ou par mois. Les cinq versions qui ont le plus d’utilisateurs sur la période ont chacune
une ligne, la plus récente en premier, et tout le reste forme une seule ligne pointillée
**Autres versions**.

Une version saine passe de quelques pour cent le premier jour à la plupart de vos utilisateurs en
une semaine ou deux, pendant que la version précédente décline. Une ligne qui stagne signifie que
les gens ne mettent pas à jour : un examen de l’app store encore en attente, une mise à jour
automatique désactivée, ou un build que seuls certains appareils peuvent installer.

Le tableau en dessous compte les utilisateurs par version sur toute la période, avec l’évolution
par rapport à la période précédente. Quelqu’un qui a mis à jour pendant la période compte sous
chaque version qu’il a utilisée, si bien que les lignes peuvent dépasser le total de vos
utilisateurs. Choisissez un objectif au-dessus du tableau pour voir combien de personnes sur chaque
version l’ont atteint.

## La version la plus récente {#the-newest-version}

La version vue en premier le plus tard est marquée **La plus récente**, dans le tableau, le
graphique et le panneau Versions de la vue d’ensemble. Les chaînes de version ne sont jamais
comparées comme des nombres, car chaque produit les numérote à sa façon (`2.10`, `2026.10.1`, un
numéro de build), mais le jour où une version est apparue pour la première fois vaut pour toutes.
Quand deux sont apparues le même jour, celle qui a le plus d’utilisateurs est la plus récente.

## Comparer les versions {#comparing-releases}

Chaque ligne du tableau est un filtre. Choisissez `2.4.0`, et chaque rapport n’affiche que les
personnes sur cette version : Événements, Objectifs, Entonnoirs, Parcours, Rétention, Lieux et
Appareils. Pour voir si une version a fait monter `sync_failed`, ouvrez Événements filtré sur la
nouvelle version, puis sur la précédente, sur la même période. Le filtre se lit `version:2.4.0` dans
l’adresse, si bien qu’une comparaison peut être mise en favori ou partagée avec votre équipe.

Les assistants IA peuvent faire de même par MCP : `get_breakdown` avec `by: "version"` nomme la
version la plus récente, et `version:2.4.0` fonctionne dans les filtres de chaque outil.

## Préversions {#pre-releases}

Une bêta ou une release candidate est une version comme les autres : envoyez `2.5.0-beta.1` depuis
vos builds bêta et ses testeurs apparaissent sur leur propre ligne, à côté de la production.
Filtrez sur elle pour voir ce qu’ils font avant que tout le monde l’ait.

Mieux vaut garder les builds de développement et de préproduction complètement hors de vos
chiffres, dans un projet à part : voir
[Production, préproduction et développement](/fr/guide/projects#production-staging-and-development).

## Aucune version enregistrée {#no-version-recorded}

Les utilisateurs dont l’application n’a envoyé aucune version sont comptés à part, sous le tableau,
comme n’ayant aucune version enregistrée. C’est aussi le cas des utilisateurs d’avant la
conservation des versions : un projet a des versions pour les 90 jours qui ont précédé l’arrivée du
rapport Versions, et à partir de là.

## Envoyer une version {#sending-a-version}

- **Une extension de navigateur** envoie d’elle-même la `version` de son manifeste, depuis
  `@analyticstrend/extension` 0.6.0. Passez `appVersion` à [`initBackground`](/fr/guide/install-chrome)
  pour envoyer autre chose.
- **Un site web** construit avec le [SDK web](/fr/guide/install-web) passe `appVersion` à `init`
  s’il a des versions qui valent la peine d’être distinguées, comme les déploiements d’une
  application monopage.
- **Une application** envoie `appVersion` dans chaque lot, comme le font le
  [guide des applications](/fr/guide/install-app) et ses exemples. Voir
  l’[API du collecteur](/fr/reference/collector-api) pour le champ.
