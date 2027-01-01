---
description: "Ce qu’est AnalyticsTrend : l’analyse produit respectueuse de la vie privée pour les sites web, les extensions et les applications, avec événements, entonnoirs et rétention, sans cookies."
source: 71cb03ca89b55af4
---

# Qu’est-ce qu’AnalyticsTrend ?

Une analyse produit respectueuse de la vie privée pour les sites web, les extensions de
navigateur et les applications mobiles, de bureau et serveur. Elle répond à ce que les gens font
réellement dans votre produit, aux chemins qu’ils suivent et au nombre de ceux qui reviennent,
sans rien collecter sur qui ils sont. Un site web installe le SDK web ou une seule balise
script, une extension de navigateur installe le SDK d’extension, et une application iOS,
Android, de bureau, serveur ou de jeu envoie les mêmes événements en HTTP, sans SDK : voir
[Installer dans une application](/fr/guide/install-app). Tous remontent dans le même tableau de
bord, si bien qu’un produit et le site qui le vend peuvent vivre dans un même compte.

## Pourquoi pas un outil d’analyse généraliste {#why-not-a-general-analytics-tool}

Deux raisons, et la première ne concerne que les extensions. Un extrait d’analyse classique
charge davantage de JavaScript depuis les serveurs de l’éditeur à l’exécution, ce qui revient à
exécuter du code distant. Le Manifest V3 de Chrome l’interdit purement et simplement, et les
relecteurs des modules complémentaires de Mozilla le refusent à la main. Une extension qui en
embarque un n’est pas seulement plus lente à faire approuver : elle est refusée, et la raison
est souvent donnée en des termes qui n’en nomment pas la cause.

Ce SDK est un paquet que vous intégrez à votre build. Rien n’est récupéré à l’exécution.

La seconde raison vaut pour les deux. Les outils d’analyse généralistes identifient les
personnes — avec un cookie, une empreinte de l’appareil, ou les deux —, et c’est ce qui impose
un bandeau cookies sur un site web et ce qui pousse les relecteurs à lire deux fois la
déclaration de confidentialité d’une extension. Ici, rien n’identifie personne, et il n’y a
aucun cookie. Par défaut, un site web ne conserve même rien sur l’appareil. Une extension ou une
application, ou un site web dont le stockage est activé, conserve l’identifiant aléatoire décrit
plus bas, et à certains endroits, dont l’UE, cela peut exiger un consentement à lui seul ; voir
[Quand activer le stockage](/fr/guide/storage) et [L’analyse sans
cookies](/fr/articles/cookieless-analytics).

## Ce qu’il collecte {#what-it-collects}

- Sur un site web, par défaut, aucun identifiant : chaque visiteur est compté par une empreinte
  du secret du jour, du projet, de l’adresse IP et du User-Agent. Le secret est supprimé à la
  fin de la journée : un visiteur n’est donc connu que pendant une journée, et ne peut être
  suivi ni d’un jour à l’autre ni d’un site à l’autre. Voir [Quand activer le
  stockage](/fr/guide/storage).
- Dans une extension ou une application, ou sur un site web dont le stockage est activé, un
  identifiant aléatoire, généré au premier lancement et conservé dans son propre stockage. Il
  n’est dérivé de rien qui concerne l’appareil ou la personne, et il vous est propre, si bien
  qu’il ne peut être rapproché d’aucune autre extension ni d’aucun autre site.
- Les noms d’événements que vous choisissez d’envoyer, avec les propriétés que vous y joignez.
- Un pays, déduit de l’adresse IP de la requête, après quoi l’adresse est effacée plutôt que
  stockée. Dans 21 pays, il enregistre aussi la région : un État, une province ou un territoire
  pris dans une liste fixe. Jamais une ville. Les seules villes qui apparaissent sont les
  quelques-unes qui sont à elles seules des États ou des provinces, comme Washington, D.C.,
  Berlin ou Mexico. Ces pays sont l’Argentine, l’Australie, l’Autriche, la Belgique, le Brésil,
  le Canada, le Danemark, la France, l’Allemagne, l’Inde, l’Irlande, l’Italie, le Japon, le
  Mexique, les Pays-Bas, la Norvège, la Pologne, l’Espagne, la Suède, le Royaume-Uni et les
  États-Unis. Partout ailleurs, seulement le pays.
- La famille du navigateur, la famille du système d’exploitation et le type d’appareil, par
  exemple Firefox sur Android sur un téléphone, lus dans l’en-tête User-Agent de la requête,
  qui est ensuite effacé. Une application native, dont le User-Agent n’en nomme aucun, déclare
  elle-même sa famille de système d’exploitation et son type d’appareil, dans les mêmes listes.
  Jamais une version : chaque détail de plus rendrait un navigateur plus facile à distinguer.
