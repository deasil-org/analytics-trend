---
description: Chaque outil que propose le serveur MCP d’AnalyticsTrend, les entrées que chacun accepte et ce que chacun renvoie.
source: 4944c754e6f891f3
---

# Outils MCP

Les outils qu’un client IA trouve à `https://analyticstrend.com/mcp`. Leur configuration est
expliquée dans [Connecter un assistant IA](/fr/guide/connect-ai).

Chaque outil répond avec le même JSON que lit le rapport du tableau de bord, en contenu structuré
et en texte. Une erreur répond avec le message du tableau de bord lui-même, comme « Un projet peut
avoir au plus 10 entonnoirs. ». Chaque jeton liste tous les outils ; ceux qui font des
modifications refusent un jeton qui ne peut que lire. Aucun outil ne supprime quoi que ce soit.

## Le lien de chaque réponse {#link}

Chaque réponse a un `link`, l’adresse de la page du tableau de bord qui affiche les mêmes
chiffres, ouverte dans le même état : la même période, les mêmes filtres, le même objectif et la
même ventilation. Dans le contenu structuré, c’est un champ `link`, et le texte se termine par
« Open in the dashboard: » et l’adresse. `list_projects` renvoie vers la page Projets, et chacun
de ses projets vers sa vue d’ensemble. Un projet que vous créez renvoie vers sa page d’installation,
un objectif que vous créez ou modifiez vers la page Objectifs, et un entonnoir vers son entonnoir.
`search_docs` répond par la documentation plutôt que par des chiffres : chacun de ses résultats
porte donc son propre `link`, vers la section qu’il cite. Votre assistant peut proposer le lien
avec les chiffres, pour que vous puissiez les vérifier.

## Entrées communes {#common-inputs}

| Entrée | Signification |
| --- | --- |
| `projectId` | Un projet que vous voyez dans le compte du jeton, issu de `list_projects` |
| `range` | `"7"`, `"30"`, `"90"`, `"365"` ou `"all"` jours ; `"30"` si omis |
| `from`, `to` | Une période par son premier et son dernier jour, `YYYY-MM-DD`, utilisée à la place de `range` |
| `filters` | Une liste de `dimension:value`, comme `country:CA`. Dimensions : `country`, `region`, `browser`, `os`, `device`, `language`, `channel`, `source`, `medium`, `campaign`, `content`, `term`, `entry`, `referrer` |

## `list_projects` {#list-projects}

N’accepte rien. Renvoie votre rôle dans le compte du jeton et les projets que vous y voyez,
chacun avec `id`,
`name` et `kind` (`web`, `extension` ou `app`).

## `get_overview` {#get-overview}

Accepte `projectId`, `range` ou `from` et `to`, et `filters`. Renvoie les chiffres principaux :
visiteurs ou utilisateurs, événements, nouveaux visiteurs (installations, pour une extension),
désinstallations, visiteurs par jour, les événements les plus fréquents, les pays et les appareils.
Pour un site web, `visits` contient `current` et `previous` (visits, bounces, bounceRate,
averageSeconds, null là où rien n’a pu être compté) et `from`, le jour à partir duquel les visites
sont comptées quand il coupe la période.

## `get_breakdown` {#get-breakdown}

Accepte les entrées communes, `by` et, en option, `goalId`.

- `by` : `pages`, `entry_pages`, `channel`, `source`, `medium`, `campaign`, `content`, `term`,
  `referrer`, `screens`,
  `first_screens`, `country`, `region`, `browser`, `os`, `device`, `language` ou `version`.
  `region` a besoin d’un filtre `country:`. Les six premiers ne valent que pour les sites web, et
  `screens` et `first_screens` que pour les applications. Par `version`, la réponse nomme aussi la
  `newest` : la version vue en premier le plus tard.
- `goalId` : un objectif issu de `list_goals`, qui ajoute à chaque ligne ses conversions et son
  taux de conversion.

