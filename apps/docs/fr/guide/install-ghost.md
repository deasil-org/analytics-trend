---
description: "Ajouter AnalyticsTrend à un site Ghost par Code injection : collez la balise script avec votre clé d’écriture dans l’en-tête du site pour compter chaque page."
source: 608b10c28c89c22f
---

# Installer sur Ghost

Ghost ajoute la balise AnalyticsTrend à chaque page de votre site par l’injection de code. Il
vous faut la clé d’écriture de votre projet, sur sa page d’installation dans AnalyticsTrend.

## Installer {#install}

Dans Ghost Admin, allez dans **Settings → Code injection**, collez ceci dans **Site header** avec
votre propre clé et enregistrez :

```html
<script
  src="https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js"
  integrity="sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i"
  crossorigin="anonymous"
  data-write-key="wk_your_key_here"
  defer
></script>
```

La page d’installation de votre projet donne la même balise avec la clé déjà remplie. Elle compte
chaque page, articles et pages confondus. Ce que signifie le chargement depuis jsDelivr, et
comment héberger le fichier vous-même, se trouve dans le
[guide pour les sites web](/fr/guide/install-web#without-a-build-step).

## Vous exclure {#leave-yourself-out}

Ghost Admin est une app à part : y travailler n’est jamais compté. Vos propres visites du site le
sont, sauf si votre navigateur envoie Global Privacy Control ; voir
[l’option](/fr/reference/web-sdk#global-privacy-control). Une copie de préproduction du site est
exclue en n’indiquant que votre vrai domaine dans le projet ; voir
[Limiter les sites qui peuvent envoyer des événements](/fr/guide/projects#limit-which-sites-can-send-events).

## Envoyer un événement {#send-an-event}

Quand quelqu’un s’inscrit comme membre, Ghost lui envoie un lien par e-mail, et une fois ce lien
suivi, Ghost le ramène sur votre site avec `?action=signup&success=true` dans l’adresse. Cela vaut
pour l’inscription de Portal comme pour un formulaire d’inscription de votre thème : cela compte
les membres qui ont vraiment rejoint le site. Ajoutez ceci à **Site footer** dans
**Settings → Code injection** :

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    const query = new URLSearchParams(location.search);
    if (query.get("action") === "signup" && query.get("success") === "true") {
      window.analyticsTrend?.track("member_signup");
    }
  });
</script>
```

Créez ensuite un [objectif](/fr/guide/goals) sur `member_signup`. Les membres qui se reconnectent
reviennent avec `action=signin` : ils ne sont pas comptés comme nouveaux.

## Vérifier {#check-it-works}

Ouvrez votre site dans une fenêtre privée, puis la page d’installation de votre projet dans
AnalyticsTrend : dès que la page vue arrive, l’étape d’installation indique qu’elle reçoit des
événements.

## Mettre à jour {#update}

La page d’installation de votre projet donne toujours la balise actuelle. Pour y passer,
remplacez par elle la balise de **Site header** et enregistrez.

## Retirer {#remove}

Supprimez la balise de **Site header**, et le script d’inscription de **Site footer** si vous
l’avez ajouté, puis enregistrez. Il ne reste rien dans vos pages.