- La langue dans laquelle le navigateur demande les pages, sous forme de langue principale
  comme le portugais, lue dans l’en-tête Accept-Language de la requête, qui est ensuite effacé.
  Jamais la partie région (le BR de pt-BR) ni le reste de la liste de préférences.
- La version de votre extension, de votre site ou de votre application, quand elle est
  envoyée : une extension envoie la version de son manifeste. C’est votre propre numéro de
  version, jamais quoi que ce soit sur l’appareil ou la personne.

Depuis une application, le nom de chaque écran qu’elle affiche, tel que l’application le
nomme, quand elle envoie un `screen_view` : jamais rien sur la personne.

Le trafic des robots des moteurs de recherche et des navigateurs sans interface est écarté
avant d’être stocké, si bien qu’il ne compte jamais comme visiteur. Sur les sites web, un
navigateur qui envoie Global Privacy Control n’est pas compté du tout, sauf si vous désactivez
ce comportement. Les extensions le respectent aussi, là où le navigateur laisse une extension
voir le signal.

Sur les sites web, depuis `@analyticstrend/web` 0.2.0, le SDK enregistre aussi d’où vient une
visite et entre quelles pages elle s’est déplacée, pour que les sources de trafic et le
parcours des pages fonctionnent sans que vous écriviez de code :

- Le **nom d’hôte** du site référent — `thatblog.com`, jamais une URL complète. Les
  navigateurs n’envoient de toute façon que le nom d’hôte d’une origine à l’autre.
- Les paramètres de campagne de l’URL d’arrivée : `utm_source`, `utm_medium`, `utm_campaign`,
  `utm_content`, `utm_term`, et `ref` ou `source`.
- Le **nom** d’un paramètre de clic publicitaire (`gclid`, `msclkid`, `fbclid`) quand il y en
  a un — jamais sa valeur, qui est un jeton propre à chaque clic et ne dit rien d’utile sur la
  source.
- Le chemin de la page en cours et, lors d’une page vue, celui de la page précédente.
- Depuis 0.6.0, la durée pendant laquelle une page a été visible : un nombre de millisecondes,
  envoyé quand la page est masquée ou fermée, ou quand une application monopage passe à une
  autre page. Il ne porte aucune identité au-delà de ce que porte déjà chaque événement, et
  c’est à partir de lui que sont comptés la durée de visite et le taux de rebond. Jamais depuis
  une extension.

