---
description: "Ajouter AnalyticsTrend à un site Webflow avec l’app AnalyticsTrend : collez votre clé d’écriture, le script est ajouté à chaque page et retiré quand vous l’enlevez."
source: f2101b1afc5c8bcd
---

# Installer sur Webflow

L’app AnalyticsTrend ajoute le script à chaque page d’un site Webflow, et l’en retire quand vous
le retirez ou que vous désinstallez l’app. Webflow n’exécute le code personnalisé d’une app
qu’avec un forfait de site payant ou un forfait d’espace de travail payant ; avec un forfait
gratuit, l’app ne peut pas l’ajouter. Il vous faut la clé d’écriture de votre projet, sur sa page
d’installation dans AnalyticsTrend.

## Installer {#install}

Dans Webflow, ouvrez le panneau **Apps**, trouvez AnalyticsTrend dans la Marketplace et
installez-la. Choisissez le site où l’ajouter et autorisez l’accès. Webflow vous envoie ensuite
sur AnalyticsTrend :

1. Collez votre clé d’écriture et choisissez **Ajouter à chaque page**. Le script va dans le
   head de chaque page du site.
2. Publiez votre site. Le code personnalisé ne s’exécute que sur le site publié, et l’app ne
   publie jamais à votre place : rien d’autre de ce que vous avez en brouillon ne part en ligne.

AnalyticsTrend n’a pas besoin de compte pour cela. L’accès que Webflow donne à l’app est conservé
chiffré tant que le script est sur votre site, et ne sert que lorsque vous rouvrez l’app pour le
modifier ou le retirer. Il est supprimé quand vous choisissez **Retirer**, et dès que Webflow y
met fin, quand vous désinstallez l’app ou révoquez son accès.

## Compter les clics sur les liens et les téléchargements {#count-link-clicks-and-downloads}

Sur la page de l’app, sous la clé, **Compter les clics vers d’autres sites et les
téléchargements de fichiers** est désactivé tant que vous ne le cochez pas. Il envoie
`outbound_click` avec le nom de l’autre site et `file_download` avec le nom du fichier ; voir
[les événements de liens](/fr/reference/web-sdk#link-events), et dites-le là où votre site décrit
ce qu’il mesure. Pour l’activer ou le désactiver plus tard, ouvrez de nouveau l’app, choisissez
**Modifier**, cochez-le ou décochez-le, ajoutez, puis publiez.

## Vous exclure {#leave-yourself-out}

Le Designer et son aperçu n’exécutent pas le code personnalisé : votre travail d’édition n’est
jamais compté. Votre adresse `webflow.io`, elle, l’exécute une fois publiée : pour l’exclure,
n’indiquez que votre propre domaine dans le projet ; voir
[Limiter les sites qui peuvent envoyer des événements](/fr/guide/projects#limit-which-sites-can-send-events).

Un navigateur qui envoie Global Privacy Control n’est jamais compté non plus ; voir
[l’option](/fr/reference/web-sdk#global-privacy-control).

## Compter une inscription {#send-an-event}

Chaque page vue est comptée : une page qu’on n’atteint qu’après une action compte donc cette
action, sans code à ajouter. Pour compter les inscriptions d’un formulaire, ouvrez ses réglages
dans le Designer, donnez à son **Redirect URL** une page comme `/merci`, puis publiez. Dans
AnalyticsTrend, créez un [objectif](/fr/guide/goals) qui compte **Une page**, `/merci`.

Avec les clics sur les liens et les téléchargements cochés, un objectif peut aussi compter
`file_download` ou `outbound_click`, comme les téléchargements de votre grille tarifaire.

## Vérifier {#check-it-works}

Ouvrez votre site publié dans une fenêtre privée, puis la page d’installation de votre projet
dans AnalyticsTrend : dès que la page vue arrive, l’étape d’installation indique qu’elle reçoit
des événements. Rien n’arrive tant que le site n’est pas publié.

## Mettre à jour {#update}

Pour changer la clé, ou passer le script à la version actuelle, ouvrez l’app AnalyticsTrend
depuis le panneau **Apps** de votre site. La page montre la clé que porte le script, avec
**Modifier** et **Retirer**. Choisissez **Modifier**, collez la clé et ajoutez-la, puis publiez.

## Retirer {#remove}

Ouvrez l’app AnalyticsTrend depuis le panneau **Apps** de votre site et choisissez **Retirer**,
puis publiez. Le reste de votre code personnalisé ne change pas, et AnalyticsTrend supprime
l’accès que Webflow lui a donné.

Désinstaller l’app dans Webflow retire aussi le script, à la prochaine publication.
