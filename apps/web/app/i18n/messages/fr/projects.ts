import type { Catalog } from "../../catalog.ts";
import type en from "../en/projects.ts";

export default {
    projectIsOne: "Un projet correspond à un site web ou à une extension de navigateur.",
    projectsCount: {
        one: "{count} projet · 7 derniers jours",
        many: "{count} projets · 7 derniers jours",
        other: "{count} projets · 7 derniers jours",
    },
    noProjectsYet: "Aucun projet pour l’instant",
    createFirst: "Créez votre premier projet",
    createFirstLead:
        "Nommez-le, indiquez s’il s’agit d’un site web ou d’une extension de navigateur, et vous obtenez une clé d’écriture et un extrait d’installation où la clé est déjà renseignée. Les événements apparaissent ici quelques secondes après le premier chargement de page.",
    createAProject: "Créer un projet",
    noProjectsShared:
        "Aucun projet de ce compte n’a encore été partagé avec vous. Un Admin peut en ajouter.",
    backToProjects: "Retour à vos projets",
    onePerProduct:
        "Un projet par site web, extension ou application. Vous pouvez en créer autant que nécessaire.",
    roleAskAdmin:
        "Votre rôle dans {account} est {role}. Demandez à un admin le rôle Écriture pour créer des projets.",
    projectName: "Nom du projet",
    projectNameHint: "Le nom que votre équipe lui donne. Vous pourrez le changer plus tard.",
    whatMeasuring: "Que mesurez-vous ?",
    aWebsite: "Un site web",
    websiteHint:
        "Pages vues, sources et objectifs, avec une balise script, npm, WordPress ou Google Tag Manager.",
    anExtension: "Une extension de navigateur",
    extensionHint:
        "Chrome et Firefox, compatible Manifest V3, avec les installations et les désinstallations comptées.",
    anApp: "Une application",
    appHint: "Mobile, ordinateur, serveur ou jeu, qui envoie ses événements via HTTP.",
    createProject: "Créer le projet",
    nextStep: "Ensuite : la clé d’écriture du projet et comment l’installer.",
    couldNotCreate: "Le projet n’a pas pu être créé.",
    writeKey: "Clé d’écriture",
    public: "Publique",
    copyKey: "Copier la clé",
    publicByDesign:
        "Publique par conception : elle ne peut qu’envoyer des événements à ce projet, jamais les lire. Elle peut figurer dans du code côté client. Pour la remplacer, allez dans <settings>Paramètres</settings>.",
    install: "Installation",
    name: "Nom",
    rename: "Renommer",
    kind: "Type",
    created: "Créé le",
    projectId: "ID du projet",
    rotateConfirm:
        "Je comprends que les événements envoyés avec l’ancienne clé ne seront plus acceptés",
    rotateKey: "Renouveler la clé d’écriture",
    rotateNeedsWrite: "Renouveler la clé demande le rôle Écriture.",
    dataRetention: "Conservation des données",
    retentionText:
        "Les événements individuels sont conservés {days} jours puis supprimés. Les totaux quotidiens et les nombres d’utilisateurs actifs sont conservés sans limite : votre historique survit quand le détail disparaît.",
    exportRaw: "Exporter les événements bruts",
    exportLead:
        "Tous les événements des 7, 30 ou 90 derniers jours, au format CSV. Chaque export remplace les identifiants de visiteurs par des jetons qui ne correspondent qu’à l’intérieur du fichier.",
    days: "Jours",
    downloadRaw: "Télécharger les événements bruts",
    deleteProject: "Supprimer le projet",
    deleteLead:
        "Supprimer {name} efface ses événements, ses totaux et sa clé d’écriture. Cette action est irréversible.",
    typeToConfirm: "Saisissez <name>{name}</name> pour confirmer",
    deleteThis: "Supprimer ce projet",
    nameNotSaved: "Ce nom n’a pas pu être enregistré.",
    renamedTo: "Renommé en {name}.",
    confirmBeforeRotating: "Confirmez le changement avant de renouveler la clé.",
    keyNotRotated: "La clé n’a pas pu être renouvelée.",
    keyRotated:
        "Clé d’écriture renouvelée. Mettez à jour votre extrait d’installation pour continuer à envoyer des événements.",
    originsNotSaved: "Les domaines autorisés n’ont pas pu être enregistrés.",
    originsSaved: "Domaines autorisés enregistrés.",
    uninstallPageHeading: "Après une désinstallation",
    uninstallPageLabel: "Ouvrir cette page",
    uninstallPageHelp:
        "Quand quelqu’un retire votre extension, son navigateur ouvre cette page, s’il autorise les données d’utilisation : s’il les a refusées, le SDK efface le lien de désinstallation. AnalyticsTrend compte d’abord la désinstallation, puis l’y envoie sans aucun identifiant. Laissez vide pour une page blanche.",
    uninstallPageSaved: "Page de désinstallation enregistrée.",
    uninstallPageNotSaved: "La page de désinstallation n’a pas pu être enregistrée.",
    uninstallPageNeedsWrite:
        "Seuls les membres qui peuvent modifier le projet peuvent choisir cette page.",
    storageHeading: "Stockage",
    storageIsOff:
        "Le stockage est désactivé : rien n’est enregistré sur les appareils des visiteurs. Un visiteur n’est reconnu que pour une journée, donc la rétention, les nouveaux visiteurs et les visiteurs de retour, ainsi que les parcours et les entonnoirs qui passent minuit ne l’incluent pas.",
    storageIsOn:
        "Le stockage est activé : le script conserve un identifiant aléatoire dans le navigateur de chaque visiteur, donc la rétention et tous les autres rapports fonctionnent d’un jour à l’autre.",
    storageTurnOnEffect:
        'Le stockage activé conserve un identifiant aléatoire dans le navigateur de chaque visiteur. Dans l’UE et au Royaume-Uni, cela demande en général d’abord le consentement du visiteur : ne donnez data-storage="on" qu’aux visiteurs qui ont accepté. Chaque visiteur repart comme nouveau, puisque rien n’était enregistré pour le reconnaître.',
    storageTurnOffEffect:
        'Les visiteurs d’avant ne peuvent plus être reliés à personne ensuite, donc les cohortes de rétention cessent de grandir à partir d’aujourd’hui. Retirez aussi data-storage="on" de l’extrait : le script supprime alors l’ancien identifiant du navigateur de chaque visiteur à sa prochaine visite.',
    storageWhenLink: "Quand activer le stockage",
    storageConfirm: "Je comprends ce qui change",
    storageTurnOn: "Activer le stockage",
    storageTurnOff: "Désactiver le stockage",
    confirmBeforeStorage: "Confirmez le changement avant de modifier le stockage.",
    storageSaved: "Stockage enregistré.",
    storageNotSaved: "Le stockage n’a pas pu être enregistré.",
    storageNeedsWrite:
        "Seuls les membres qui peuvent modifier le projet peuvent changer le stockage.",
    storageSnippetStoresId:
        "L’extrait de ce site enregistre encore un identifiant. Mettez le script à jour, ou activez le stockage dans les paramètres du projet.",
    storageSnippetStoresNothing:
        'Le stockage est activé, mais l’extrait de ce site n’enregistre rien. Ajoutez data-storage="on" pour garder la rétention.',
    originNotAllowed: "Cette origine n’a pas pu être autorisée.",
    originAllowed: "{origin} est autorisée.",
    typeExactly: "Saisissez exactement {name} pour le supprimer.",
    notDeleted: "Le projet n’a pas pu être supprimé.",
    warningUnlisted:
        "Des événements sont arrivés de {count} domaines : {origins}. Si certains ne sont pas les vôtres, indiquez ceux qui le sont.",
    warningRefused:
        "{count} événements venant de {origins} ont été refusés. Si l’un d’eux est le vôtre, autorisez-le.",
    originNone: "Sans origine (pas un navigateur)",
    originOther: "Autres origines (au-delà des 50 comptées)",
    originFirefox: "Extensions Firefox",
    originSafari: "Extensions Safari",
    allowed: "Autorisée",
    allowNamed: "Autoriser {origin}",
    allow: "Autoriser",
    turnedAway: "Refusés",
    allowedExtensions: "Extensions autorisées",
    allowedDomains: "Domaines autorisés",
    onlyThese: "Seuls ceux-ci peuvent envoyer des événements à ce projet :",
    anySite: "N’importe quel site peut envoyer des événements à ce projet.",
    limitText:
        "Cela empêche la réutilisation de votre extrait sur le site de quelqu’un d’autre, et le trafic parasite venant de copies de votre extension. Cela ne peut pas arrêter quelqu’un qui envoie des événements depuis un script, car un script peut prétendre venir de n’importe quel domaine.",
    extensionIdsLabel: "ID d’extensions autorisés, un par ligne",
    domainsLabel: "Domaines autorisés, un par ligne",
    extensionIdsHint:
        "L’ID de 32 lettres tiré de l’adresse du Chrome Web Store ou d’Edge Add-ons. Une même extension a un ID différent dans chaque store : indiquez les deux.",
    domainsHint:
        "example.com autorise cet hôte. *.example.com autorise ses sous-domaines, mais pas example.com lui-même. Laissez vide pour accepter n’importe quel site.",
    acceptFirefoxSafari: "Accepter les événements de Firefox et Safari",
    firefoxSafariHint:
        "Cela laisse passer n’importe quelle extension Firefox ou Safari, pas seulement la vôtre, car leurs adresses changent à chaque installation.",
    save: "Enregistrer",
    seenCaption: "D’où sont venus les événements ces 30 derniers jours",
    origin: "Origine",
    events: "Événements",
    lastSeen: "Vu pour la dernière fois",
    status: "Statut",
    installWith: "Installer avec",
    npmPackage: "Paquet npm",
    scriptTag: "Balise script",
    webGuide: "Guide d’installation pour site web",
    chromeGuide: "Guide d’installation pour Chrome",
    firefoxGuide: "Guide d’installation pour Firefox",
    installPackage: "Installer le paquet",
    copyCommand: "Copier la commande",
    addToSite: "Ajoutez-le à votre site",
    addToBackground: "Ajoutez-le à votre script d’arrière-plan",
    copyCode: "Copier le code",
    singlePageApp:
        'Une application monopage ? Ajoutez <code>pageViews: "history"</code> à <code>init</code> et les changements de route comptent comme des pages vues.',
    callInitBackground:
        "Appelez initBackground au premier niveau du script d’arrière-plan, avant tout await.",
    checkItWorks: "Vérifiez que cela fonctionne",
    loadAPage: "Chargez une page de votre site.",
    runYourApp: "Lancez votre application.",
    openExtension: "Ouvrez votre extension.",
    firstEventAppears: "Son premier événement apparaît dans Activité récente en quelques secondes.",
    sendFromApp: "Envoyez des événements depuis votre application",
    anyApp: 'Toute application capable d’envoyer une requête HTTP : mobile, ordinateur, serveur ou jeu. Gardez un identifiant aléatoire par utilisateur, et indiquez <code>"location": false</code> quand un serveur envoie au nom d’un utilisateur.',
    appGuide: "Guide d’installation pour application",
    addTag: "Ajoutez la balise à chaque page",
    copyTag: "Copier la balise",
    inTheHead:
        "Dans le <code>{head}</code>. Elle compte une page vue au chargement et à chaque changement de route, d’elle-même. Gardez la version figée : le hachage d’intégrité ne correspond qu’à ce fichier.",
    declareManifest: "Déclarez-le dans votre manifeste",
    copyManifest: "Copier le manifeste",
    mergeManifest:
        "Fusionnez ceci dans votre <code>manifest.json</code>. Remplacez l’id par le vôtre, par exemple <code>name@yourdomain.com</code> : Firefox en exige un qu’aucun autre module n’utilise. <code>storage</code> est la seule autorisation dont le SDK a besoin. Firefox demande à l’installation si l’on accepte de partager des statistiques, et le SDK n’envoie rien sans accord.",
    preferScript: "Vous préférez une balise script ?",
    useScript: "Utiliser la balise script",
    // Installing from a platform.
    platformGuide: "Guide d’installation {platform}",
    installPlugin: "Installez l’extension",
    wordpressUpload:
        "Téléchargez le zip de l’extension depuis la <link>dernière version</link>. Dans WordPress, allez dans Extensions → Ajouter une extension → Téléverser une extension, choisissez le fichier, puis Installer maintenant et Activer.",
    wordpressFromStore:
        "Dans WordPress, allez dans Extensions → Ajouter une extension, cherchez AnalyticsTrend, puis choisissez Installer maintenant et Activer.",
    wordpressUploadInstead: "Ou téléversez le zip de la <link>dernière version</link>.",
    pasteKey: "Collez votre clé d’écriture",
    wordpressPasteKey:
        "Allez dans Réglages → AnalyticsTrend, collez cette clé et enregistrez. Les administrateurs et éditeurs connectés ne sont pas comptés : vérifiez depuis une fenêtre privée.",
    addTemplate: "Ajoutez le modèle",
    gtmImport:
        "Téléchargez <link>template.tpl</link>. Dans Tag Manager, allez dans Modèles → Modèles de balises → Nouveau, ouvrez le menu ⋮, choisissez Importer, sélectionnez le fichier et enregistrez.",
    gtmFromGallery:
        "Dans Tag Manager, allez dans Modèles → Modèles de balises → Rechercher dans la galerie, cherchez AnalyticsTrend et ajoutez-le à votre espace de travail.",
    gtmImportInstead: "Ou importez <link>template.tpl</link> à la main.",
    addGtmTag: "Ajoutez la balise",
    gtmTag: "Allez dans Balises → Nouvelle et choisissez AnalyticsTrend. Collez cette clé, choisissez le déclencheur Initialisation - Toutes les pages, puis envoyez le conteneur.",
    addWebflowApp: "Ajoutez l’app AnalyticsTrend",
    webflowFromApp:
        "Dans Webflow, ouvrez le panneau Apps, trouvez AnalyticsTrend dans la Marketplace et installez-la sur votre site. Elle demande cette clé, ajoute le script à chaque page et le retire si vous désinstallez l’app.",
    webflowPaidPlan:
        "Chez Webflow, le code personnalisé demande un forfait de site payant ou un forfait d’espace de travail payant.",
    publishSite: "Publiez votre site",
    webflowPublish:
        "Le code personnalisé ne s’exécute que sur le site publié : publiez-le avant de vérifier.",
    ghostHead:
        "Dans Ghost Admin, allez dans Settings → Code injection, collez ceci dans Site header et enregistrez.",
    usingFramework: "Vous utilisez un framework ?",
    codeLanguage: "Langage",
    codeOf: "Code {language}",
    fullExample:
        "<link>Voir l’exemple {language} complet</link>, avec la file d’attente et les nouvelles tentatives, sur GitHub.",
    trend14: "Tendance sur 14 jours",
    trendOf: "Tendance de {name}",
    finishSetup: "Terminer l’installation",
    // Importing history.
    importHistory: "Importer un historique",
    importPanelLead:
        "Reprenez votre historique depuis Google Analytics, Plausible ou Fathom, pour que vos graphiques continuent là où il s’arrête.",
    importNone: "Rien n’a encore été importé.",
    importSourceGa4: "Google Analytics",
    importSourcePlausible: "Plausible",
    importSourceFathom: "Fathom",
    importDays: "du {from} au {to}",
    importQueued: "En attente",
    importRunning: "Import en cours, {percent} effectués",
    importDone: "Importé",
    importFailed: "Arrêté",
    importWithheld: "Google a omis certains petits nombres pour protéger la vie privée.",
    importDelete: "Supprimer",
    importDeleted: "L’import a été supprimé, avec ses jours.",
    importNotDeleted: "L’import n’a pas pu être supprimé.",
    importWhatTitle: "Ce qui est importé",
    importCarries:
        "Les visiteurs, les pages vues, les visites, le taux de rebond et la durée des visites ; les pages et les pages d’entrée ; les canaux, les sources et les campagnes ; les pays, les régions, les appareils et les langues ; et le total quotidien de chaque événement.",
    importNotCarried:
        "Les entonnoirs, les parcours, la rétention, les versions et le chiffre d’affaires ne peuvent pas être importés, ni rien qui concerne une personne : les totaux des autres outils ne les contiennent pas.",
    importNumbers:
        "Les jours importés sont des totaux quotidiens additionnés. Un visiteur venu plusieurs jours importés compte une fois par jour : sur une période de jours importés, les visiteurs sont donc plus nombreux que dans l’autre outil. Les jours sont ceux du fuseau horaire de l’autre outil.",
    importStops:
        "L’historique s’arrête la veille du premier événement de ce projet, pour qu’aucun jour ne compte deux fois.",
    importFree: "Les imports sont gratuits et ne comptent jamais dans vos événements du mois.",
    importGoogleLead:
        "Connectez-vous avec Google et choisissez une propriété GA4. AnalyticsTrend la lit une fois, puis oublie l’accès.",
    importGoogleButton: "Se connecter avec Google",
    importGoogleOff: "Pas encore disponible sur ce serveur.",
    importProperty: "Propriété GA4",
    importHostname: "Site à importer",
    importHostnameLead:
        "Cette propriété a vu plusieurs sites. Choisissez celui que mesure ce projet.",
    importFirstDay: "Premier jour à importer",
    importFirstDayHint: "Laissez vide pour tout importer.",
    importStart: "Lancer l’import",
    importPlausibleLead:
        "Dans Plausible, ouvrez les réglages du site, puis Imports & Exports, et choisissez l’export CSV. Envoyez ici le fichier zip qu’il vous transmet, jusqu’à 50 Mo.",
    importFile: "Fichier d’export (.zip)",
    importUpload: "Envoyer et importer",
    importHostnames: "Cet export contient plusieurs sites ({hostnames}), importés ensemble.",
    importFathomLead:
        "Collez un jeton d’API Fathom (Settings, puis API) avec un accès en lecture. Il n’est conservé que pendant l’import, et chaque requête de l’import compte dans vos pages vues Fathom.",
    importToken: "Jeton d’API",
    importConnect: "Connecter",
    importSite: "Site Fathom",
    importOverlap: "Ces jours chevauchent votre import {source}. Le remplacer ?",
    importReplace: "Le remplacer",
    importReplaceUpload: "Remplacer un import que ces jours chevauchent",
    importStarted:
        "L’import a commencé. Il se poursuit en arrière-plan, et chaque admin reçoit un e-mail quand il se termine.",
    importBack: "Retour aux réglages",
    importChoose: "Choisissez une propriété",
    importGoogleRefused: "Google n’a pas donné l’accès : rien n’a été importé. Réessayez.",
    importDeleteNamed: "Supprimer l’import {source}",
    importTooLarge:
        "Ce fichier dépasse 50 Mo. Exportez une période plus courte depuis Plausible et envoyez chaque partie.",
    importTruncated:
        "Fathom renvoie au plus {rows} lignes par jour : les jours les plus chargés, les plus petites pages ou sources manquent.",
    // The Webflow app's page; each refusal as the API words it.
    webflowPageTitle: "Ajouter AnalyticsTrend à Webflow",
    webflowAddTitle: "Ajouter AnalyticsTrend à {site}",
    webflowPasteLead:
        "Collez la clé d’écriture de votre projet de site web. Elle figure sur la page d’installation du projet dans AnalyticsTrend et commence par wk_.",
    webflowKeyLabel: "Clé d’écriture",
    webflowAdd: "Ajouter à chaque page",
    webflowLinkEvents: "Compter les clics vers d’autres sites et les téléchargements de fichiers",
    webflowInstalledTitle: "AnalyticsTrend est sur {site}",
    webflowInstalledWith: "Ajouté avec <code>{key}</code>.",
    webflowInstalledLinks:
        "Il compte aussi les clics vers d’autres sites et les téléchargements de fichiers.",
    webflowChange: "Modifier",
    webflowRemove: "Retirer",
    webflowDoneTitle: "Ajouté à chaque page",
    webflowDoneLead:
        "Publiez votre site dans Webflow pour commencer à compter : le code personnalisé ne s’exécute que sur le site publié. Pour le modifier ou le retirer plus tard, rouvrez l’app depuis le panneau Apps de votre site.",
    webflowRemovedTitle: "Retiré de chaque page",
    webflowRemovedLead:
        "Publiez votre site dans Webflow pour retirer le script du site en ligne. AnalyticsTrend n’a plus accès à votre site.",
    webflowExpiredTitle: "Ouvrez de nouveau l’app depuis Webflow",
    webflowExpiredLead:
        "Cette page peut modifier votre site pendant une heure après que Webflow vous y a envoyé. Rouvrez l’app depuis le panneau Apps de votre site pour y revenir.",
    webflowOffTitle: "L’ajout depuis Webflow n’est pas disponible",
    webflowRefusedTitle: "Connexion à Webflow impossible",
    webflowOffRefusal:
        "L’ajout d’AnalyticsTrend depuis Webflow n’est pas disponible pour le moment. Réessayez plus tard, ou écrivez à info@analyticstrend.com.",
    webflowRefusedRefusal:
        "Webflow n’a pas donné accès à votre site. Ouvrez de nouveau l’app AnalyticsTrend depuis Webflow et autorisez l’accès.",
    webflowOneSiteRefusal:
        "Webflow a donné accès à plus d’un site. Ouvrez de nouveau l’app et n’autorisez l’accès qu’à un seul site.",
    webflowExpiredRefusal:
        "Cette connexion à Webflow a pris fin. Ouvrez de nouveau l’app AnalyticsTrend depuis Webflow.",
    webflowBadKeyRefusal:
        "Ce n’est pas une clé d’écriture. Copiez-la depuis la page d’installation de votre projet dans AnalyticsTrend : elle commence par wk_ suivi de 32 lettres et chiffres.",
    webflowNotWebsiteRefusal:
        "Cette clé d’écriture appartient à un projet d’extension ou d’app. Collez la clé d’un projet de site web.",
    webflowNoProjectRefusal:
        "Aucun projet n’a cette clé d’écriture. Vérifiez que vous l’avez copiée en entier.",
    webflowFailedRefusal: "Webflow n’a pas accepté la modification. Réessayez dans un instant.",
    webflowRateRefusal: "Trop de tentatives depuis ce réseau cette heure-ci. Réessayez plus tard.",
} satisfies Catalog<typeof en>;
