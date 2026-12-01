---
description: Comment suivre vos propres événements depuis un site web ou une extension de navigateur, avec des propriétés, et comment vérifier qu’ils sont arrivés.
source: d7b04994bdb792a1
---

# Suivre des événements

Un événement, c’est une chose qui s’est passée, avec un nom et, si vous le souhaitez, quelques
propriétés : une inscription à la newsletter, une recette enregistrée, un export qui a échoué.
Les pages vues et, si vous les activez, les clics sur les liens sont envoyés pour vous. Tout le
reste tient en une ligne de code.

## Ce qui est envoyé sans code {#what-is-sent-without-code}

- **Les pages vues.** La balise script envoie un `page_view` au chargement de la page et à chaque
  changement de chemin. Depuis le paquet, `init({ pageViews: "history" })` fait de même ; voir
  [les applications monopages](/fr/guide/install-web#single-page-applications).
- **Les clics sur les liens et les téléchargements**, une fois activés : `outbound_click`,
  `file_download`, `email_click` et `phone_click`. Voir [les événements de lien](/fr/reference/web-sdk#link-events).
- **D’où vient une visite et sur quelle page elle se trouve**, comme propriétés de chaque
  événement. Voir [ce qui est capturé automatiquement](/fr/reference/web-sdk#what-is-captured-automatically).

Dans une extension, les installations, les utilisateurs actifs et, avec
`uninstallTracking: true`, les désinstallations sont comptés pour vous. Tout ce qu’une personne y
fait, c’est à vous de le nommer.

## Sur un site web, depuis le paquet {#on-a-website-from-the-package}

`init` renvoie le client. Appelez `track` avec le nom de l’événement, et un objet de propriétés si
l’événement en a :

```js
import { init } from "@analyticstrend/web";

const analytics = init({ writeKey: "wk_your_key_here", pageViews: "history" });

document.querySelector("#newsletter").addEventListener("submit", () => {
  analytics.track("newsletter_signup", { placement: "footer" });
});
```

`track` ne lève jamais d’exception, si bien qu’il peut se trouver dans n’importe quel gestionnaire
sans `try`, et il n’est pas nécessaire de l’`await` : un nom invalide est signalé à `onError` puis
écarté. Les événements sont mis en file d’attente et envoyés par lots, et ce qui reste est envoyé
quand le visiteur quitte la page.

## Sur un site web, depuis la balise script {#on-a-website-from-the-script-tag}

La [balise script](/fr/guide/install-web#without-a-build-step) met le même client sur la page sous
le nom `window.analyticsTrend` :

```html
<button id="save-recipe">Save this recipe</button>

<script>
  document.getElementById("save-recipe").addEventListener("click", () => {
    window.analyticsTrend?.track("recipe_saved", { category: "dessert" });
  });
</script>
```

Le `?.` garde le bouton fonctionnel quand la balise ne s’est pas chargée, par exemple sous un
bloqueur de contenu.

## Dans une extension de navigateur {#in-a-browser-extension}

Le script d’arrière-plan détient la file d’attente, alors suivez les événements là, avec le client
que renvoie `initBackground` :

```js
// background.js
import { initBackground } from "@analyticstrend/extension";

const analytics = initBackground({ writeKey: "wk_your_key_here", uninstallTracking: true });

chrome.contextMenus.onClicked.addListener((info) => {
  analytics.track("selection_saved", { menu: info.menuItemId });
});
```

Une popup ou un content script envoie ses événements à l’arrière-plan avec
`trackFromContentScript` :

```js
// popup.js
import { trackFromContentScript } from "@analyticstrend/extension";

document.getElementById("export").addEventListener("click", () => {
  trackFromContentScript("export_started", { format: "csv" });
});
```

Si l’arrière-plan ne tourne pas à ce moment-là, l’événement d’un content script est écarté plutôt
que mis en file ; voir le [guide Chrome](/fr/guide/install-chrome#_4-track-from-a-popup-or-content-script).

## Noms et propriétés {#names-and-properties}

- **Les noms** sont faits de lettres minuscules, de chiffres et de tirets bas, jusqu’à 64
  caractères, comme `newsletter_signup`. Nommez ce qui s’est passé, au passé quand cela se lit
  naturellement.
- **Les propriétés**, c’est jusqu’à 2048 octets de JSON par événement. Limitez-les à quelques
  valeurs selon lesquelles vous regrouperez, comme une offre ou un format, plutôt qu’à du texte
  libre.
- **Jamais de données personnelles** : pas d’adresses e-mail, de noms ni d’identifiants de votre
  propre système.
- **Un nom par action**, la partie qui varie en propriété. Un projet peut avoir 200 noms
  d’événements distincts, et un nom construit à partir d’un identifiant les épuise en une heure.

Le [guide de nommage](/fr/guide/naming) donne les règles complètes, avec des exemples de chacune.

## Vérifier qu’il est arrivé {#check-that-it-arrived}

Ouvrez le rapport **Événements** du projet. Chaque nom d’événement que le projet a reçu y est listé
avec son nombre, et les derniers événements s’affichent en dessous au fil de leur arrivée. Si un
événement n’y est pas, c’est qu’il n’est pas arrivé : cherchez la requête vers
`analyticstrend.com` dans le panneau réseau du navigateur, et l’option `onError` pour un nom
refusé.

## Puis faites-en un objectif {#then-make-it-a-goal}

Un événement qui compte, comme `newsletter_signup`, peut devenir un [objectif](/fr/guide/goals),
avec son taux de conversion par source, page, pays et appareil, et des objectifs dans l’ordre
forment un [entonnoir](/fr/guide/funnels).