Seuls ces noms de paramètres sont lus. Le reste de la chaîne de requête n’est jamais regardé,
ce qui compte, car les chaînes de requête transportent couramment des adresses e-mail et des
jetons à usage unique. Si vous préférez n’en avoir aucun, `init({ autoCapture: false })`
désactive le tout ; voir la [référence du SDK web](/fr/reference/web-sdk#what-is-captured-automatically).

Depuis 0.5.0, un site peut aussi activer les événements de lien, chacun désactivé tant qu’il ne
l’a pas fait : le **nom d’hôte** d’un autre site vers lequel un visiteur suit un lien, jamais
l’adresse de la page ; le **nom** d’un fichier qu’il télécharge ; et le fait qu’il a touché un
lien e-mail ou téléphone, jamais l’adresse ni le numéro. Voir
[les événements de lien](/fr/reference/web-sdk#link-events).

Depuis 0.7.0, un site peut aussi activer les envois de formulaire, désactivés tant qu’il ne l’a
pas fait : un événement `form_submit` à chaque envoi d’un formulaire, avec `$form`, l’`id` ou
le `name` propre au formulaire. Jamais un champ, ce qui a été saisi ni la destination du
formulaire. Voir [les envois de formulaire](/fr/reference/web-sdk#form-submissions).

Les objectifs et les entonnoirs comptent ce qui est déjà collecté et ne collectent rien de
plus. Un entonnoir n’affiche que des totaux par étape, et masque toute étape atteinte par moins
de 5 visiteurs.

Chaque tableau de rapport se télécharge en CSV. Un Admin peut aussi télécharger les événements
bruts des 90 derniers jours, l’identifiant de chaque visiteur remplacé par un jeton qui ne
correspond qu’à l’intérieur de ce fichier.

Un assistant IA peut lire les rapports par MCP, connecté en se connectant ou avec un jeton d’accès
personnel, l’un comme l’autre autorisé par un Admin et expirant dans les 6 mois : il obtient les
totaux qu’affichent les écrans, jamais les événements bruts ni un identifiant. Une valeur de
propriété ne lui est nommée que si au moins 5 visiteurs l’ont envoyée, et il peut demander si des
événements sont arrivés ces dernières minutes, la réponse ne contenant que des noms d’événements et
des nombres. Pour une application connectée en se connectant, AnalyticsTrend garde le nom de
l’application et l’hôte vers lequel elle renvoie, les empreintes de ses jetons d’accès et de
renouvellement, l’accès choisi, l’expiration et la dernière utilisation, jusqu’à ce que vous ou un Admin la révoquiez, que la même application se reconnecte, que les jetons d’accès soient désactivés pour vous ou que vous quittiez le compte. Une connexion expirée reste listée comme expirée jusqu’à ce qu’elle soit supprimée. Voir [connecter un assistant IA](/fr/guide/connect-ai).

Aucun cookie. Aucune empreinte durable. Aucune adresse IP conservée. Rien sur l’identité des
gens, sauf si vous le mettez vous-même dans une propriété d’événement, ce que le [guide de
nommage](/fr/guide/naming) vous demande de ne pas faire.

## Ce que ce site mesure {#what-this-site-measures}

analyticstrend.com compte ses propres visites avec AnalyticsTrend, selon les mêmes règles que
le site de n’importe quel client : aucun cookie posé sur les visiteurs, rien qui identifie
quiconque, et des chemins de page où chaque identifiant et chaque jeton sont remplacés par leur
nom. En plus des pages vues, il envoie ces événements, dont aucun ne porte un compte, un projet,
une adresse e-mail ou quoi que ce soit de saisi :

- `signed_up` : un compte a été créé.
- `signup_failed` : le formulaire d’inscription a été refusé, avec seulement une raison générale : informations non valides, adresse déjà utilisée, limite quotidienne, ou erreur de notre côté. Un formulaire dont le champ destiné aux robots est rempli n’est pas compté.
- `signed_in` : quelqu’un s’est connecté.
- `sign_in_failed` : une connexion a été refusée, avec seulement une raison générale : adresse ou mot de passe incorrect (sans jamais dire lequel), trop de tentatives, ou champ destiné aux robots. Elle ne dit jamais si l’adresse a un compte.
- `password_reset_requested` : le formulaire de mot de passe oublié a été envoyé. Un formulaire dont le champ destiné aux robots est rempli n’est pas compté.
- `password_reset_completed` : un mot de passe a été changé via un lien de réinitialisation.
- `email_confirmed` : l’adresse e-mail d’un identifiant a été confirmée.
- `project_created` : un projet a été créé, avec son type, site web ou extension.
- `install_code_copied` : la commande d’installation, le code ou la clé d’écriture a été copié, avec le type du projet.
- `first_event_received` : le premier événement d’un projet est arrivé pendant que sa vue d’ensemble était ouverte.
- `cta_clicked` : un bouton d’inscription ou de démo a été cliqué, avec son emplacement.
- `disclosure_copied` : le manifeste, le brouillon ou le lien de l’assistant de déclaration pour les stores a été copié.
- `outbound_link_clicked` : un lien vers un autre site a été suivi, en ne nommant le site que s’il fait partie d’une courte liste.
- `docs_code_copied` : un bloc de code de cette documentation a été copié.
- `article_finished` : la fin d’un article a été atteinte.

Créer un compte, se connecter ou créer un projet pose un cookie, `at_just`, qui indique
laquelle de ces actions vient d’avoir lieu. Il dure une minute et est supprimé dès que la page
suivante l’a lu.

## Travailler en équipe {#working-as-a-team}

Un compte regroupe vos projets et les personnes qui peuvent les voir, chacune avec un rôle
Lecture, Écriture ou Admin, et un même identifiant peut appartenir à plusieurs comptes. Vérifiez
le domaine e-mail de votre entreprise et le compte devient une organisation, où toute personne
extérieure au domaine est marquée Externe. Voir [votre compte](/fr/guide/accounts),
[membres et rôles](/fr/guide/members-and-roles) et [organisations](/fr/guide/organizations).

## Ce que ça coûte {#what-it-costs}

Un essai gratuit de trois mois pour chaque nouveau compte, sans carte. Les offres commencent à 9
$US, 12 $CA ou 9 € par mois ; voir [Offres et utilisation](/fr/guide/plans-and-usage).

## Où vivent les données {#where-the-data-lives}

Au Canada, sur une infrastructure que nous gérons.
