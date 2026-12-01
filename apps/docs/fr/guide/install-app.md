---
description: Envoyer des événements depuis une application mobile, de bureau, serveur ou de jeu par HTTP, sans SDK, et quoi répondre aux formulaires de confidentialité de l’App Store et de Google Play.
source: 18ecde0527135c30
---

# Installer dans une application

Une application mobile, de bureau, serveur ou de jeu n’a besoin d’aucun SDK. Elle envoie ses
événements au [collecteur](/fr/reference/collector-api) par HTTP, en un seul lot JSON, et ils
arrivent dans les mêmes rapports que ceux d’un site web ou d’une extension. Chaque plateforme
ci-dessous a un exemple exécutable qui fait les quatre mêmes choses, pour qu’on puisse les comparer
ligne à ligne : il lit la clé d’écriture, garde un identifiant anonyme aléatoire, envoie ses
événements en un seul lot et retente un envoi échoué avec les mêmes identifiants d’événement.

## 1. Créer un projet Application {#_1-create-an-app-project}

Depuis **Projets**, choisissez **Nouveau projet** puis **Une application**. Son écran
**Installation** affiche la clé d’écriture, et le code pour chaque langage ci-dessous avec la clé
déjà dedans. Un projet Application accepte les requêtes de partout, avec ou sans en-tête `Origin` :
sa clé d’écriture est son identifiant, et elle ne peut qu’[écrire](/fr/guide/projects#the-write-key).

## 2. Envoyer un lot {#_2-send-a-batch}

```json
{
  "writeKey": "wk_your_key_here",
  "client": "app",
  "clientVersion": "my-app-1.0.0",
  "appVersion": "2.4.0",
  "anonymousId": "5f0c6c0e-7f7e-4a51-9d0b-1f9f3c1b2a77",
  "os": "iOS",
  "deviceType": "mobile",
  "events": [
    { "id": "0b6f4c2e-7a1d-4f0e-9c8b-2d3e4f5a6b7c", "name": "app_opened", "ts": "2026-10-15T09:00:00.000Z" }
  ]
}
```

Envoyez-le en `POST` à `https://analyticstrend.com/v1/collect` avec `content-type: application/json`.

- **`client`** vaut toujours `"app"`.
- **`appVersion`** est la version de votre propre application, pour distinguer les versions dans
  [Versions](/fr/guide/versions).
- **`os`** et **`deviceType`** disent sur quoi tourne l’application, car le User-Agent d’une
  application native ne nomme ni l’un ni l’autre. `os` vaut `"iOS"`, `"Android"`, `"macOS"`,
  `"Windows"`, `"Linux"` ou `"ChromeOS"`, et `deviceType` vaut `"mobile"`, `"tablet"` ou
  `"desktop"`. Jamais une version ni un modèle. Une valeur hors de ces listes est ignorée, pas
  refusée. Une application dans une webview, comme une application Tauri, peut aussi les envoyer ;
  le User-Agent de la webview est utilisé en premier.
- **L’`id` de chaque événement** est créé une seule fois, quand l’événement se produit. Retentez une
  erreur réseau ou une `5xx` avec le même corps, pour que le collecteur stocke chaque événement une
  seule fois. Ne retentez pas une `4xx` : la renvoyer n’aiderait pas.

Les noms d’événements suivent les [règles de nommage](/fr/guide/naming), et chaque limite figure sur
la page des [limites](/fr/reference/limits).

## iOS et macOS {#ios-and-macos}

L’[exemple Swift](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-swift)
est un seul fichier à copier dans une application iOS ou macOS. Il n’utilise que `URLSession`,
garde l’identifiant anonyme dans un fichier (une application le garde dans `UserDefaults`), et
déclare `"iOS"` ou `"macOS"` à la compilation, un iPad comptant comme tablette. Envoyez depuis une
tâche d’arrière-plan pour que l’interface n’attende jamais le réseau.

## Android {#android}

L’[exemple Kotlin](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-kotlin)
utilise `HttpURLConnection`, qu’Android possède, si bien que sa classe `Analytics` fonctionne telle
quelle dans une application Android. Gardez l’identifiant anonyme dans `SharedPreferences`, et
envoyez hors du thread principal, par exemple depuis une coroutine sur `Dispatchers.IO` ou une tâche
`WorkManager`.

## Applications de bureau {#desktop-apps}

- **Tauri :** l’[exemple Tauri](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-tauri)
  envoie depuis le côté Rust de l’application. La page appelle une commande `track`, et
  l’identifiant anonyme vit dans le dossier de données de l’application.
- **Rust :** l’[exemple Rust](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-rust)
  est le même client seul, pour n’importe quelle application native.
- **.NET :** l’[exemple C#](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-dotnet)
  utilise `HttpClient`, pour une application WPF, WinUI ou .NET MAUI.

## Serveurs {#servers}

Les exemples [Node](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-node)
et [Python](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-python)
envoient depuis un serveur, avec la seule bibliothèque standard. Un serveur envoie
`"location": false`, car son adresse n’est pas celle de son utilisateur, et n’envoie ni `os` ni
`deviceType`, car son système n’est pas non plus celui de son utilisateur. Quand il agit pour l’un
des utilisateurs de votre application, il envoie l’identifiant anonyme de cet utilisateur, pour que
l’événement rejoigne le reste de son activité.

## Jeux {#games}

L’[exemple C#](https://github.com/deasil-org/analytics-trend-integrations/tree/main/examples/app-dotnet)
se transpose à Unity : gardez l’identifiant anonyme dans `PlayerPrefs` et envoyez avec
`UnityWebRequest`. Le lot est le même.

## L’identifiant anonyme {#the-anonymous-id}

L’identifiant anonyme est ce qui permet à AnalyticsTrend de compter les personnes : créez-le une
fois, au hasard (un UUID), gardez-le, et envoyez le même à chaque fois. N’utilisez jamais une
adresse e-mail, un identifiant de compte, l’identifiant publicitaire (l’IDFA sur iOS, l’identifiant
publicitaire sur Android), `identifierForVendor` ou l’Android ID. Chacun d’eux ferait de vos
données des données personnelles, et pourrait être recoupé avec d’autres données comme une valeur
aléatoire ne le peut pas.

## Écrans {#screens}

Quand un écran apparaît, envoyez un événement `screen_view` avec le nom de l’écran comme `$screen` :

```json
{ "id": "…", "name": "screen_view", "ts": "2026-10-17T09:00:02.000Z", "props": { "$screen": "Note editor" } }
```

Envoyez-le là où l’écran s’affiche : depuis le `onAppear` d’une vue SwiftUI, le `onResume` d’une
activité Android ou une destination Compose, une fenêtre ou une route de bureau, ou le chargement
d’une scène de jeu. Chaque exemple ci-dessus a une fonction `screen()` qui le fait.

Nommez chaque écran comme vous le feriez auprès d’un collègue, du même nom chaque fois qu’il
apparaît : `Notes`, `Note editor`, `Settings › Account`. Le nom est conservé tel qu’envoyé, jusqu’à
128 caractères, si bien que `NoteEditor` et `Note editor` sont deux écrans. Ne mettez **jamais** le
nom d’une personne, le titre d’une note, une adresse e-mail ou un identifiant dans le nom d’un
écran : il serait conservé avec vos statistiques.

Votre application a alors des [Écrans](/fr/guide/reports#screens) là où un site web a des Pages,
avec **Écrans**, les plus vus, et **Premiers écrans**, l’écran sur lequel la journée de chaque
utilisateur a commencé. Un écran peut être un [objectif](/fr/guide/goals#the-kinds), et les
[Parcours](/fr/guide/journeys) peuvent n’afficher que les écrans. Un serveur n’a pas d’écrans, il
n’en envoie donc aucun.

## Désinstallations {#uninstalls}

Le premier événement d’un utilisateur est son installation, affichée dans la Vue d’ensemble comme
**Installations (premières ouvertures)**. Une désinstallation est comptée quand votre application
envoie un événement `uninstall`. Un programme de désinstallation de bureau peut en envoyer un avant
de supprimer l’application ; une application mobile est supprimée sans rien exécuter, donc les
applications iOS et Android n’en envoient jamais.

## Production, préproduction et développement {#production-staging-and-development}

Envoyez les builds de développement et de préproduction à un projet à part, pour que les essais ne
comptent jamais comme des utilisateurs. Choisissez la clé d’écriture selon la configuration de
build :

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

Plus de détails dans [Projets](/fr/guide/projects#production-staging-and-development). Les
bêta-testeurs sont de vrais utilisateurs : gardez-les en production, avec une préversion comme
`2.5.0-beta.1`.

## Confidentialité sur l’App Store et Google Play {#app-store-and-google-play-privacy}

Ce qu’AnalyticsTrend collecte, pour les formulaires de confidentialité des stores. Vos propres
événements peuvent collecter davantage : répondez aussi pour ceux-là.

**Les App Privacy details d’Apple :**

- **Identifiers: Device ID**, pour l’identifiant anonyme aléatoire. Non lié à l’identité de
  l’utilisateur, et non utilisé pour le pistage.
- **Usage Data: Product Interaction**, pour les événements que vous envoyez. Non lié à l’identité
  de l’utilisateur, et non utilisé pour le pistage.
- **Location: Coarse Location**, seulement si vous laissez la localisation activée. Omettez-le quand
  chaque lot envoie `"location": false`.
- La finalité de chacun est **Analytics**.

**Le formulaire Data safety de Google Play :**

- **App activity: App interactions**, pour les événements que vous envoyez.
- **Device or other IDs**, pour l’identifiant anonyme aléatoire.
- **Location: Approximate location**, seulement si vous laissez la localisation activée.
- Chacun est collecté, non partagé, pour **Analytics**, et chiffré en transit. Aucun n’est lié à
  l’identité de l’utilisateur.

## Vérifier {#verify-it}

Lancez votre application, puis regardez l’écran Événements de votre tableau de bord. Pour essayer
un lot sans projet, le dépôt d’exemples contient un faux collecteur qui vérifie chaque lot avec les
règles du collecteur lui-même.