Renvoie chaque ligne avec ses visiteurs et ses visiteurs précédents, et le reste regroupé. Pour un
site web par `channel`, `source`, `medium`, `campaign`, `content`, `term`, `referrer` ou
`entry_pages`, chaque ligne a aussi
`visits` (visits, bounces, bounceRate, averageSeconds ; les trois derniers à null sous 5 visites),
avec `visitsFrom` à côté des lignes.

## `get_events` {#get-events}

Accepte les entrées communes. Renvoie chaque nom d’événement reçu sur la période, avec son nombre,
sa part et son nombre précédent.

## `get_goals` {#get-goals}

Accepte les entrées communes. Renvoie chaque objectif avec ses conversions, ses réalisations, son
taux de conversion et ses conversions précédentes. Un objectif encore en cours de comptage sur les
90 derniers jours le signale.

## `list_goals` {#list-goals}

Accepte `projectId`. Renvoie l’`id`, le `name` et la règle de chaque objectif : `kind` (`event` ou
`page`), `eventName`, `propertyKey`, `propertyValue` ou `path`.

## `list_funnels` {#list-funnels}

Accepte `projectId`. Renvoie l’`id`, le `name`, les `goalIds` dans l’ordre et la `window` de chaque
entonnoir.

## `get_funnel` {#get-funnel}

Accepte les entrées communes et `funnelId`. Renvoie les visiteurs de chaque étape : ceux qui l’ont
atteinte après l’étape précédente, dans la fenêtre de la première. Une étape atteinte par moins de
5 visiteurs est `withheld`, sans nombre. Les entonnoirs couvrent au plus les 90 derniers jours, et
la réponse dit depuis quand.

## `get_journeys` {#get-journeys}

Accepte les entrées communes, `mode` (`entry`, `after` ou `before`, `entry` par défaut), et pour
`after` et `before` une `step` (un chemin de page ou un nom d’événement) ou un `goalId`. En option,
`through`, les étapes choisies colonne par colonne pour restreindre celles qui suivent (une chaîne
vide saute une colonne), `pagesOnly` pour un site web, `screensOnly` pour une application, `depth`
(3 à 8 colonnes, 5 par défaut), `rows` (3 à 10 étapes par colonne avant Autres, 6 par défaut) et
`hide` (jusqu’à 20 étapes à retirer de chaque visite, pour que l’étape suivante remonte). Renvoie
les colonnes, chacune avec ses principales étapes, Autres et le nombre de visites qui s’y sont
terminées, et les passages entre colonnes. Une visite se termine après 30 minutes sans rien ; tout
ce qui est atteint par moins de 5 visites est `withheld`. Les parcours couvrent au plus les 90
derniers jours, et la réponse dit depuis quand.

## `get_retention` {#get-retention}

Accepte `projectId` et `filters`. Renvoie les cohortes hebdomadaires : parmi les visiteurs vus
pour la première fois chaque semaine, combien sont revenus chaque semaine ensuite.

## `create_project` {#create-project}

