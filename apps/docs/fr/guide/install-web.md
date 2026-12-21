---
description: "Ajouter AnalyticsTrend à un site web avec le SDK web depuis npm ou une seule balise script, et compter les pages vues, les liens, les formulaires et vos propres événements."
source: 35668721e250bf0c
---

# Installer sur un site web

Pour un site ordinaire : la page d’accueil de votre extension, votre documentation, votre site
marketing. Si vous instrumentez une extension, suivez plutôt le guide [Chrome](/fr/guide/install-chrome)
ou [Firefox](/fr/guide/install-firefox).

Le SDK est léger : environ 4 Ko compressé avec gzip en balise script, et moins de 4 Ko avec
`init` et `track` intégrés depuis npm.

## 1. Installer le paquet {#_1-install-the-package}

```bash
npm install @analyticstrend/web
```

## 2. Initialiser une seule fois {#_2-initialise-once}

```js
import { init } from "@analyticstrend/web";

const analytics = init({ writeKey: "wk_your_key_here", pageViews: "history" });
```

`pageViews: "history"` envoie une page vue tout de suite et à chaque changement de chemin, si bien
qu’un site qui gère ses routes côté client compte aussi chaque page. Si vous envoyez déjà
`page_view` vous-même, omettez-le ; voir [applications monopages](#single-page-applications).

`init` enregistre ses propres gestionnaires pour `pagehide` et pour le passage de l’onglet en
arrière-plan, si bien que les événements en file sont envoyés quand quelqu’un s’en va. Il envoie
aussi, dès son démarrage, tout ce qui reste d’une visite précédente.

C’est toute l’intégration. Les sources de trafic et les chemins des pages sont enregistrés pour
vous : voir [ce qui est capturé automatiquement](/fr/reference/web-sdk#what-is-captured-automatically),
et `init({ autoCapture: false })` si vous préférez qu’ils ne le soient pas. Les navigateurs qui
envoient Global Privacy Control ne sont pas comptés ; voir
[l’option](/fr/reference/web-sdk#global-privacy-control).

## Sans étape de build {#without-a-build-step}

Sur WordPress, Google Tag Manager, Webflow ou Ghost, suivez le guide de la plateforme :
[WordPress](/fr/guide/install-wordpress), [Google Tag Manager](/fr/guide/install-gtm),
[Webflow](/fr/guide/install-webflow) ou [Ghost](/fr/guide/install-ghost). Pour Squarespace, ou
tout autre site où vous ne pouvez pas lancer `npm install`, ajoutez une seule balise à chaque
page, dans le `<head>` :

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js"
  integrity="sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

Elle envoie une page vue au chargement de la page et à chaque changement de chemin, applications
monopages comprises, et donne à la page `window.analyticsTrend` pour suivre ses propres événements,
comme `window.analyticsTrend.track("signup")`. Les autres options sont des attributs data, parmi
lesquelles les clics sur les liens et les téléchargements ; voir
[la balise script](/fr/reference/web-sdk#the-script-tag).

La version dans l’adresse est exacte à dessein. Une version publiée ne peut jamais changer, et la
valeur `integrity` fait refuser au navigateur tout autre fichier que celui-ci, exactement. unpkg
sert le même chemin en secours : `https://unpkg.com/@analyticstrend/web@0.10.0/dist/script.js`.

**Ce que voit jsDelivr.** Charger le fichier depuis jsDelivr signifie que le navigateur de chaque
visiteur le demande à jsDelivr, qui voit donc cette requête comme n’importe quel CDN la verrait. Si
cela compte pour votre site, hébergez le fichier vous-même.

**L’héberger vous-même.** Téléchargez le fichier depuis l’adresse ci-dessus, servez-le depuis votre
propre site, changez `src` pour pointer vers votre copie, et gardez la valeur `integrity`. Plus
rien ne se charge alors depuis chez quelqu’un d’autre.

**Votre Content Security Policy**, si votre site en envoie une, a besoin de `script-src
https://cdn.jsdelivr.net` (ou de votre propre origine, si vous hébergez le fichier) et de
`connect-src https://analyticstrend.com`.

**Pas pour les extensions.** Manifest V3 interdit le code distant, et une balise script est du code
distant. Installez plutôt le paquet ; voir les guides [Chrome](/fr/guide/install-chrome) et
[Firefox](/fr/guide/install-firefox).

## Applications monopages {#single-page-applications}

`init` s’exécute une fois par chargement de document. Si votre site gère ses routes côté client
(React Router, Vue Router, SvelteKit, tout ce qui change l’URL sans recharger toute la page), alors
passer d’une page à l’autre ne déclenche absolument rien sauf si vous le demandez, et vos chiffres
de pages vues ne compteront que les premiers chargements.

La solution la plus simple est `init({ writeKey, pageViews: "history" })`, comme à l’étape 2 : le
SDK envoie alors une page vue à chaque changement de chemin. La balise script le fait par défaut.

Ou suivez-le vous-même au changement de route, et omettez `pageViews`. (Avec les deux, rien ne
compte deux fois : une page vue pour la page qui vient d’être comptée n’est pas renvoyée.)

```js
// React Router
import { useLocation } from "react-router";

useEffect(() => {
  analytics.track("page_view");
}, [location.pathname]);
```

C’est de loin la façon la plus courante dont une intégration web finit discrètement fausse, parce
que les chiffres ont l’air plausibles. Ils comptent simplement quelque chose de plus étroit que ce
que vous croyez.

Vous n’avez pas besoin de passer le chemin vous-même. Le SDK le lit au moment où vous appelez
`track`, ce qui lui permet aussi d’enregistrer la page *d’où* vous venez et de construire le
rapport de flux.

## Un stockage qui refuse de fonctionner {#storage-that-refuses-to-work}

La navigation privée de Safari, un cadre tiers bloqué et un site qui dépasse son quota de stockage
font tous lever une erreur au stockage du navigateur. Le SDK se rabat alors sur une file en mémoire
plutôt que d’échouer : les événements sont toujours envoyés pendant cette visite, ils ne survivent
simplement pas à un rechargement. Votre page n’est jamais mise en panne par notre script.

## Limiter les sites qui peuvent envoyer des événements {#limit-which-sites-can-send-events}

Une fois que tout fonctionne, vous pouvez lister les domaines autorisés à envoyer des événements à
ce projet, pour qu’une copie de votre extrait sur le site de quelqu’un d’autre ne compte pas. Voir
[Limiter les sites qui peuvent envoyer des événements](/fr/guide/projects#limit-which-sites-can-send-events).

## Vérifier {#verify-it}

Chargez une page, puis regardez l’écran Événements de votre tableau de bord.
