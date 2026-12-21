---
description: "Ajouter AnalyticsTrend à WordPress avec l’extension : le script se charge depuis votre propre site, ne dépose aucun cookie et compte chaque page publique."
source: f49109eb83070557
---

# Installer sur WordPress

L’extension AnalyticsTrend ajoute le script à chaque page publique de votre site WordPress. Le
script est livré dans l’extension et se charge depuis votre propre site : les navigateurs de vos
visiteurs ne récupèrent rien chez personne d’autre, et il ne dépose aucun cookie. Il vous faut la
clé d’écriture de votre projet, sur sa page d’installation dans AnalyticsTrend.

## Installer {#install}

**Depuis le répertoire d’extensions.** Dans WordPress, allez dans **Extensions → Ajouter une
extension**, cherchez AnalyticsTrend, puis choisissez **Installer maintenant** et **Activer**.
WordPress cherche dans le [répertoire d’extensions de WordPress.org](https://wordpress.org/plugins/).

**À la main.** Si la recherche ne la trouve pas, téléchargez le zip de l’extension depuis la
[dernière version](https://github.com/deasil-org/analytics-trend-integrations/releases/latest)
sur GitHub. Dans WordPress, allez dans **Extensions → Ajouter une extension → Téléverser une
extension**, choisissez le fichier, puis **Installer maintenant** et **Activer**.

Allez ensuite dans **Réglages → AnalyticsTrend**, collez votre clé d’écriture et enregistrez.
Tant qu’aucune clé n’est enregistrée, l’extension n’ajoute rien.

La même page propose un autre choix : **Compter les clics sur les liens vers d’autres sites, et
les téléchargements de fichiers**, désactivé tant que vous ne l’activez pas. Il envoie
`outbound_click` avec le nom de l’autre site et `file_download` avec le nom du fichier ; voir
[les événements de liens](/fr/reference/web-sdk#link-events), et dites-le là où votre site décrit
ce qu’il mesure.

## Vous exclure {#leave-yourself-out}

**Ne pas compter les administrateurs et éditeurs connectés** est activé dès le départ : vos
propres visites pendant que vous êtes connecté à WordPress ne sont pas comptées. C’est aussi
pourquoi vous vérifiez depuis une fenêtre privée.

Un navigateur qui envoie Global Privacy Control n’est jamais compté, connecté ou non ; voir
[l’option](/fr/reference/web-sdk#global-privacy-control).

## Envoyer un événement {#send-an-event}

Le script donne à chaque page `window.analyticsTrend`. Pour compter quelque chose que fait la
page, par exemple l’envoi d’un formulaire de newsletter, ajoutez un bloc **HTML personnalisé** à
cette page :

```html
<script>
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector("#newsletter")?.addEventListener("submit", () => {
      window.analyticsTrend?.track("newsletter_join");
    });
  });
</script>
```

Donnez au formulaire l’id `newsletter` dans **Avancé → Ancre HTML** de son bloc, ou changez le
sélecteur pour qu’il lui corresponde. Créez ensuite un [objectif](/fr/guide/goals) sur
`newsletter_join`. Les noms d’événements sont des mots en minuscules reliés par des tirets bas ;
voir [le nommage](/fr/guide/naming).

## Vérifier {#check-it-works}

Ouvrez votre site dans une fenêtre privée, puis la page d’installation de votre projet dans
AnalyticsTrend : dès que la page vue arrive, l’étape d’installation indique qu’elle reçoit des
événements. L’extension ne contacte jamais AnalyticsTrend depuis votre serveur : c’est donc là
qu’il faut vérifier.

Une extension de cache ou d’optimisation qui combine les scripts peut casser la balise. Si rien
n’arrive, excluez-en le script d’AnalyticsTrend.

## Mettre à jour {#update}

Chaque version de l’extension contient le script actuel. Elle se met à jour comme toute
extension, depuis **Extensions** ou par les mises à jour automatiques de WordPress. Une copie
installée à la main se met à jour de la même façon une fois l’extension listée dans le
répertoire ; d’ici là, téléversez le zip plus récent et choisissez **Remplacer la version actuelle
par la version téléversée**.

## Retirer {#remove}

Allez dans **Extensions**, choisissez **Désactiver** sous AnalyticsTrend, puis **Supprimer**. La
supprimer retire aussi ses réglages. Il ne reste rien dans vos pages.

L’extension propose un paragraphe pour votre politique de confidentialité dans le guide de
politique de confidentialité de WordPress (**Réglages → Confidentialité**). Si vous l’avez
utilisé, retirez-le aussi de votre politique.
