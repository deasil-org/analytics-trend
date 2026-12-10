---
description: Créer un projet, à quoi sert sa clé d’écriture, la renouveler, et supprimer un projet.
source: 7e13a3988c418966
---

# Projets et clés d’écriture

Un projet, c’est un site web, une extension de navigateur ou une application : une application
mobile, de bureau, serveur ou un jeu qui envoie des événements en HTTP. Chacun a sa propre clé
d’écriture, ses propres rapports et ses propres limites. Une extension et le site qui la vend
sont deux projets, généralement dans le même compte.

## Créer un projet {#creating-a-project}

Depuis **Projets**, choisissez **Nouveau projet**, donnez-lui un nom et indiquez s’il s’agit d’un
site web, d’une extension de navigateur ou d’une application. Ce choix décide des mots
qu’emploient les rapports, visiteurs pour un site web et utilisateurs pour les autres, et du
comptage ou non des installations et désinstallations : elles le sont pour une extension et une
application. Il faut le rôle Écriture.

Le projet s’ouvre sur son écran **Installation**, qui affiche la clé d’écriture et les étapes
d’installation pour ce type de projet. Tant que le premier événement n’est pas arrivé, la Vue
d’ensemble vous y renvoie.

## La clé d’écriture {#the-write-key}

La clé d’écriture, qui commence par `wk_`, est la façon dont le SDK indique à quel projet
appartient un événement. Elle est **publique par conception** : elle est livrée dans votre
extension ou votre page, où tout le monde peut la lire. Elle permet seulement à un navigateur
d’*envoyer* des événements à ce seul projet. Elle ne permet de rien relire, et n’ouvre rien dans
votre compte.

Copiez-la depuis **Installation** ou **Paramètres** dans l’`init` du SDK. Voir les guides
d’installation pour [Chrome](/fr/guide/install-chrome), [Firefox](/fr/guide/install-firefox),
[les sites web](/fr/guide/install-web) et [les applications](/fr/guide/install-app).

## Production, préproduction et développement {#production-staging-and-development}

Créez un projet par environnement : un projet de production et, à côté, un projet de
développement (ou de préproduction) dans le même compte. Les clics de test n’atteignent alors
jamais vos vrais chiffres, et chaque projet garde ses propres objectifs et son propre quota de
noms d’événements, si bien qu’une version de débogage qui invente des noms ne peut pas épuiser
celui de la production. Choisissez la clé d’écriture selon la configuration de build, pour
qu’une version de production ne puisse jamais envoyer qu’à la production :

- **iOS et macOS :** un fichier `.xcconfig` par configuration (`Debug.xcconfig`,
  `Release.xcconfig`), chacun avec sa propre clé, lue via `Info.plist` :

  ```
  // Debug.xcconfig
  ANALYTICSTREND_WRITE_KEY = wk_your_development_key
  ```

  ```swift
  let writeKey = Bundle.main.object(forInfoDictionaryKey: "AnalyticsTrendWriteKey") as! String
  ```

  avec `AnalyticsTrendWriteKey` défini à `$(ANALYTICSTREND_WRITE_KEY)` dans `Info.plist`.
- **Android :** un `buildConfigField` par type de build, avec `buildFeatures { buildConfig = true }` :

  ```kotlin
  buildTypes {
      debug { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_development_key\"") }
      release { buildConfigField("String", "ANALYTICSTREND_WRITE_KEY", "\"wk_your_production_key\"") }
  }
  ```

  puis `BuildConfig.ANALYTICSTREND_WRITE_KEY`.
- **Extensions, sites web et pages Tauri construits avec Vite** (WXT et CRXJS l’utilisent aussi) :
  `.env.development` et `.env.production` contiennent chacun `VITE_ANALYTICSTREND_WRITE_KEY`, lu
  comme `import.meta.env.VITE_ANALYTICSTREND_WRITE_KEY`. Plasmo fait de même avec des variables
  `PLASMO_PUBLIC_`.

