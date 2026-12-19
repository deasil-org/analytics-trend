---
description: "Ce que fait le paramètre Stockage d’un projet de site web : désactivé par défaut, rien n’est stocké sur l’appareil du visiteur ; quand l’activer et ce que cela vous demande."
source: 69afc10d0ad5b979
---

# Quand activer le stockage

Chaque projet de site web a un paramètre appelé Stockage, dans ses paramètres. Il est désactivé
tant que vous ne l’activez pas. Cette page dit ce qu’il fait, quand l’activer et ce que cela vous
demande.

## Ce que fait le stockage {#what-storage-does}

**Désactivé, par défaut : rien n’est enregistré sur l’appareil du visiteur.**

- Le script n’enregistre rien, n’envoie aucun identifiant et ne demande aucune bannière de
  consentement pour la mesure d’audience.
- AnalyticsTrend reconnaît un visiteur pendant une journée, par une empreinte du secret du jour,
  du projet, de l’adresse IP et du User-Agent. Le secret est supprimé à la fin de la journée.
- Les visiteurs, les pages, les sources, les campagnes, les événements, les objectifs, ainsi que
  les entonnoirs et les parcours sur une même journée sont comptés comme d’habitude.
- La rétention, les nouveaux visiteurs et les visiteurs de retour, ainsi que les entonnoirs et
  les parcours qui passent minuit laissent ces visiteurs de côté, et le disent.

**Activé : un identifiant aléatoire dans le navigateur du visiteur.**

- Le script conserve un identifiant aléatoire, `analyticstrend.anonymousId`, dans le stockage
  local du navigateur.
- AnalyticsTrend reconnaît le visiteur d’un jour à l’autre, jusqu’à ce qu’il efface les données
  du site.
- La rétention, les nouveaux visiteurs et les visiteurs de retour, ainsi que les entonnoirs et
  les parcours sur plusieurs jours l’incluent.
- Enregistrer l’identifiant peut demander d’abord le consentement du visiteur (plus bas).

L’activer se fait en deux étapes : activez le stockage dans les paramètres du projet, et dites-le
au script de votre site. Sur la balise de script, c’est `data-storage="on"` ; avec `init`, c’est
`storage: "on"`. Seule la valeur exacte `on` enregistre un identifiant : toute autre valeur, ou
aucune, n’enregistre rien. Les deux demandent `@analyticstrend/web` 0.10.0 ou plus récent. La
page d’installation dans AnalyticsTrend donne la balise avec l’attribut une fois le stockage
activé, et les [guides d’installation](/fr/guide/install-web) la montrent en entier.

## Laissez-le désactivé quand {#leave-it-off-when}

- vous ne voulez pas de bannière de consentement pour la mesure d’audience ;
- les visiteurs, les pages, les sources, les campagnes, les événements, les objectifs et les
  entonnoirs sur une journée sont ce dont vous avez besoin.

Cela convient à la plupart des sites marketing, des blogs, des documentations et des sites que
vous créez pour des clients.

## Activez-le quand {#turn-it-on-when}

vous avez besoin de la rétention, des nouveaux visiteurs et des visiteurs de retour, ou
d’entonnoirs et de parcours sur plusieurs jours, **et** que votre site demande déjà le
consentement des visiteurs, ou que vos visiteurs se trouvent là où enregistrer un identifiant de
mesure d’audience ne le demande pas. Les applications web où les gens se connectent encore et
encore sont le cas habituel.

## Ce que l’activer vous demande {#what-turning-it-on-asks-of-you}

1. **Le consentement là où la loi le demande.** Dans l’UE, l’EEE et au Royaume-Uni, enregistrer
   sur l’appareil d’un visiteur quoi que ce soit qui n’est pas strictement nécessaire à ce qu’il
   a demandé exige d’abord son consentement : l’article 5(3) de la directive ePrivacy, et
   l’article 6 des PECR britanniques. La mesure d’audience n’est en général pas strictement
   nécessaire ; quelques autorités l’exemptent à des conditions strictes. Ailleurs, vérifiez les
   règles là où se trouvent vos visiteurs.
