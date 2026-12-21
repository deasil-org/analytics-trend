---
description: "Référence de @analyticstrend/web : init, la balise script, ce qui est capturé automatiquement, liens et formulaires, applications monopages et Global Privacy Control."
source: 63497657ee244676
---

# Référence du SDK web

`@analyticstrend/web`. Pour les sites web ordinaires.

Environ 4 Ko compressé avec gzip en balise script ; `init` et `track` pèsent moins de 4 Ko une
fois intégrés par votre bundler.

## `init(options)` {#init-options}

À appeler une fois par chargement de page. Renvoie un client.

```js
const analytics = init({ writeKey: "wk_..." });
```

| Option | Type | Par défaut | Remarques |
| --- | --- | --- | --- |
| `writeKey` | `string` | obligatoire | Sur l’écran Paramètres de votre tableau de bord. Publique par conception. |
| `endpoint` | `string` | `https://analyticstrend.com` | Un collecteur autre que celui d’AnalyticsTrend. |
| `appVersion` | `string` | aucune | La version de votre site, pour comparer les versions. |
| `onError` | `(error) => void` | aucune | Diagnostic uniquement. Sans valeur par défaut, volontairement : cela s’exécute dans votre page, et ce n’est pas à nous de décider ce qui arrive dans votre console. |
| `autoCapture` | `boolean` | `true` | Enregistre d’où vient la visite et entre quelles pages elle circule. Voir plus bas. |
| `engagement` | `boolean` | `true` | Depuis 0.6.0. Enregistre combien de temps chaque page a été visible, tant que `autoCapture` est activé. Voir [le temps visible](#visible-time). |
| `respectGlobalPrivacyControl` | `boolean` | `true` | Un navigateur qui envoie Global Privacy Control n’envoie rien et ne stocke rien. Ne mettez `false` qu’après une position juridique réfléchie. Voir [plus bas](#global-privacy-control). |
| `clearDataOnGlobalPrivacyControl` | `boolean` | `false` | Supprime aussi un identifiant et une file stockés avant l’apparition du signal. Ignoré quand le signal n’est pas respecté. |
| `countAutomatedBrowsers` | `boolean` | `false` | Depuis 0.8.0. Compte un navigateur piloté par un outil d’automatisation, qui sinon n’est pas compté. Pour les tests de bout en bout qui vérifient vos événements. Voir [les navigateurs automatisés](#automated-browsers). |
| `pageViews` | `"history"` | aucune | Depuis 0.5.0. Envoie un `page_view` tout de suite et à chaque changement de chemin, navigation interne comprise. Omettez-la si vous envoyez `page_view` vous-même. Voir [les applications monopages](#single-page-applications). |
| `outboundLinks` | `boolean` | `false` | Depuis 0.5.0. Envoie `outbound_click` quand un lien vers un autre site est suivi. Voir [les événements de liens](#link-events). |
| `fileDownloads` | `boolean` | `false` | Depuis 0.5.0. Envoie `file_download` quand un lien vers un fichier est suivi. |
| `contactLinks` | `boolean` | `false` | Depuis 0.5.0. Envoie `email_click` ou `phone_click` quand un lien e-mail ou téléphone est suivi. |
| `formSubmissions` | `boolean` | `false` | Depuis 0.7.0. Envoie `form_submit` quand un formulaire est envoyé, avec seulement l’id ou le nom du formulaire. Voir [les envois de formulaires](#form-submissions). |

Renvoie `{ track, flush, enabled }`. `enabled` vaut false quand rien n’est compté : le navigateur a
envoyé Global Privacy Control, ou il est piloté par un outil d’automatisation.

`init` enregistre aussi des gestionnaires pour `pagehide` et pour le passage de l’onglet en
arrière-plan, et envoie dès son démarrage tout ce qui reste d’une visite précédente.

## La balise script {#the-script-tag}

`dist/script.js`, pour les sites sans étape de build, est le même SDK en un seul fichier. Le
[guide d’installation](/fr/guide/install-web#without-a-build-step) donne la balise exacte. Il lit
ces attributs sur son propre élément `<script>` :

| Attribut | Dans `analyticsTrendConfig` | Signification |
| --- | --- | --- |
| `data-write-key` | `writeKey` | Obligatoire. Sans lui, le script avertit une fois dans la console et ne fait rien. |
| `data-endpoint` | `endpoint` | Un collecteur autre que celui d’AnalyticsTrend, comme `init({ endpoint })`. |
| `data-auto-capture="false"` | `autoCapture` | Comme `init({ autoCapture: false })`. |
| `data-engagement="false"` | `engagement` | Comme `init({ engagement: false })`. |
| `data-respect-gpc="false"` | `respectGpc` | Comme `init({ respectGlobalPrivacyControl: false })`. |
| `data-clear-on-gpc="true"` | `clearOnGpc` | Comme `init({ clearDataOnGlobalPrivacyControl: true })`. |
| `data-count-automated="true"` | `countAutomated` | Depuis 0.8.0, comme `init({ countAutomatedBrowsers: true })`. |
| `data-page-views` | `pageViews` | Depuis 0.5.0, un `page_view` au chargement et à chaque changement de chemin, comme `init({ pageViews: "history" })`. `"load"` n’en envoie un qu’au chargement de la page, comme le faisait 0.4 ; `"false"` n’en envoie aucun. |
| `data-outbound-links="true"` | `outboundLinks` | Comme `init({ outboundLinks: true })`. |
| `data-file-downloads="true"` | `fileDownloads` | Comme `init({ fileDownloads: true })`. |
| `data-contact-links="true"` | `contactLinks` | Comme `init({ contactLinks: true })`. |
| `data-form-submissions="true"` | `formSubmissions` | Depuis 0.7.0, comme `init({ formSubmissions: true })`. |

Le client est `window.analyticsTrend`, avec les mêmes `track` et `flush` que ci-dessous. Chargé en
`type="module"`, le script ne peut pas trouver sa propre balise et ne démarre rien : utilisez donc un
`<script>` simple. Une balise ajoutée plus tard par un gestionnaire de balises fonctionne, tant
qu’elle garde les attributs.

Avant la 0.9.0, le client s’appelait `window.analyticstrend`, qui n’existe plus. En mettant la
balise à jour, renommez-le dans chaque appel de vos pages.

## Options depuis une variable globale de la page {#options-from-a-page-global}

À partir de la 0.8.0, le script lit aussi ses options dans `window.analyticsTrendConfig`, défini
avant le chargement du script. C’est pour une installation qui ne peut pas mettre d’attributs sur
la balise qu’elle ajoute, comme le [modèle Google Tag Manager](/fr/guide/install-gtm). Les clés
sont dans le tableau ci-dessus, chaque attribut en camelCase sans `data-`, et les valeurs sont les
mêmes chaînes :

```html
<script>
  window.analyticsTrendConfig = { writeKey: "wk_your_key_here", outboundLinks: "true" };
</script>
```

Un attribut sur la balise l’emporte sur la même clé de la variable globale. Un script ajouté
après le chargement de la page démarre aussi, tant que la variable globale lui donne une clé
d’écriture.

## Événements envoyés avant le chargement du script {#events-sent-before-the-script-loads}

À partir de la 0.8.0, les événements ajoutés à `window.analyticsTrendQueue` avant le chargement
du script sont envoyés dès qu’il démarre, chacun une fois et dans l’ordre. Un ajout après cela est
envoyé tout de suite, si bien que les mêmes lignes fonctionnent dans les deux cas :

```html
<script>
  window.analyticsTrendQueue = window.analyticsTrendQueue || [];
  window.analyticsTrendQueue.push(["signup", { plan: "free" }]);
</script>
```

Chaque entrée est `[name, props]`, comme `track` les prend.

## Global Privacy Control {#global-privacy-control}

Depuis 0.3.0, un navigateur qui envoie [Global Privacy Control](https://globalprivacycontrol.org)
n’est pas compté : `init` renvoie un client qui n’envoie rien, ne stocke rien et n’enregistre aucun
écouteur. Le signal est lu une fois par chargement de page.

Vos chiffres baissent de la part des visiteurs qui l’envoient. Aucun rapport ne peut montrer
combien ils sont, car le montrer supposerait de collecter des données sur eux.

Par défaut, un identifiant ou une file stockés avant l’apparition du signal restent sur l’appareil,
sans être envoyés. Aucune loi sur la vie privée n’exige de les supprimer, puisque le signal ne
demande aucun traitement supplémentaire. Mettez `clearDataOnGlobalPrivacyControl: true` pour les
supprimer quand même.

```js
const analytics = init({
  writeKey: "wk_...",
  respectGlobalPrivacyControl: true, // the default
  clearDataOnGlobalPrivacyControl: true,
});
```

## Les navigateurs automatisés {#automated-browsers}

Depuis 0.8.0, un navigateur piloté par un outil d’automatisation, comme Puppeteer, Playwright ou
Selenium, n’est pas compté non plus : `navigator.webdriver` y vaut true, et `init` renvoie le
même client qui n’envoie rien, ne stocke rien et n’enregistre aucun écouteur. Un tel navigateur est
bien plus souvent un robot d’exploration qu’une personne, et celui qui fait tourner un vrai Chrome
envoie un User-Agent ordinaire : le collecteur ne peut donc pas le distinguer d’un visiteur.
L’indicateur est lu dans le navigateur et n’est jamais envoyé.

Un robot qui masque l’indicateur reste compté. Rien d’autre n’est examiné dans le navigateur pour le
repérer, car c’est là que commence l’empreinte numérique.

Si vos propres tests de bout en bout vérifient les événements que votre site envoie, comptez-les
quand même :

```js
const analytics = init({ writeKey: "wk_...", countAutomatedBrowsers: true });
```

## Ce qui est capturé automatiquement {#what-is-captured-automatically}

Depuis 0.2.0, le SDK joint quelques propriétés à lui pour que les rapports Sources et Pages
fonctionnent sans que vous écriviez de code. Elles sont préfixées par `$` pour ne jamais entrer en
collision avec une propriété à vous.

Le collecteur ajoute de lui-même un pays (avec une région dans certains pays), les familles de
navigateur, de système et d’appareil, et la langue principale du navigateur, déduits de la requête
plutôt qu’envoyés par le SDK : voir
[ce que le collecteur déduit de chaque requête](/fr/reference/collector-api#what-the-collector-works-out-from-each-request).

| Propriété | D’où elle vient |
| --- | --- |
| `$referrer` | le nom d’hôte du site référent, quand ce n’est pas votre propre site |
| `$utm_source`, `$utm_medium`, `$utm_campaign`, `$utm_content`, `$utm_term` | l’URL d’arrivée |
| `$ref` | le paramètre `ref`, ou `source` s’il n’y a pas de `ref` |
| `$click_id` | le *nom* d’un paramètre `gclid`, `msclkid` ou `fbclid`, jamais sa valeur |
| `$path` | le chemin actuel, sur chaque événement |
| `$from_path` | le chemin précédent, sur les pages vues seulement |
| `$engaged_ms` | la durée pendant laquelle une page a été visible, en millisecondes, sur `page_engagement` seulement (depuis 0.6.0) |

Trois choses à savoir sur ce fonctionnement :

- **Seuls ces noms de paramètres sont lus.** Le reste de la chaîne de requête n’est jamais
  regardé. Les chaînes de requête transportent couramment des adresses e-mail et des jetons de
  réinitialisation de mot de passe, et un outil qui les ramasserait ne pourrait pas prétendre
  honnêtement ne rien collecter sur l’identité des gens.
- **La source est déterminée une fois par document.** `document.referrer` ne change pas quand une
  application monopage change de route, si bien que le relire à chaque événement attribuerait
  chaque changement de route au site d’où venait la visite au départ.
- **`$from_path` fonctionne dans les deux types de sites.** Dans une application monopage, le SDK
  retient lui-même le chemin précédent. Lors d’un chargement complet de page, il se rabat sur un
  référent de même origine, dont le chemin survit là où celui d’une autre origine aurait été réduit
  à un nom d’hôte.

Pour tout désactiver :

```js
const analytics = init({ writeKey: "wk_...", autoCapture: false });
```

L’espace de noms `$` est réservé. Envoyer une propriété à vous préfixée par `$` est refusé, pour
que rien de ce qui vous appartient ne soit jamais pris pour quelque chose que nous avons capturé.

## Le temps visible {#visible-time}

Depuis 0.6.0, avec la capture automatique activée, le SDK enregistre la durée pendant laquelle une page a
été visible. Quand la page est masquée ou fermée, ou qu’une application monopage passe à un autre
chemin, il envoie un événement `page_engagement` dont le `$engaged_ms` indique combien de temps la
page a été visible depuis le précédent. Le temps passé dans un onglet en arrière-plan n’est pas
compté. Moins d’une seconde n’est pas envoyé et attend le suivant ; un événement indique au plus
30 minutes, si bien qu’un onglet laissé ouvert toute la nuit ne peut pas étirer une visite.

C’est à partir de cela que sont calculés
[la durée de visite et le taux de rebond](/fr/guide/reports#visits-bounce-rate-and-visit-duration).
Il ne porte aucune identité au-delà de l’identifiant aléatoire que porte chaque événement, et
n’apparaît nulle part ailleurs dans vos rapports.

C’est un nouveau type de collecte **activé par défaut** : vérifiez donc que votre propre texte sur
la vie privée couvre la durée de consultation des pages. Désactivez-le seul avec
`init({ engagement: false })` ou `data-engagement="false"` ; `autoCapture: false` le désactive avec
le reste. Le nom `page_engagement` est réservé : un événement à vous portant ce nom est lu comme
l’un de ceux-ci.

## Les événements de liens {#link-events}

Depuis 0.5.0, trois options enregistrent ce que les visiteurs suivent sur vos pages. Chacune est
désactivée jusqu’à ce que vous l’activiez, car chacune est un type de collecte que votre propre
texte sur la vie privée devrait mentionner d’abord.

| Option | Événement | Propriétés |
| --- | --- | --- |
| `outboundLinks` | `outbound_click` | `$host` : le nom d’hôte de l’autre site, jamais son chemin ni sa requête |
| `fileDownloads` | `file_download` | `$file` : le nom du fichier, comme `guide.pdf`, et `$host` quand le fichier est sur un autre site |
| `contactLinks` | `email_click`, `phone_click` | aucune : l’adresse e-mail ou le numéro de téléphone n’est jamais lu |

Un téléchargement est un lien avec un attribut `download`, ou un lien dont le nom se termine par une
extension de fichier courante : pdf, zip, rar, 7z, gz, dmg, exe, msi, pkg, apk, doc, docx, xls,
xlsx, ppt, pptx, csv, txt, epub, mp3, wav, mp4, mov ou webm. Un lien vers le même site, avec ou sans
`www.`, n’est pas sortant. Les clics du milieu comptent ; le clic lui-même n’est jamais retardé ni
bloqué, et un clic qui quitte la page est envoyé au moment où la page se décharge.

Chaque événement porte aussi la page où il s’est produit, `$path`, comme tout événement.

Si vous en activez une, dites-le là où vous décrivez ce que mesure votre site. Par exemple :

- *Liens sortants :* « Quand vous suivez un lien vers un autre site, nous enregistrons le nom de ce
  site, pas l’adresse de la page. »
- *Téléchargements :* « Quand vous téléchargez un fichier, nous enregistrons le nom du fichier. »
- *Liens e-mail et téléphone :* « Quand vous touchez un lien e-mail ou téléphone, nous enregistrons
  que vous l’avez fait, jamais l’adresse ni le numéro. »

## Les envois de formulaires {#form-submissions}

Depuis 0.7.0, `formSubmissions: true` envoie `form_submit` chaque fois qu’un formulaire de la page
est envoyé. C’est désactivé jusqu’à ce que vous l’activiez, car c’est un type de collecte que votre
propre texte sur la vie privée devrait mentionner d’abord.

| Option | Événement | Propriétés |
| --- | --- | --- |
| `formSubmissions` | `form_submit` | `$form` : l’`id` du formulaire, ou son `name` s’il n’a pas d’id, jusqu’à 64 caractères ; aucune s’il n’a ni l’un ni l’autre |

Il ne lit jamais un champ, une valeur ni l’adresse à laquelle le formulaire est envoyé. Un
formulaire que le navigateur refuse comme invalide ne déclenche pas d’envoi, il n’est donc pas
compté, et l’envoi n’est jamais bloqué ni retardé : un envoi qui quitte la page est transmis au
moment où la page se décharge. Donnez un `id` à chaque formulaire que vous voulez distinguer, comme
`<form id="newsletter">`, et créez un [objectif](/fr/guide/goals) sur `form_submit` où `$form` vaut
`newsletter`.

Si vous l’activez, dites-le là où vous décrivez ce que mesure votre site. Par exemple : « Quand
vous envoyez un formulaire, nous enregistrons de quel formulaire il s’agit, jamais ce que vous avez
saisi. »

## `client.track(name, props?)` {#client-track-name-props}

Met un événement en file.

```js
analytics.track("page_view", { path: location.pathname });
```

Le nom doit correspondre à `^[a-z0-9_]{1,64}$`. Un nom invalide est signalé par `onError` et
n’entre jamais dans la file.

## `client.flush()` {#client-flush}

Envoie tout ce qui est en file. Se résout toujours, n’est jamais rejetée.

Vous en avez rarement besoin : les gestionnaires de déchargement couvrent le départ de la page, et
la file s’envoie d’elle-même à 50 événements.

## Les applications monopages {#single-page-applications}

Une application monopage change l’adresse sans charger de nouveau document. Depuis 0.5.0,
`init({ pageViews: "history" })` envoie un `page_view` au démarrage et à chaque changement de
chemin, via `history.pushState`, `history.replaceState` ou les boutons précédent et suivant. Seul
un nouveau chemin compte : un changement de la seule chaîne de requête ou du seul fragment reste la
même page, et un routeur qui remplace l’adresse de départ par elle-même, comme la plupart le font au
chargement, n’est pas une deuxième vue. La balise script le fait par défaut.

Sans l’option, suivez vous-même les changements de route, sinon vos chiffres de pages vues ne
compteront que les premiers chargements. Voir [le guide d’installation](/fr/guide/install-web#single-page-applications).
Avec l’option activée, un `page_view` que vous envoyez vous-même pour la page qui vient d’être
comptée n’est pas renvoyé, si bien qu’un site qui suit déjà ses routes ne compte pas chaque page
deux fois.

## Exécuter plusieurs instances sur une page {#running-more-than-one-instance-on-a-page}

Pris en charge. Un gestionnaire de balises et un extrait codé en dur peuvent coexister, et chaque
clé d’écriture a sa propre file, si bien que les événements d’un produit ne sont jamais facturés à
un autre. À partir de la 0.8.0, une deuxième copie de la balise script avec la même clé
d’écriture ne démarre rien et laisse le premier client en place : un site qui a la balise à la
main et installe aussi une extension n’est pas compté deux fois.

## Un stockage qui refuse de fonctionner {#storage-that-refuses-to-work}

La navigation privée de Safari, un cadre tiers bloqué et un site qui dépasse son quota font tous
lever une erreur au stockage du navigateur, parfois dès l’accès à la propriété elle-même, avant
toute lecture. Le SDK se rabat sur une file en mémoire. Les événements sont toujours envoyés
pendant cette visite ; ils ne survivent pas à un rechargement. Votre page n’est jamais mise en
panne par ce script.

## L’envoi au déchargement de la page {#sending-as-the-page-unloads}

L’envoi final utilise le mécanisme keep-alive du navigateur pour survivre au départ de la page. Les
navigateurs limitent ces requêtes à 64 Ko, si bien qu’une file exceptionnellement grande renonce à
la garantie pour cet envoi-là plutôt que d’échouer : les événements restent en file et partent au
chargement de page suivant.

## Ce que le SDK garantit {#what-the-sdk-guarantees}

- **Rien n’est perdu lors d’un rechargement.** Les événements sont enregistrés avant tout envoi.
- **Rien n’est envoyé deux fois.** La progression est enregistrée après chaque lot.
- **La file est bornée** à 500 événements, les plus anciens étant abandonnés en premier.
- **Les nouvelles tentatives s’espacent** de 30 secondes après un échec, si bien qu’un visiteur
  hors ligne ne fait pas une requête par événement.
