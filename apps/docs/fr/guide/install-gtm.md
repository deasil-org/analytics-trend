---
description: "Ajouter AnalyticsTrend avec Google Tag Manager : ajouter le modèle de balise depuis la galerie, compter les pages vues et envoyer des événements comme les inscriptions."
source: e4dc1f266b0f907b
---

# Installer avec Google Tag Manager

Le modèle de balise AnalyticsTrend ajoute AnalyticsTrend à chaque page où se trouve votre
conteneur Tag Manager. Une balise compte les pages vues, navigation monopage comprise ; une
autre envoie un événement, comme une inscription. Il vous faut la clé d’écriture de votre projet,
sur sa page d’installation dans AnalyticsTrend.

## Installer {#install}

**Depuis la galerie.** Dans Tag Manager, allez dans **Modèles → Modèles de balises → Rechercher
dans la galerie**, cherchez AnalyticsTrend dans la Community Template Gallery et choisissez
**Ajouter à l’espace de travail**.

**À la main.** Si la galerie ne le trouve pas, téléchargez
[template.tpl](https://github.com/deasil-org/analytics-trend-gtm/blob/main/template.tpl) depuis
son [dépôt](https://github.com/deasil-org/analytics-trend-gtm). Dans Tag Manager, allez dans
**Modèles → Modèles de balises → Nouveau**, ouvrez le menu **⋮**, choisissez **Importer**,
sélectionnez le fichier et enregistrez.

Ajoutez ensuite la balise qui compte les pages vues :

1. Allez dans **Balises → Nouvelle**, choisissez **Configuration de la balise** et prenez
   **AnalyticsTrend**.
2. Laissez **What this tag does** sur **Count page views** et collez votre clé d’écriture.
3. Réglez le déclencheur sur **Initialisation - Toutes les pages**. Déclenchez-la une fois par
   page : le script compte lui-même chaque page où va le visiteur, il n’a donc besoin d’aucun
   déclencheur de modification de l’historique.
4. Enregistrez, puis **Envoyez** le conteneur pour le publier.

**Count clicks on links to other sites** et **Count file downloads** restent désactivés tant que
vous ne les activez pas. Ils envoient `outbound_click` avec le nom de l’autre site et
`file_download` avec le nom du fichier ; voir [les événements de liens](/fr/reference/web-sdk#link-events),
et dites-le là où votre site décrit ce qu’il mesure. Le modèle est en anglais, comme tous les
modèles Tag Manager.

Le modèle charge le script depuis jsDelivr, à une version figée, et Tag Manager ne lui permet
aucune autre adresse. Tag Manager ne peut pas ajouter d’attributs à un script qu’il charge : le
modèle passe donc ses options au script par une variable globale de la page ; voir
[les options depuis une variable globale](/fr/reference/web-sdk#options-from-a-page-global).

### Consentement {#consent}

AnalyticsTrend ne dépose aucun cookie et ignore les navigateurs qui envoient Global Privacy
Control : le modèle ne demande donc aucun consentement à lui. Si votre site attend un
consentement avant toute mesure d’audience, ouvrez **Paramètres avancés → Paramètres de
consentement** (Consent Settings) de la balise, choisissez **Exiger un consentement
supplémentaire pour que la balise se déclenche** et ajoutez `analytics_storage`. Les deux
balises l’attendent alors.

## Vous exclure {#leave-yourself-out}

Un navigateur qui envoie Global Privacy Control n’est jamais compté ; voir
[l’option](/fr/reference/web-sdk#global-privacy-control). Pour exclure aussi un site de test ou
de préproduction, ajoutez une exception à la balise : un déclencheur sur **Page Hostname** qui
lui correspond. Ou n’indiquez que votre vrai domaine dans le projet ; voir
[Limiter les sites qui peuvent envoyer des événements](/fr/guide/projects#limit-which-sites-can-send-events).

## Envoyer un événement {#send-an-event}

Ajoutez une deuxième balise AnalyticsTrend et réglez **What this tag does** sur **Send an
event** :

1. Donnez-lui un **Event name**, comme `signup` : des mots en minuscules reliés par des tirets
   bas ; voir [le nommage](/fr/guide/naming).
2. Ajoutez des **Event properties** si vous en avez besoin, comme `plan` avec `free`. N’y mettez
   jamais le nom d’une personne, son adresse e-mail ni rien d’autre qui l’identifie.
3. Réglez son déclencheur sur ce que vous voulez compter, comme un déclencheur **Envoi de
   formulaire** ou un **Événement personnalisé** que votre site pousse dans la couche de données.

Un événement déclenché avant que la balise des pages vues ait chargé le script l’attend : l’ordre
des balises n’a pas d’importance. Créez ensuite un [objectif](/fr/guide/goals) sur l’événement.

## Vérifier {#check-it-works}

Choisissez **Prévisualiser** dans Tag Manager et ouvrez votre site : la balise AnalyticsTrend
apparaît sous **Balises déclenchées**. Ouvrez ensuite la page d’installation de votre projet
dans AnalyticsTrend : dès que la page vue arrive, l’étape d’installation indique qu’elle reçoit
des événements. Les visites en prévisualisation sont comptées comme les autres.

## Mettre à jour {#update}

Quand la galerie a une version plus récente, **Modèles** signale une mise à jour pour
AnalyticsTrend. Ouvrez-le, examinez le changement et acceptez-le, puis **Envoyez** le conteneur.
Un modèle importé à la main se met à jour en important le `template.tpl` plus récent par-dessus.

## Retirer {#remove}

Supprimez les balises AnalyticsTrend sous **Balises**, puis le modèle sous **Modèles**, et
**Envoyez** le conteneur. Il ne reste rien dans vos pages.
