import type { Catalog } from "../../catalog.ts";
import type en from "../en/errors.ts";

export default {
    notSignedIn: "Non connecté",
    signupFieldsWithCode: "Le code d’invitation, l’e-mail et le nom du compte sont obligatoires",
    signupFields: "L’e-mail et le nom du compte sont obligatoires",
    notAnEmail: "Cela ne ressemble pas à une adresse e-mail",
    passwordTooShort: "Le mot de passe doit comporter au moins {min} caractères",
    accountExists: "Un compte existe déjà pour cet e-mail",
    inviteInvalid: "Ce code d’invitation n’est pas valide",
    signupClosed:
        "Les inscriptions sont fermées ici. Demandez une invitation à un admin de votre équipe.",
    setupCodeInvalid:
        "Ce code de configuration n’est pas le bon. Le serveur l’a affiché dans son journal au démarrage.",
    wrongEmailOrPassword: "L’e-mail ou le mot de passe est incorrect",
    tooManySignIns: "Trop de tentatives de connexion. Réessayez dans 15 minutes.",
    enterSignupEmail: "Saisissez l’adresse e-mail avec laquelle vous vous êtes inscrit",
    resetLinkExpired:
        "Ce lien de réinitialisation a expiré ou a déjà été utilisé. Demandez-en un nouveau.",
    sendOnBoolean: "Envoyez on : true ou false",
    wrongCode: "Ce code n’est pas le bon. Les codes changent toutes les 30 secondes.",
    signInAgain: "Reconnectez-vous",
    tooManyCodes: "Trop de codes. Réessayez plus tard.",
    setUpFirst: "Configurez d’abord la connexion à deux facteurs",
    alreadySetUp: "La connexion à deux facteurs est déjà configurée",
    scanFirst: "Scannez d’abord le code",
    tooManyEmails: "Trop d’e-mails. Réessayez dans une heure.",
    linkExpired: "Ce lien a expiré ou a déjà été utilisé.",
    startAgain: "Recommencez depuis Compte → Général",
    notALanguage: "Choisissez l’anglais, le français, l’espagnol, le portugais ou l’allemand",
    notFound: "Introuvable",

    noSuchProject: "Projet introuvable",
    noSuchAccount: "Compte introuvable",
    notInAnyAccount: "Vous ne faites partie d’aucun compte",
    roleIsRead: "Votre rôle dans {account} est Lecture",
    roleIsWrite: "Votre rôle dans {account} est Écriture",
    roleIsAdmin: "Votre rôle dans {account} est Admin",

    confirmLinkDead: "Ce lien a expiré ou a déjà été utilisé.",
    threeLinksToday:
        "Trois liens ont été envoyés aujourd’hui. Vérifiez votre dossier de spam, ou réessayez demain.",
    emailNotSent: "L’e-mail n’a pas pu être envoyé. Réessayez dans quelques minutes.",
    noSuchLogin: "Identifiant introuvable",
    typeEmailToDelete: "Saisissez exactement votre e-mail pour supprimer votre identifiant",
    deleteAccountsFirst: "Supprimez d’abord ces comptes : vous en êtes le seul admin",
    noSuchMember: "Membre introuvable",
    resetOwnOnGeneral: "Réinitialisez la vôtre dans Compte → Général",
    memberOfOtherAccounts:
        "Cette personne appartient aussi à un compte que vous n’administrez pas. Elle peut réinitialiser elle-même son application d’authentification depuis la page de connexion.",
    nameRequired: "Le nom est obligatoire, jusqu’à {max} caractères",
    inviteCodeRequired: "Un code d’invitation est obligatoire tant qu’AnalyticsTrend est en bêta",
    chooseTimeZone: "Choisissez un fuseau horaire dans la liste",
    typeAccountToDelete: "Saisissez exactement {account} pour le supprimer",
    accountNotDeletedNow:
        "Le compte n’a pas pu être supprimé pour le moment. Rien n’a été retiré. Réessayez dans quelques minutes.",
    sendRoleOrTokens: "Envoyez un role ou tokensAllowed.",
    roleChoice: "Le rôle doit être read, write ou admin",
    mustBeBoolean: "{field} doit être true ou false",
    lastAdmin: "{account} a besoin d’au moins un admin. Nommez d’abord quelqu’un d’autre admin.",
    unsubscribeInvalid: "Ce lien de désinscription n’est pas valide",

    noSuchInvitation: "Invitation introuvable",
    addressHasLogin:
        "Cette adresse a déjà un identifiant. Connectez-vous pour rejoindre le compte.",
    invitationClosed: "Cette invitation a expiré ou a été retirée. Demandez-en une nouvelle.",
    invitationIsFor: "Cette invitation est destinée à {email}",
    confirmBeforeInviting: "Confirmez votre adresse e-mail avant d’inviter qui que ce soit.",
    markedExternal: "{email} est hors de {domains} et sera marqué Externe.",
    alreadyMember: "{email} est déjà membre",
    betaFull:
        "Avec l’essai gratuit, un compte réunit au plus {limit} personnes, invitations en attente comprises. Retirez une invitation ou un membre d’abord.",
    teamFull:
        "Ce compte réunit au plus {limit} personnes, invitations en attente comprises. Retirez une invitation ou un membre d’abord.",

    noSuchDomain: "Domaine introuvable",
    checkedMomentsAgo: {
        one: "Vérifié il y a un instant. Réessayez dans {count} seconde.",
        many: "Vérifié il y a un instant. Réessayez dans {count} secondes.",
        other: "Vérifié il y a un instant. Réessayez dans {count} secondes.",
    },
    enterDomain: "Saisissez un domaine, comme acme.com",
    justTheDomain: "Saisissez seulement le domaine, comme acme.com",
    ipNotDomain: "Une adresse IP n’est pas un domaine",
    domainNeedsDot: "Un domaine contient au moins un point, comme acme.com",
    domainOnAccount: "{domain} est déjà sur ce compte",
    domainVerified: "{domain} est déjà vérifié",
    domainPending: "{domain} attend déjà une approbation",
    publicProvider:
        "{domain} est un fournisseur d’e-mail public et ne peut pas appartenir à une organisation.",

    choosePlan: "Choisissez starter, growth, pro ou scale",
    chooseInterval: "Choisissez month ou year",
    chooseBillingCurrency: "Choisissez usd, cad ou eur",
    billingNotOpen: "La facturation n’est pas encore ouverte",
    noSubscription: "Ce compte n’a pas d’abonnement à gérer",
    signatureMismatch: "La signature ne correspond pas",

    projectKind: "Le type doit être 'web', 'extension' ou 'app'",
    originsList: "allowedOrigins doit être une liste",
    uninstallPageInvalid:
        "La page doit être une adresse https, comme https://example.com/au-revoir",
    uninstallPageKind: "Seul un projet d’extension a une page de désinstallation",
    appAnyOrigin: "Une app accepte les requêtes de partout : sa clé d’écriture est son identifiant",
    originExtensionId:
        "{entry} : un ID d’extension compte 32 lettres de a à p, comme dans l’adresse de sa page sur la boutique",
    originDomainRule: "{entry} : saisissez un domaine comme example.com ou *.example.com",
    originWildcard: "{entry} : un joker doit être suivi d’un domaine, comme *.example.com",
    originsAtMost: "Au plus {max} entrées",
    originNotListable:
        "Cette origine ne peut pas être listée ; utilisez le réglage Firefox et Safari",
    noSuchToken: "Jeton introuvable",
    tokensNotAllowed: "Aucun Admin ne vous a autorisé les jetons d’accès dans ce compte.",
    tokenKind: "Le type doit être read ou manage.",
    manageTokenRole:
        "Seuls les membres Écriture et Admin peuvent créer un jeton qui crée des projets et modifie les objectifs et les entonnoirs.",
    tokenExpiry: "L’expiration doit être 1w, 2w, 1m ou 6m.",
    maxTokens: "Vous pouvez avoir au plus {max} jetons dans ce compte. Révoquez-en un d’abord.",
    oauthInvalidClient:
        "Cette application n’a pas pu être identifiée, elle ne peut donc pas se connecter.",
    oauthInvalidRedirect:
        "Cette application a demandé à vous renvoyer vers une adresse qu’elle n’a pas enregistrée, elle ne peut donc pas se connecter.",
    oauthBadRequest: "Ce lien de connexion est incomplet. Recommencez depuis votre application.",
    oauthTooMany: "Trop de demandes de connexion d’une application. Réessayez plus tard.",
    demoBusy: "La démo est occupée. Réessayez dans un instant.",
    exportRunning: "Un export est déjà en cours.",

    noSuchGoal: "Objectif introuvable",
    noSuchFunnel: "Entonnoir introuvable",
    nameLength: "Le nom doit comporter de 1 à {max} caractères.",
    maxGoals: "Un projet peut avoir au plus {max} objectifs.",
    goalExists: "Un objectif nommé « {name} » existe déjà.",
    goalInFunnel: "Cet objectif est une étape de l’entonnoir « {name} ».",
    revenueBoth: "Le revenu a besoin d’une propriété et d’une devise.",
    revenueOwnProperty: "Le revenu vient d’une de vos propriétés, pas d’une qui commence par $.",
    propertyNameLength: "Un nom de propriété compte au plus {max} caractères.",
    chooseCurrency: "Choisissez une devise dans la liste.",
    goalNeedsNameRule: "Un objectif a besoin d’un nom et d’une règle.",
    revenueEventOnly: "Seul un objectif d’événement peut avoir un revenu.",
    pagesWebsiteOnly: "Seul un site web a des pages dont faire un objectif.",
    pageStartsSlash: "Une page commence par /.",
    pageLength: "Une page compte au plus {max} caractères.",
    pageStar: "Un * ne peut que terminer une page, pour inclure tout ce qui se trouve sous elle.",
    screensAppOnly: "Seule une app a des écrans dont faire un objectif.",
    screenNeedsName: "Un objectif d’écran a besoin du nom d’un écran.",
    screenLength: "Un écran compte au plus {max} caractères.",
    screenStar:
        "Un * ne peut que terminer un écran, pour inclure tous les écrans qui commencent ainsi.",
    goalKinds: "Un objectif est un événement, une page ou un écran.",
    eventNameRule:
        "Un nom d’événement compte de 1 à 64 lettres minuscules, chiffres et traits de soulignement.",
    engagementNotGoal:
        "page_engagement est le signal du SDK pour le temps visible, il ne peut donc pas être un objectif.",
    propertyBoth: "Une propriété a besoin d’un nom et d’une valeur.",
    reservedProperties:
        "Parmi les propriétés qu’AnalyticsTrend ajoute, seules $host, $file et $form peuvent être utilisées.",
    propertyValueLength: "Une valeur de propriété compte au plus {max} caractères.",
    funnelWindow: "La fenêtre doit être 1h, 1d ou 7d.",
    funnelSteps: "Un entonnoir compte de {min} à {max} étapes.",
    differentGoals: "Chaque étape doit être un objectif différent.",
    projectGoals: "Chaque étape doit être un des objectifs de ce projet.",
    maxFunnels: "Un projet peut avoir au plus {max} entonnoirs.",
    funnelExists: "Un entonnoir nommé « {name} » existe déjà.",

    limitRange: "limit doit être entre 1 et {max}",
    dimensionOneOf: "dimension doit être l’une de {dimensions}",
    dimensionRegion: "la dimension region a besoin d’un filtre sur country",
    funnelRequired: "funnel est obligatoire",
    modeChoice: "mode doit être entry, after ou before",
    depthRange: "depth doit être entre {min} et {max}",
    rowsRange: "rows doit être entre {min} et {max}",
    hideAtMost: "hide accepte au plus {max} étapes",
    hiddenStepLength: "chaque étape masquée compte de 1 à {max} caractères",
    throughAtMost: "through accepte au plus {max} étapes",
    modeNeedsAnchor: "le mode {mode} a besoin d’une étape ou d’un objectif",
    anchorHidden: "l’étape où un parcours commence ou finit ne peut pas être masquée",
    weeksPositive: "weeks doit être un entier positif",
    filterShape: "filter doit être dimension:valeur, avec une dimension parmi {dimensions}",
    filterValueLength: "les valeurs de filter comptent de 1 à {max} caractères",
    filterNotSet:
        "la valeur de filter (not set) ne s’applique qu’aux balises channel, source et campaign",
    filterOnce: "filter ne peut nommer chaque dimension qu’une fois",
    filterRegion: "un filtre sur region a besoin d’un filtre sur country",
    fromToTogether: "from et to doivent être donnés ensemble",
    fromDate: "from doit être une date (AAAA-MM-JJ)",
    toDate: "to doit être une date (AAAA-MM-JJ)",
    fromAfterTo: "from ne doit pas être après to",
    fromBeforeCreated: "from ne doit pas être avant la création du projet",
    toAfterToday: "to ne doit pas être après aujourd’hui",
    rangeChoice: "range doit être 7, 30, 90, 365 ou all",
    // Importing history.
    importWebOnly: "Seul un projet de site web peut importer un historique",
    importGoogleOff: "L’import depuis Google Analytics n’est pas configuré sur ce serveur",
    importGoogleDenied: "Google n’a pas donné l’accès : rien n’a été importé. Réessayez.",
    importNoSuch: "Cet import n’existe pas",
    importOverlaps: "Ces jours chevauchent un import déjà présent",
    importFathomToken: "Fathom a refusé ce jeton d’API. Vérifiez-le et collez-le de nouveau.",
    importNotPlausible: "Ce n’est pas un export Plausible : il n’a pas de fichier des visiteurs",
    importTooLarge: "Ce fichier dépasse 50 Mo, ou dépasserait 150 Mo une fois décompressé",
    importUnreadable:
        "Ce fichier n’a pas pu être lu. Téléchargez de nouveau l’export depuis Plausible.",
    importRate: "Trop d’imports ont été lancés cette heure-ci. Réessayez plus tard.",
    importTooMany: "Un projet contient au plus 5 imports. Supprimez-en un d’abord.",
    importBusy: "Un import est déjà en cours pour ce projet. Attendez qu’il se termine.",
    importProperty: "Cette connexion ne peut pas lire cette propriété ou ce site",
    importBadDay: "Le premier jour doit être une date comme 2023-01-31",
    importNoDays:
        "Il n’y a rien à importer depuis ce premier jour : il est après le dernier jour que ce projet peut importer",
    // Adding the script from Webflow.
    webflowOff:
        "L’ajout d’AnalyticsTrend depuis Webflow n’est pas disponible pour le moment. Réessayez plus tard, ou écrivez à info@analyticstrend.com.",
    webflowRefused:
        "Webflow n’a pas donné accès à votre site. Ouvrez de nouveau l’app AnalyticsTrend depuis Webflow et autorisez l’accès.",
    webflowOneSite:
        "Webflow a donné accès à plus d’un site. Ouvrez de nouveau l’app et n’autorisez l’accès qu’à un seul site.",
    webflowExpired:
        "Cette connexion à Webflow a pris fin. Ouvrez de nouveau l’app AnalyticsTrend depuis Webflow.",
    webflowBadKey:
        "Ce n’est pas une clé d’écriture. Copiez-la depuis la page d’installation de votre projet dans AnalyticsTrend : elle commence par wk_ suivi de 32 lettres et chiffres.",
    webflowNotWebsite:
        "Cette clé d’écriture appartient à un projet d’extension ou d’app. Collez la clé d’un projet de site web.",
    webflowNoProject:
        "Aucun projet n’a cette clé d’écriture. Vérifiez que vous l’avez copiée en entier.",
    webflowFailed: "Webflow n’a pas accepté la modification. Réessayez dans un instant.",
    webflowRate: "Trop de tentatives depuis ce réseau cette heure-ci. Réessayez plus tard.",
} satisfies Catalog<typeof en>;
