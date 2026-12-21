---
description: "Que dire au Chrome Web Store et à Mozilla Add-ons à propos d’AnalyticsTrend : aucun code distant, ce qui est collecté, où les données sont gardées et ce qu’il ne fait jamais."
source: 2cca246c7cddb062
---

# Politique des stores et vie privée

L’analytique d’une extension est une question de conformité avant d’être une question de produit.
Cette page dit quoi répondre à chaque store, et pourquoi une intégration d’AnalyticsTrend se fait
approuver sans difficulté.

## Chrome Web Store {#chrome-web-store}

Deux règles comptent.

**Pas de code distant.** Manifest V3 exige que tout le code exécutable soit livré dans le paquet de
l’extension. Un extrait d’analytique classique va chercher son propre script à l’exécution, ce qui
est du code distant et un motif de refus. Ce SDK est une dépendance intégrée au paquet. Rien n’est
téléchargé puis exécuté ; le seul trafic réseau, ce sont des données, envoyées à une adresse
documentée.

**La User Data Policy** vous demande de déclarer ce que vous collectez, de ne l’utiliser que comme
déclaré, et de vous limiter à ce dont la fonction annoncée a besoin. Ce que collecte une
intégration d’AnalyticsTrend :

| Collecté | Comment le déclarer |
| --- | --- |
| Un identifiant aléatoire créé au premier lancement, gardé dans le stockage propre à votre extension | Ne permet pas d’identifier une personne, et n’est dérivé ni de l’appareil ni de la personne |
| Les noms d’événements et les propriétés que vous choisissez d’envoyer | Ce que vous envoyez réellement, qui dépend de vous |
| Un pays, et dans 21 pays une région (un État, une province ou un territoire), déduits de l’adresse de la requête, qui est ensuite effacée | Localisation approximative : jamais plus fine qu’un État ou une province |
| La famille du navigateur, la famille du système d’exploitation et le type d’appareil, lus dans le User-Agent de la requête, qui est ensuite effacé | Ne permet pas d’identifier une personne ; jamais une version ni un modèle |
| La langue principale du navigateur, comme fr, lue dans l’en-tête Accept-Language de la requête, qui est ensuite effacé | Ne permet pas d’identifier une personne ; jamais une région ni la liste complète des préférences |
| La version de votre extension, tirée de son manifeste | Ne concerne pas la personne : c’est votre propre numéro de version |

Rien de tout cela ne permet d’identifier une personne, **sauf si vous le rendez possible** en
attachant vos propres données d’utilisateur aux propriétés des événements. Le
[guide de nommage](/fr/guide/naming) vous demande de ne pas le faire, et voici pourquoi : votre
déclaration décrit ce que collecte le SDK, et elle cesse d’être exacte dès que vous mettez une
adresse e-mail dans une propriété.

Dans la section de collecte de données de la fiche, une intégration qui suit ces conseils déclare
**Location**, pour le pays et la région, et **User activity**, car les événements que vous envoyez
enregistrent ce que les gens font dans votre extension et les exemples de Chrome pour cette case
incluent les clics. Rien d’autre dans la liste ne s’applique : aucune information permettant
d’identifier une personne, aucune donnée de santé, aucune donnée financière, aucune information
d’authentification, aucune communication personnelle, aucun historique web et aucun contenu de
site. L’[assistant de déclaration pour les stores](https://analyticstrend.com/tools/store-disclosure)
donne les mêmes réponses, et le bloc du manifeste Firefox, pour tout ce que votre extension
collecte d’autre.

## Modules complémentaires Mozilla {#mozilla-add-ons}

Mozilla examine à la main, et une personne lit votre code source. Cela joue ici en votre faveur :
une dépendance intégrée qui fait une seule requête documentée s’évalue vite, alors qu’un extrait
obscurci qui va chercher un script distant est exactement ce qui fait bloquer une extension pendant
des semaines.

Trois choses à avoir prêtes.

**L’URL d’une politique de confidentialité**, obligatoire pour toute extension qui transmet des
données. Elle doit dire ce qui est collecté et où cela va.

**Le code source pour l’examen.** Si vous livrez un build empaqueté ou minifié, Mozilla peut
demander le code source d’origine et les instructions de build. Rien dans ce SDK ne l’empêche. Il
n’y a ni obscurcissement ni chargement de code à l’exécution.

**Une déclaration de collecte de données.** Obligatoire pour les nouvelles extensions depuis
novembre 2025, et pour toutes les extensions au cours de 2026. L’analytique relève de
`technicalAndInteraction`, langue du navigateur comprise, que Mozilla n’accepte que comme
autorisation facultative, affichée comme un interrupteur quand quelqu’un installe votre extension.

Mozilla compte le pays et la région comme `locationInfo`, une catégorie à part, alors déclarez-la
aussi comme facultative. Depuis le SDK 0.4.0, c’est un interrupteur distinct qui est respecté :
quelqu’un qui désactive la localisation et laisse l’analytique activée est toujours compté, sans
pays ni région.

Cet interrupteur est un vrai choix, et Firefox ne l’impose pas à votre place : il enregistre la
réponse et laisse le reste à votre extension. Le SDK la respecte : en cas de refus, rien n’est
stocké et rien n’est envoyé. Sur Firefox, ce produit fonctionne donc en opt-out pour la personne
qui installe votre extension, et vos chiffres n’y comptent que les personnes qui l’ont laissé
activé. Le [guide d’installation Firefox](/fr/guide/install-firefox) contient le manifeste et le
code pour le proposer à nouveau plus tard.

## Lieu de stockage des données {#data-residency}

Les données sont stockées au Canada.

## Ce que cela ne fait jamais {#what-this-never-does}

- Pas de cookies.
- Pas d’empreinte numérique, par canvas ou autrement.
- Pas d’identité d’une extension à l’autre ni d’un site à l’autre. L’identifiant est propre à la
  seule extension ou au seul site qui l’a généré, si bien que la même personne qui utilise deux de
  vos produits correspond à deux identifiants sans lien. C’est une propriété de la construction,
  pas une promesse de principe.
- Pas de stockage des adresses réseau. Une adresse est utilisée brièvement pour déduire un pays et
  une région, puis effacée.
- Pas de comptage d’un utilisateur de Firefox qui a désactivé l’analytique dans les paramètres de
  l’extension, ni, par défaut, d’un navigateur qui envoie Global Privacy Control là où le navigateur
  laisse l’extension le voir. Firefox et Brave le font ; Chrome ne montre pas ce signal à
  l’arrière-plan d’une extension.
- Pas de vente ni de partage des données avec qui que ce soit.
