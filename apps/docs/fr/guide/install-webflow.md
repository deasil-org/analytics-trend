---
source: a8d02e8e3e71c25f
---

# Installer sur Webflow

Webflow n’exécute du code personnalisé qu’avec un forfait de site payant ou un forfait d’espace
de travail payant, par l’app comme à la main. Avec un forfait gratuit, aucune des deux voies ne fonctionne. Il vous
faut la clé d’écriture de votre projet, sur sa page d’installation dans AnalyticsTrend.

## Installer {#install}

**Avec l’app AnalyticsTrend.** Dans Webflow, ouvrez le panneau **Apps**, trouvez AnalyticsTrend
dans la Marketplace et installez-la. Choisissez le site où l’ajouter et autorisez l’accès.
Webflow vous envoie ensuite sur AnalyticsTrend :

1. Collez votre clé d’écriture et choisissez **Ajouter à chaque page**. Le script va dans le
   head de chaque page du site.
2. Publiez votre site. Le code personnalisé ne s’exécute que sur le site publié, et l’app ne
   publie jamais à votre place : rien d’autre de ce que vous avez en brouillon ne part en ligne.

AnalyticsTrend n’a pas besoin de compte pour cela. L’accès que Webflow donne à l’app n’est
conservé que jusqu’à l’ajout du script, et une heure au plus, puis il est supprimé. C’est pourquoi
modifier ou retirer le script plus tard repart de l’app.

**À la main.** Si la Marketplace ne trouve pas l’app, allez dans **Site settings → Custom
code**, collez ceci dans **Head code** avec votre propre clé, enregistrez et publiez :

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.9.0/dist/script.js"
  integrity="sha384-IHJD1pTVx0egmy3kUmvYCynQK4QwU/095nmWv4UZrnroN07OF0hnlRNk2ITpEE74"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

La page d’installation de votre projet donne la même balise avec la clé déjà remplie. Ce que
signifie le chargement depuis jsDelivr, et comment héberger le fichier vous-même, se trouve dans
le [guide pour les sites web](/fr/guide/install-web#without-a-build-step).

## Compter les clics sur les liens et les téléchargements {#count-link-clicks-and-downloads}

Sur la page de l’app, sous la clé, **Compter les clics vers d’autres sites et les
téléchargements de fichiers** est désactivé tant que vous ne le cochez pas. Il envoie
`outbound_click` avec le nom de l’autre site et `file_download` avec le nom du fichier ; voir
[les événements de liens](/fr/reference/web-sdk#link-events), et dites-le là où votre site décrit
ce qu’il mesure. Pour l’activer ou le désactiver plus tard, ouvrez de nouveau l’app, choisissez
**Modifier**, cochez-le ou décochez-le, ajoutez, puis publiez.

Une balise ajoutée à la main les active avec `data-outbound-links="true"` et
`data-file-downloads="true"`.

## Vous exclure {#leave-yourself-out}

Le Designer et son aperçu n’exécutent pas le code personnalisé : votre travail d’édition n’est
jamais compté. Votre adresse `webflow.io`, elle, l’exécute une fois publiée : pour l’exclure,
n’indiquez que votre propre domaine dans le projet ; voir
[Limiter les sites qui peuvent envoyer des événements](/fr/guide/projects#limit-which-sites-can-send-events).

Un navigateur qui envoie Global Privacy Control n’est jamais compté non plus ; voir
[l’option](/fr/reference/web-sdk#global-privacy-control).

## Envoyer un événement {#send-an-event}

Le script donne à chaque page `window.analyticsTrend`. Pour compter un clic sur un bouton,
donnez au bouton un ID dans ses **Element settings**, comme `signup-button`, puis ajoutez ceci au
code **Before `</body>` tag** des réglages de la page :

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("signup-button")?.addEventListener("click", () => {
      window.analyticsTrend?.track("signup_click");
    });
  });
</script>
```

Créez ensuite un [objectif](/fr/guide/goals) sur `signup_click`. Les noms d’événements sont des
mots en minuscules reliés par des tirets bas ; voir [le nommage](/fr/guide/naming).

## Vérifier {#check-it-works}

Ouvrez votre site publié dans une fenêtre privée, puis la page d’installation de votre projet
dans AnalyticsTrend : dès que la page vue arrive, l’étape d’installation indique qu’elle reçoit
des événements. Rien n’arrive tant que le site n’est pas publié.

## Mettre à jour {#update}

Pour changer la clé, ou passer le script à la version actuelle, ouvrez de nouveau l’app
AnalyticsTrend depuis le panneau **Apps** de votre site et autorisez l’accès. La page montre la
clé que porte le script, avec **Modifier** et **Retirer**. Choisissez **Modifier**, collez la clé
et ajoutez-la, puis publiez.

Une balise ajoutée à la main se met à jour en la remplaçant par celle du
[guide pour les sites web](/fr/guide/install-web#without-a-build-step), puis en publiant.

## Retirer {#remove}

Ouvrez de nouveau l’app AnalyticsTrend depuis le panneau **Apps** de votre site, autorisez
l’accès et choisissez **Retirer**, puis publiez. Le reste de votre code personnalisé
ne change pas.

Faites-le avant de désinstaller l’app dans Webflow, pour que le script ne reste pas dans vos pages
sans elle. Une balise ajoutée à la main se retire en la supprimant de **Head code** et en
publiant.