Nécessite un jeton autorisé à faire des modifications, et un membre Écriture ou Admin. Accepte
`name` (de 1 à 80 caractères) et `kind` (`web`, `extension` ou `app`). Renvoie l’`id`, le `name`,
le `kind`, la `writeKey` et le `createdAt` du nouveau projet, dans le compte du jeton. La clé
d’écriture est [publique par conception](/fr/guide/projects#the-write-key) : elle ne peut
qu’envoyer des événements. Voir [les projets](/fr/guide/projects).

## `create_goal` {#create-goal}

Nécessite un jeton autorisé à faire des modifications, et un membre Écriture ou
Admin. Accepte `projectId`, `name`, `kind` et la règle :

- un événement : `eventName`, et en option `propertyKey` et `propertyValue`, et pour le revenu
  `revenueKey` et `revenueCurrency`, comme `amount` et `USD` ;
- une page : `path`, comme `/thank-you`, ou `/recipes/*` pour chaque page en dessous.
- un écran, pour une application : `screen`, comme `Settings`, ou `Settings*` pour chaque écran
  dont le nom commence ainsi.

Renvoie le nouvel objectif. Il est compté à partir des 90 derniers jours d’événements. Voir
[les objectifs](/fr/guide/goals) pour des exemples.

## `update_goal` {#update-goal}

Comme `create_goal`, avec le `goalId` de l’objectif. Une nouvelle règle recommence l’historique de
l’objectif à partir des 90 derniers jours ; un nouveau nom seul le conserve.

## `create_funnel` {#create-funnel}

Nécessite un jeton autorisé à faire des modifications, et un membre Écriture ou
Admin. Accepte `projectId`, `name`, `goalIds` (de 2 à 8 objectifs différents, dans l’ordre) et
`window` (`1h`, `1d` ou `7d`). Renvoie le nouvel entonnoir. Un projet en a au plus 10. Voir
[les entonnoirs](/fr/guide/funnels).

## `update_funnel` {#update-funnel}

Comme `create_funnel`, avec le `funnelId` de l’entonnoir.

## `describe_project` {#describe-project}

Prend `projectId`. Renvoie les données dont dispose le projet, pour que vous puissiez les demander
par leur nom : le `name` du projet, son `kind`, le `firstDay` avec des données et `eventsHeldFrom`,
le jour à partir duquel les événements individuels sont conservés (les 90 derniers jours). Puis
chaque nom d’événement avec son `count` et le jour `lastSeen`, ainsi que les clés de propriétés
qu’il porte, chacune avec son `count` d’événements. Une clé n’est nommée que si au moins 5 visiteurs
différents l’ont envoyée sur cet événement ; `moreKeys` compte les autres, sans les nommer. Pour une propriété
personnalisée, les valeurs envoyées par au moins 5 visiteurs différents sont données avec leur
nombre, soit le nombre d’événements qui portaient la valeur (le seuil de 5 porte sur les visiteurs distincts) : les 20 plus courantes au plus, chacune coupée à 200 caractères, et `moreValues` indique
combien d’autres valeurs existent, sans les nommer. Un `null` JSON est une valeur comme une autre, nommée `null` seulement si 5 visiteurs différents l’ont envoyée. Une valeur envoyée par moins de 5 visiteurs
n’est jamais nommée ni comptée seule ; tant qu’une valeur d’une clé est retenue, le `count` de la clé est omis. Les propriétés réservées (celles qui commencent par `$`)
sont listées par leur clé seulement ; elles ne sont pas soumises au seuil des clés, donc une clé réservée est listée même si peu de visiteurs l’ont envoyée. Renvoie aussi la `rule` de chaque objectif, les `steps` et la
`window` de chaque entonnoir, ainsi que les valeurs de `by` et les `filters` qui s’appliquent au
type du projet, que `get_breakdown` peut utiliser.

## `search_docs` {#search-docs}

Accepte `query` (de 1 à 200 caractères) et, facultativement, `language` (`en`, `fr`, `es`, `pt`
ou `de`), qui est la langue de votre connexion si elle est omise. Cherche dans les guides et la
référence d’AnalyticsTrend comment installer, envoyer des événements, définir des objectifs et des
entonnoirs, et se connecter. Renvoie les 5 meilleures sections, chacune avec son `title`, son
`heading`, son `link` (vers ce titre, dans la documentation de cette langue) et son `text`. Quand
la langue en a moins de 5, l’anglais complète.

## `check_install` {#check-install}

Accepte `projectId` et `minutes` (de 1 à 60, 5 par défaut). Renvoie si un événement est arrivé
dans cette fenêtre, l’heure du plus récent, et chaque nom d’événement avec son nombre, rien de
plus : ni propriétés, ni identifiants. Un événement compte selon le moment où AnalyticsTrend l’a
reçu : l’horloge fautive d’un appareil ne le masque donc pas. Pensé pour vérifier un suivi que
vous venez d’ajouter. Quand rien n’est arrivé, `installGuide` renvoie au guide d’installation du
type de projet, dans votre langue.
