import type { Catalog } from "../../catalog.ts";
import type en from "../en/auth.ts";

export default {
    email: "E-mail",
    password: "Mot de passe",
    createAccount: "Créer un compte",
    createAnAccount: "Créer un compte",
    somethingWrong: "Une erreur s’est produite",
    backToSignIn: "Retour à la connexion",

    signupTitle: "Créer votre compte",
    alreadyHave: "Vous avez déjà un compte ? <signin>Connectez-vous</signin>.",
    inviteCode: "Code d’invitation",
    // A self-hosted copy's signup (lib/site.tsx).
    setupCode: "Code de configuration",
    setupCodeHint: "Le serveur l’a affiché dans son journal au démarrage.",
    signupClosed:
        "Les inscriptions sont fermées ici. Demandez une invitation à un admin de votre équipe.",
    runBy: "Cette copie d’AnalyticsTrend est gérée par {organisation}, responsable de vos données.",
    accountName: "Nom du compte",
    passwordRule: "Au moins 12 caractères.",
    leaveBlank: "Laissez ce champ vide",
    productNews: "M’envoyer de temps en temps des nouvelles du produit",
    acceptsTerms:
        "Créer un compte vaut acceptation des <terms>conditions</terms> et de la <privacy>politique de confidentialité</privacy>.",
    couldNotCreate: "Le compte n’a pas pu être créé.",
    tooManySignups:
        "Deux comptes ont déjà été créés depuis ce réseau aujourd’hui. Réessayez demain, ou demandez à un collègue de vous inviter.",

    signInTitle: "Se connecter",
    forgotPassword: "Mot de passe oublié ?",
    newHere: "Nouveau ici ? <signup>Créez un compte</signup>.",
    wrongEmailOrPassword: "L’e-mail ou le mot de passe est incorrect",
    passwordChanged: "Votre mot de passe a été changé. Connectez-vous avec le nouveau.",
    tookTooLong: "Cela a pris trop de temps. Connectez-vous à nouveau.",

    forgotTitle: "Réinitialiser votre mot de passe",
    remembered: "Il vous revient ? <signin>Connectez-vous</signin>.",
    resetSent:
        "Si un compte utilise cette adresse, un lien pour choisir un nouveau mot de passe est en route. Il fonctionne pendant une heure. Vérifiez vos indésirables s’il n’est pas arrivé d’ici quelques minutes.",
    forgotLead:
        "Saisissez l’e-mail avec lequel vous vous êtes inscrit, et nous vous enverrons un lien pour choisir un nouveau mot de passe.",
    sendLink: "Envoyer le lien",
    enterSignupEmail: "Saisissez l’adresse e-mail avec laquelle vous vous êtes inscrit",
    newPasswordTitle: "Choisir un nouveau mot de passe",
    linkExpiredAsk: "Lien expiré ? <request>Demandez-en un nouveau</request>.",
    newPassword: "Nouveau mot de passe",
    newPasswordRule:
        "Au moins 12 caractères. Tous les appareils connectés avec l’ancien mot de passe seront déconnectés.",
    setNewPassword: "Enregistrer le nouveau mot de passe",
    linkIncomplete:
        "Ce lien est incomplet. Ouvrez à nouveau le lien de l’e-mail, ou <request>demandez-en un nouveau</request>.",
    resetFailed: "Cela n’a pas fonctionné. Demandez un nouveau lien et réessayez.",

    codeTitle: "Saisissez votre code",
    useAppCode: "Utiliser plutôt un code de l’application",
    useRecoveryCode: "Utiliser plutôt un code de récupération",
    lostAuthenticator: "Authentificateur perdu ?",
    recoveryLead:
        "Saisissez l’un des codes de récupération enregistrés lors de la configuration de la connexion à deux facteurs. Chacun ne sert qu’une fois.",
    codeLead:
        "Ouvrez votre application d’authentification ou votre gestionnaire de mots de passe et saisissez le code à 6 chiffres d’AnalyticsTrend.",
    recoveryCode: "Code de récupération",
    code: "Code",
    trustBrowser: "Faire confiance à ce navigateur pendant 30 jours",
    trustDescription:
        "Le code ne sera plus demandé ici d’ici là. À laisser décoché sur un ordinateur partagé.",
    continue: "Continuer",

    setupTitle: "Configurer la connexion à deux facteurs",
    setupLead:
        "Chaque identifiant AnalyticsTrend demande un code d’une application d’authentification en plus du mot de passe. Cela prend une minute.",
    scanStep:
        "<strong>Scannez ceci</strong> avec votre application d’authentification ou votre gestionnaire de mots de passe.",
    qrLabel: "Code QR pour votre application d’authentification",
    orEnterKey: "Ou saisissez cette clé",
    copyKey: "Copier la clé",
    enterCodeStep: "<strong>Saisissez le code</strong> qu’elle affiche.",
    turnOn: "Activer la connexion à deux facteurs",
    saveCodesTitle: "Enregistrez vos codes de récupération",
    saveCodesLead:
        "Si vous perdez votre authentificateur, chaque code vous connecte une fois. C’est la seule fois où ils s’affichent.",
    recoveryCodes: "Codes de récupération",
    recoveryCodesFile: "Codes de récupération AnalyticsTrend",
    copy: "Copier",
    download: "Télécharger",
    savedThem: "Je les ai enregistrés en lieu sûr",
    continueToDashboard: "Continuer vers le tableau de bord",

    checkEmailTitle: "Vérifiez vos e-mails",
    emailedLead:
        "Nous avons envoyé un lien à votre adresse e-mail. Une fois que vous l’aurez confirmé, la connexion à deux facteurs sera retirée au bout de 7 jours, et vous la configurerez à nouveau à votre prochaine connexion.",
    emailedAdmins:
        "Chaque Admin de vos comptes est prévenu, et chacun peut l’annuler. Vous aussi, en vous connectant avec un code d’ici là.",
    emailedWait:
        "C’est l’attente qui protège : quelqu’un qui n’a que votre mot de passe et votre boîte mail ne peut pas entrer plus tôt.",
    resetWaitingTitle: "Une réinitialisation est déjà en attente",
    removedOn:
        "La connexion à deux facteurs de cet identifiant sera retirée le {day}, et vous la configurerez à nouveau à votre prochaine connexion.",
    adminsWereTold:
        "Chaque Admin de vos comptes a été prévenu, et chacun peut l’annuler. Vous aussi, en vous connectant avec un code d’ici là.",
    backToCode: "Retour au code",
    useRecoveryLead:
        "<recovery>Utilisez un code de récupération</recovery>, l’un des dix enregistrés lors de la configuration.",
    askAdminLead:
        "Ou demandez à un Admin de votre compte de la réinitialiser depuis Membres. Vous la configurerez ensuite à votre prochaine connexion.",
    resetByEmailLead:
        "Ou réinitialisez-la par e-mail. Nous envoyons un lien à votre adresse ; une fois confirmé, la connexion à deux facteurs est retirée au bout de 7 jours, et chaque Admin de vos comptes est prévenu. L’attente protège votre compte de quelqu’un qui n’a que votre mot de passe.",
    noEmailEither:
        "Si vous n’avez plus accès à votre messagerie non plus, récupérez d’abord votre adresse e-mail.",
    emailResetLink: "M’envoyer un lien de réinitialisation",
    couldNotSend: "L’envoi n’a pas pu se faire. Réessayez dans un instant.",

    linkExpiredTitle: "Ce lien a expiré",
    linkExpiredLead:
        "Il avait plus d’une heure, ou a déjà servi. Connectez-vous et choisissez à nouveau Authentificateur perdu ? pour en recevoir un nouveau.",
    resetIsWaitingTitle: "La réinitialisation est en attente",
    resetTwoFactorTitle: "Réinitialiser la connexion à deux facteurs",
    resetFor:
        "Pour <strong>{email}</strong>. La connexion à deux facteurs est retirée 7 jours après votre confirmation, et chaque Admin de vos comptes est prévenu, pour que chacun puisse l’arrêter.",
} satisfies Catalog<typeof en>;