2. **Demandez avant d’enregistrer.** Ne donnez `on` au script qu’une fois que le visiteur a
   accepté ; voyez [demander le consentement](#asking-for-consent).
3. **Déclarez-le dans votre outil de consentement et dans la déclaration de stockage de votre
   site**, sous statistiques ou mesure d’audience, même si ce n’est pas un cookie :
   `analyticstrend.anonymousId`, un identifiant aléatoire gardé dans le stockage local jusqu’à
   ce que le visiteur efface les données du site. C’est la seule chose que le script enregistre.
4. **Dites-le dans votre politique de confidentialité :** AnalyticsTrend comme votre
   sous-traitant, ce qu’il collecte, l’identifiant enregistré et comment l’effacer, et que le
   [Global Privacy Control](/fr/reference/web-sdk#global-privacy-control) est respecté. Sur
   analyticstrend.com, vous pouvez renvoyer à
   l’[accord de traitement des données](https://analyticstrend.com/fr/dpa).
5. **Respectez un retrait.** Chargez le script sans `on`, et il supprime l’identifiant à ce
   chargement.

Ceci n’est pas un conseil juridique : demandez à quelqu’un qui connaît le droit là où se trouvent vos visiteurs.

## Demander le consentement {#asking-for-consent}

Activez le stockage dans le projet, puis ne donnez `on` qu’aux visiteurs qui ont accepté, au
chargement de la page. Tous les autres sont quand même comptés, sans rien enregistrer.

Avec la balise de script, chargez-la une fois que votre outil de consentement connaît le choix
du visiteur. Prenez le `src`, la valeur `integrity` et votre clé d’écriture sur la page
d’installation de votre projet :

```html
<script>
    function loadAnalyticsTrend(agreed) {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js";
        script.integrity = "sha384-…";
        script.crossOrigin = "anonymous";
        script.dataset.writeKey = "wk_your_key_here";
        if (agreed) script.dataset.storage = "on";
        document.head.append(script);
    }
</script>
```

Avec le paquet, passez le choix à `init` :

```js
import { init } from "@analyticstrend/web";

init({ writeKey: "wk_your_key_here", storage: agreed ? "on" : "off" });
```

- **Un visiteur qui accepte en cours de page** est enregistré à partir du chargement de page
  suivant.
- **Un visiteur qui retire son consentement** est chargé sans `on`, et le script supprime
  l’identifiant à ce chargement.
- **La rétention, les nouveaux visiteurs et les visiteurs de retour** couvrent les visiteurs qui
  ont accepté. Les rapports disent quelle part des visiteurs ils laissent de côté.

Ceci n’est pas un conseil juridique : demandez à quelqu’un qui connaît le droit là où se trouvent vos visiteurs.

## Avec le stockage désactivé {#with-storage-off}

Rien n’est enregistré, mais votre politique de confidentialité dit quand même qu’AnalyticsTrend
compte les visites pour vous, et que l’adresse IP et le User-Agent de chaque visiteur servent à
l’empreinte du jour et à trouver sa région, puis sont jetés.
[Ce qu’il collecte](/fr/guide/what-is-analyticstrend) liste le reste.

Ceci n’est pas un conseil juridique : demandez à quelqu’un qui connaît le droit là où se trouvent vos visiteurs.

## Changer de mode {#switching}

- **L’historique reste tel quel.** Rien de ce qui est déjà compté ne change.
- **D’activé à désactivé :** les visiteurs d’avant ne peuvent être reliés à personne après, donc
  la rétention cesse de grandir à partir de ce jour. Le script supprime l’ancien identifiant du
  navigateur de chaque visiteur à sa visite suivante.
- **De désactivé à activé :** chaque visiteur repart comme nouveau, puisque rien n’était
  enregistré pour le reconnaître.

Le paramètre vous demande de confirmer avant de changer, et dit lequel de ces cas s’applique.

Ceci n’est pas un conseil juridique : demandez à quelqu’un qui connaît le droit là où se trouvent vos visiteurs.