Un canal bêta, c’est différent : ce sont de vrais utilisateurs sur une version à venir, alors
gardez-le en production et distinguez-le par sa version, comme `2.5.0-beta.1`. Voir
[Préversions](/fr/guide/versions#pre-releases).

## Limiter les sites qui peuvent envoyer des événements {#limit-which-sites-can-send-events}

Comme la clé d’écriture est publique, quelqu’un peut copier votre extrait sur son propre site,
et ses visiteurs comptent alors comme les vôtres. Chaque projet peut dresser la liste de qui a le
droit de lui envoyer des événements. Ouvrez les **Paramètres** du projet et remplissez
**Domaines autorisés**.

- **Un site web** liste des noms d’hôte, un par ligne. `example.com` autorise cet hôte, sur
  n’importe quel port et en http ou https. `*.example.com` autorise ses sous-domaines, mais pas
  `example.com` lui-même, alors listez les deux si vous utilisez les deux. `localhost` peut être
  listé pour les tests.
- **Une extension** liste ses identifiants : les 32 lettres de son adresse dans le Chrome Web
  Store ou dans Edge Add-ons. Une même extension a un identifiant différent dans chaque store,
  alors listez les deux.
- **Firefox et Safari** donnent à une extension une nouvelle adresse à chaque installation, si
  bien qu’aucun identifiant ne peut être listé pour eux. **Accepter les événements de Firefox et
  Safari** est activé par défaut. Cela laisse passer n’importe quelle extension Firefox ou Safari,
  pas seulement la vôtre.

Une liste vide accepte les événements de partout, et c’est ainsi que commence chaque projet. Les
événements venant d’ailleurs sont refusés et rien n’en est stocké. Le collecteur répond
`filtered: "origin"`, si bien que le SDK ne réessaie pas.

Les paramètres listent aussi d’où sont venus les événements au cours des 30 derniers jours,
combien ont été acceptés et combien refusés, avec un bouton **Autoriser** à côté de chacun. Quand
des événements arrivent de plus d’un domaine, ou sont refusés, la vue d’ensemble le signale.

**Ce que cela ne peut pas faire.** Cela empêche votre extrait d’être réutilisé sur le site de
quelqu’un d’autre, ainsi que le trafic parasite venant de copies de votre extension. Cela ne peut
pas arrêter quelqu’un qui envoie des événements depuis un script, car un script peut prétendre
venir de n’importe quel domaine.

**Envoyer depuis un serveur.** Une requête faite hors d’un navigateur ne porte aucune origine.
Dès qu’un projet a une liste, ces requêtes sont refusées, alors un projet qui reçoit aussi des
événements d’un serveur doit garder sa liste vide.

## Ouvrir une page après une désinstallation {#after-an-uninstall}

Un projet d’extension peut envoyer les gens quelque part quand ils retirent l’extension : une page
qui leur demande leur avis, ou quoi essayer à la place. Ouvrez les **Paramètres** du projet et
remplissez **Après une désinstallation** avec une adresse https.

Le lien de désinstallation que le SDK enregistre pointe vers AnalyticsTrend. Quand le navigateur
l’ouvre, AnalyticsTrend compte la désinstallation, puis envoie le navigateur vers votre page. Votre
page ne reçoit rien sur la personne : ni clé d’écriture, ni identifiant anonyme, ni référent.
Ajoutez vos propres paramètres `utm_` à l’adresse pour voir ces visites dans les rapports de
votre site.

Laissé vide, le navigateur ouvre une page blanche, comme avant. Choisir une page ne change pas la
façon dont les désinstallations sont comptées.

**Seulement pour qui autorise les données d’utilisation.** Quand quelqu’un a désactivé les
statistiques, ou que son navigateur envoie Global Privacy Control, le SDK efface le lien de
désinstallation : rien n’est compté, et aucune page ne s’ouvre.

## Renouveler la clé {#rotating-the-key}

Renouvelez la clé dans **Paramètres** si elle sert à envoyer n’importe quoi à votre projet. La
nouvelle clé fonctionne aussitôt et **l’ancienne cesse aussitôt d’être acceptée**, si bien que
chaque copie installée qui a encore l’ancienne clé se tait jusqu’à sa mise à jour. Pour une
extension, cela veut dire jusqu’à ce que vos utilisateurs installent une version avec la nouvelle
clé. C’est pourquoi l’écran vous demande de confirmer.

Renouveler la clé demande le rôle Écriture.

## Supprimer un projet {#deleting-a-project}

Dans **Paramètres**, un admin peut supprimer un projet en saisissant son nom. Ses événements, ses
totaux quotidiens et sa clé d’écriture partent avec lui. C’est irréversible.

## Combien de temps les données sont conservées {#how-long-data-is-kept}

Les événements individuels sont conservés 90 jours puis supprimés. Les totaux quotidiens et les
nombres d’utilisateurs actifs sont conservés indéfiniment, si bien que l’historique des rapports
survit une fois le détail expiré. La page des [limites](/fr/reference/limits) liste le reste.
