import type { Catalog } from "../../catalog.ts";
import type en from "../en/mail.ts";

export default {
    "frame.buttonNotWorking":
        "Le bouton ne fonctionne pas ? Collez ce lien dans votre navigateur :",
    "frame.sentBy": "Envoyé par AnalyticsTrend",
    "frame.because": "Vous recevez cet e-mail parce que {because}.",
    "frame.turnOff": "Le désactiver",
    "frame.chooseEmails": "Choisir vos e-mails",
    "late.preview": "Désolé, cet e-mail ne vous est jamais parvenu.",

    "confirmation.subject": "Confirmez votre e-mail pour AnalyticsTrend",
    "confirmation.title": "Confirmez votre e-mail",
    "confirmation.preview": "Confirmez-le sous 7 jours pour inviter des personnes.",
    "confirmation.created": "Quelqu’un a créé un identifiant AnalyticsTrend avec cette adresse.",
    "confirmation.createdLate":
        "Un identifiant AnalyticsTrend a été créé avec cette adresse le {day}, mais l’e-mail ne vous est jamais parvenu. Toutes nos excuses.",
    "confirmation.ifYou": "Si c’était vous, confirmez-le sous 7 jours.",
    "confirmation.button": "Confirmer mon e-mail",
    "confirmation.until":
        "D’ici là, vous pouvez utiliser le tableau de bord, mais vous ne pouvez inviter personne.",
    "confirmation.notYou": "Si ce n’était pas vous, ignorez cet e-mail.",

    "reset.subject": "Réinitialisez votre mot de passe AnalyticsTrend",
    "reset.title": "Réinitialisez votre mot de passe",
    "reset.previewHour": "Le lien fonctionne pendant l’heure qui vient.",
    "reset.previewDay": "Le lien fonctionne pendant les 24 heures qui viennent.",
    "reset.asked":
        "Quelqu’un a demandé à réinitialiser le mot de passe de ce compte AnalyticsTrend.",
    "reset.withinHour":
        "Pour choisir un nouveau mot de passe, ouvrez ce lien dans l’heure qui vient.",
    "reset.withinDay":
        "Pour choisir un nouveau mot de passe, ouvrez ce lien dans les 24 heures qui viennent.",
    "reset.askedLate":
        "Quelqu’un a demandé à réinitialiser le mot de passe de ce compte AnalyticsTrend le {day}, mais l’e-mail ne vous est jamais parvenu. Toutes nos excuses.",
    "reset.stillNeed":
        "Si vous en avez encore besoin, ouvrez ce lien dans les 24 heures qui viennent pour choisir un nouveau mot de passe.",
    "reset.button": "Choisir un nouveau mot de passe",
    "reset.notYou":
        "Si ce n’était pas vous, ignorez cet e-mail. Votre mot de passe n’a pas changé, et le lien cessera de fonctionner de lui-même.",
    "reset.notYouLate":
        "Si vous avez réglé cela depuis, ou si ce n’était pas vous, ignorez cet e-mail. Votre mot de passe n’a pas changé, et le lien cessera de fonctionner de lui-même.",

    "twoFactor.wasReset": "Votre connexion à deux facteurs a été réinitialisée",
    "twoFactor.setUpAgain":
        "À votre prochaine connexion, après votre mot de passe, vous configurerez de nouveau une application d’authentification.",
    "twoFactor.adminReset.lead":
        "Un Admin de {account} a réinitialisé la connexion à deux facteurs de cet identifiant AnalyticsTrend, et vous avez été déconnecté partout.",
    "twoFactor.adminReset.note":
        "Si vous ne vous y attendiez pas, demandez pourquoi aux Admins de ce compte.",
    "twoFactor.link.subject": "Réinitialisez la connexion à deux facteurs pour AnalyticsTrend",
    "twoFactor.link.heading": "Vous avez perdu votre application d’authentification ?",
    "twoFactor.link.lead":
        "Quelqu’un s’est connecté à cet identifiant AnalyticsTrend avec son mot de passe et a indiqué que l’application d’authentification était perdue.",
    "twoFactor.link.how":
        "Pour réinitialiser la connexion à deux facteurs, ouvrez ce lien dans l’heure qui vient. La réinitialisation attend ensuite 7 jours avant de prendre effet, et les Admins de vos comptes sont prévenus, pour que chacun d’eux puisse l’arrêter.",
    "twoFactor.link.button": "Réinitialiser la connexion à deux facteurs",
    "twoFactor.link.note":
        "Si ce n’était pas vous, ignorez cet e-mail et changez votre mot de passe : quelqu’un d’autre le connaît.",
    "twoFactor.scheduled.subject":
        "La connexion à deux facteurs de {login} sera réinitialisée le {day}",
    "twoFactor.scheduled.heading": "Une réinitialisation à deux facteurs est en attente",
    "twoFactor.scheduled.lead":
        "{login} a indiqué avoir perdu son application d’authentification et a demandé à réinitialiser la connexion à deux facteurs. Elle sera supprimée le {day}, et la personne la configurera de nouveau à sa prochaine connexion.",
    "twoFactor.scheduled.cancel":
        "Si cela ne vous semble pas normal, annulez-la dans Membres d’ici là.",
    "twoFactor.scheduled.button": "Ouvrir Membres",
    "twoFactor.cancelled.subject": "Votre réinitialisation à deux facteurs a été annulée",
    "twoFactor.cancelled.lead":
        "La réinitialisation de la connexion à deux facteurs en attente pour cet identifiant AnalyticsTrend a été annulée, par une connexion avec un code valide ou par un Admin de votre compte.",
    "twoFactor.cancelled.nothing":
        "Rien n’a changé : connectez-vous avec votre application d’authentification comme avant.",
    "twoFactor.done.subjectFor": "La connexion à deux facteurs de {login} a été réinitialisée",
    "twoFactor.done.heading": "La connexion à deux facteurs a été réinitialisée",
    "twoFactor.done.leadFor":
        "La connexion à deux facteurs de {login} a été réinitialisée. La personne la configurera de nouveau à sa prochaine connexion.",
    "twoFactor.done.lead":
        "La connexion à deux facteurs de cet identifiant AnalyticsTrend a été réinitialisée, et vous avez été déconnecté partout.",

    "domainDecision.approved.subject": "{domain} est vérifié pour {account}",
    "domainDecision.approved.title": "{domain} est vérifié",
    "domainDecision.approved.preview": "{account} est désormais une organisation.",
    "domainDecision.approved.lead":
        "Un opérateur d’AnalyticsTrend a approuvé {domain} : {account} est désormais une organisation.",
    "domainDecision.approved.external":
        "Les membres et les invitations à toute autre adresse sont marqués Externe.",
    "domainDecision.declined.subject": "{domain} n’a pas été approuvé pour {account}",
    "domainDecision.declined.title": "{domain} n’a pas été approuvé",
    "domainDecision.declined.preview": "{domain} pour {account}",
    "domainDecision.declined.lead":
        "Un opérateur d’AnalyticsTrend a refusé {domain} pour {account}, pour la raison suivante :",
    "domainDecision.declined.dns":
        "Vous pouvez toujours le vérifier sans approbation en publiant son enregistrement DNS.",
    "domainDecision.button": "Ouvrir Domaines",

    "invitation.subject": "Rejoignez {account} sur AnalyticsTrend",
    "invitation.title": "Rejoignez {account}",
    "invitation.previewRead": "{inviter} vous a invité, avec un accès Lecture.",
    "invitation.previewWrite": "{inviter} vous a invité, avec un accès Écriture.",
    "invitation.previewAdmin": "{inviter} vous a invité, avec un accès Admin.",
    "invitation.leadRead":
        "{inviter} vous a invité à rejoindre {account} sur AnalyticsTrend, avec un accès Lecture, pour consulter chaque rapport.",
    "invitation.leadWrite":
        "{inviter} vous a invité à rejoindre {account} sur AnalyticsTrend, avec un accès Écriture, pour consulter chaque rapport et créer des projets.",
    "invitation.leadAdmin":
        "{inviter} vous a invité à rejoindre {account} sur AnalyticsTrend, avec un accès Admin, pour consulter chaque rapport, créer des projets, et gérer le compte et ses membres.",
    "invitation.within": "Pour accepter, ouvrez ce lien sous 7 jours.",
    "invitation.button": "Accepter l’invitation",
    "invitation.once":
        "Il ne fonctionne qu’une fois, et seulement pour {email}. Si vous n’avez pas encore d’identifiant AnalyticsTrend, vous choisirez un mot de passe en l’ouvrant.",
    "invitation.notExpecting":
        "Si vous ne vous y attendiez pas, ignorez cet e-mail. Rien ne se passe tant que vous n’ouvrez pas le lien.",

    "billing.page": "Facturation",
    "billing.button": "Ouvrir Facturation",
    "billing.keep":
        "Vos projets et vos clés d’écriture restent, donc les mêmes installations continuent de pointer vers eux.",
    "billing.again": "Choisissez une offre et la collecte reprend dans les mêmes projets.",
    "billing.trialEnding.title": "L’essai gratuit de {account} se termine le {day}",
    "billing.trialEnding.lead":
        "L’essai gratuit de {account} se termine le {day}. Choisissez une offre dans Facturation pour continuer à collecter des événements.",
    "billing.trialEnding.time":
        "Après l’essai, tout continue de fonctionner pendant 30 jours : vous avez le temps de décider.",
    "billing.trialEnded.title": "L’essai gratuit de {account} est terminé",
    "billing.trialEnded.lead":
        "L’essai gratuit de {account} s’est terminé sans offre. Tout continue de fonctionner jusqu’au {day}.",
    "billing.trialEnded.after":
        "Ensuite, les nouveaux événements ne sont plus enregistrés. Choisissez une offre dans Facturation pour continuer la collecte.",
    "billing.stopped.title": "{account} a cessé de collecter des événements",
    "billing.stopped.lead":
        "{account} n’a pas d’offre, donc les nouveaux événements ne sont plus enregistrés.",
    "billing.stopped.kept":
        "Vos rapports conservent tout ce qui a été collecté jusqu’ici. Choisissez une offre et la collecte reprend dans les mêmes projets.",
    "billing.stopped.removal":
        "Si aucune offre n’est choisie, les données seront supprimées le {day}.",
    "billing.finalWarning.title": "Les données de {account} seront supprimées le {day}",
    "billing.finalWarning.lead":
        "{account} n’a toujours pas d’offre, donc ses événements et ses rapports seront supprimés le {day}.",
    "billing.finalWarning.before": "Choisissez une offre d’ici là pour tout conserver.",
    "billing.removed.title": "Les données de {account} ont été supprimées",
    "billing.removed.lead":
        "{account} est resté 60 jours sans offre, donc ses événements et ses rapports ont été supprimés.",
    "billing.welcomeBack.title": "{account} envoie toujours des événements",
    "billing.welcomeBack.lead":
        "Des événements arrivent toujours pour {account}, mais il n’a pas d’offre, donc ils ne sont pas enregistrés.",
    "billing.welcomeBack.again":
        "Choisissez une offre et la collecte reprend dans les mêmes projets, sans rien réinstaller.",
    "billing.paymentFailed.title": "Un paiement pour {account} n’est pas passé",
    "billing.paymentFailed.lead":
        "Le dernier paiement de l’offre de {account} n’est pas passé. Rien n’a encore changé.",
    "billing.paymentFailed.card":
        "Mettez à jour la carte dans Facturation. Le prestataire de paiement réessaiera.",

    "usage.page": "Offre et utilisation",
    "usage.button": "Ouvrir Offre et utilisation",
    "usage.paused.title": "{account} a mis la collecte d’événements en pause",
    "usage.paused.trialLead":
        "{account} a envoyé {events} événements ce mois-ci, au-delà des {pause} où l’essai gratuit met la collecte en pause.",
    "usage.paused.planLead":
        "{account} a envoyé {events} événements ce mois-ci, au-delà des {pause} où son offre {plan} met la collecte en pause.",
    "usage.paused.trialUntil":
        "Les nouveaux événements ne sont pas enregistrés jusqu’au {day}. Tout ce qui a déjà été collecté est conservé.",
    "usage.paused.planUntil":
        "Les nouveaux événements ne sont pas enregistrés jusqu’au {day}, ou jusqu’à ce que le compte passe à une offre supérieure. Tout ce qui a déjà été collecté est conservé.",
    "usage.over.title": "{account} dépasse les événements de son offre {plan}",
    "usage.over.lead":
        "{account} a envoyé {events} événements ce mois-ci, plus que les {limit} qu’inclut son offre {plan}.",
    "usage.over.still":
        "Les événements sont encore collectés jusqu’à {pause}. Au-delà, la collecte est en pause jusqu’au {day}, ou jusqu’à ce que le compte passe à une offre supérieure.",
    "usage.over.fits":
        "Il a aussi dépassé le mois dernier. À ce rythme, l’offre {fits} convient, avec {fitsEvents} événements par mois.",
    "usage.over.largest":
        "Il a aussi dépassé le mois dernier, et utilise plus que les {largest} événements par mois de la plus grande offre.",
    "usage.near.title": "{account} a utilisé 80 % de ses événements ce mois-ci",
    "usage.near.lead":
        "{account} a envoyé {events} événements ce mois-ci, soit 80 % des {limit} qu’inclut son offre {plan}.",
    "usage.near.nothing":
        "Rien ne change pour l’instant. Au-delà de {limit}, les événements sont encore collectés jusqu’à {pause}, puis la collecte est en pause jusqu’au {day}.",

    "kind.web": "Site web",
    "kind.extension": "Extension de navigateur",
    "kind.app": "Application",
    "kindText.web": "site web",
    "kindText.extension": "extension de navigateur",
    "kindText.app": "application",
    "duration.hours": { one: "{count} heure", many: "{count} heures", other: "{count} heures" },
    "duration.days": { one: "{count} jour", many: "{count} jours", other: "{count} jours" },
    "duration.both": "{days} et {hours}",

    "noEvents.because": "l’alerte d’absence d’événements est activée pour vous dans {account}",
    "noEvents.subject": "Aucun événement de {project} depuis 24 heures",
    "noEvents.title": "Aucun événement de {project}",
    "noEvents.preview": "Aucun événement depuis le {when}.",
    "noEvents.lead": "{project}, dans {account}, n’a reçu aucun événement depuis le {when}.",
    "noEvents.causes":
        "Il en recevait tous les quelques jours auparavant. Les causes habituelles sont une version qui a cessé d’envoyer, une clé d’écriture renouvelée sans mettre à jour l’installation, ou une fiche retirée d’une boutique.",
    "noEvents.button": "Voir les derniers événements",
    "noEvents.eventsPage": "Les derniers événements",
    "noEvents.setup": "Configuration et clé d’écriture",
    "noEvents.onceMore": "Vous serez prévenu une fois de plus, quand les événements reviendront.",
    "resumed.subject": "Les événements arrivent de nouveau pour {project}",
    "resumed.title": "Les événements arrivent de nouveau",
    "resumed.preview": "Après {duration} sans aucun.",
    "resumed.lead":
        "{project}, dans {account}, reçoit de nouveau des événements, après {duration} sans aucun.",
    "resumed.button": "Ouvrir la vue d’ensemble de {project}",
    "resumed.overviewPage": "Sa vue d’ensemble",

    "spike.because": "l’alerte de pic de trafic est activée pour vous dans {account}",
    "spike.subjectVisitors": {
        one: "{project} compte {count} visiteur aujourd’hui, {times} fois sa journée habituelle",
        many: "{project} compte {count} visiteurs aujourd’hui, {times} fois sa journée habituelle",
        other: "{project} compte {count} visiteurs aujourd’hui, {times} fois sa journée habituelle",
    },
    "spike.subjectUsers": {
        one: "{project} compte {count} utilisateur aujourd’hui, {times} fois sa journée habituelle",
        many: "{project} compte {count} utilisateurs aujourd’hui, {times} fois sa journée habituelle",
        other: "{project} compte {count} utilisateurs aujourd’hui, {times} fois sa journée habituelle",
    },
    "spike.titleVisitors": {
        one: "{project} compte {count} visiteur aujourd’hui",
        many: "{project} compte {count} visiteurs aujourd’hui",
        other: "{project} compte {count} visiteurs aujourd’hui",
    },
    "spike.titleUsers": {
        one: "{project} compte {count} utilisateur aujourd’hui",
        many: "{project} compte {count} utilisateurs aujourd’hui",
        other: "{project} compte {count} utilisateurs aujourd’hui",
    },
    "spike.leadVisitors": {
        one: "{project}, dans {account}, a eu {count} visiteur jusqu’ici aujourd’hui, en UTC : {times} fois sa journée habituelle de {usual} sur les quatre dernières semaines.",
        many: "{project}, dans {account}, a eu {count} visiteurs jusqu’ici aujourd’hui, en UTC : {times} fois sa journée habituelle de {usual} sur les quatre dernières semaines.",
        other: "{project}, dans {account}, a eu {count} visiteurs jusqu’ici aujourd’hui, en UTC : {times} fois sa journée habituelle de {usual} sur les quatre dernières semaines.",
    },
    "spike.leadUsers": {
        one: "{project}, dans {account}, a eu {count} utilisateur jusqu’ici aujourd’hui, en UTC : {times} fois sa journée habituelle de {usual} sur les quatre dernières semaines.",
        many: "{project}, dans {account}, a eu {count} utilisateurs jusqu’ici aujourd’hui, en UTC : {times} fois sa journée habituelle de {usual} sur les quatre dernières semaines.",
        other: "{project}, dans {account}, a eu {count} utilisateurs jusqu’ici aujourd’hui, en UTC : {times} fois sa journée habituelle de {usual} sur les quatre dernières semaines.",
    },
    "spike.preview": "{times} fois sa journée habituelle.",
    "spike.cameFrom": "D’où ils venaient : {list}.",
    "spike.landed": "Où ils sont arrivés : {list}.",
    "spike.button": "Voir aujourd’hui dans le tableau de bord",
    "spike.dashboardPage": "Aujourd’hui dans le tableau de bord",
    "spike.bots":
        "Un pic venu de nulle part peut aussi être du trafic automatisé. Vous serez prévenu au plus une fois par jour.",

    "weekly.because": "vous avez activé le rapport hebdomadaire de {account}",
    "weekly.subject": "{account} : votre semaine sur AnalyticsTrend",
    "weekly.title": "Votre semaine chez {account}",
    "weekly.preview": {
        one: "{count} projet, {range}",
        many: "{count} projets, {range}",
        other: "{count} projets, {range}",
    },
    "weekly.range": "du {from} au {to}",
    "weekly.textHeading": "{account}, la semaine {range}",
    "weekly.days": "jours en UTC, comme dans votre tableau de bord",
    "weekly.quiet": "Aucun événement cette semaine.",
    "weekly.visitors": "Visiteurs",
    "weekly.users": "Utilisateurs",
    "weekly.events": "Événements",
    "weekly.topEvents": "Principaux événements",
    "weekly.topSources": "Principales sources",
    "weekly.installs": "Installations",
    "weekly.installsApp": "Installations (premières ouvertures)",
    "weekly.uninstalls": "Désinstallations",
    "weekly.same": "comme la semaine précédente",
    "weekly.up": "en hausse de {percent} sur la semaine précédente",
    "weekly.down": "en baisse de {percent} sur la semaine précédente",
    "weekly.open": "Ouvrir la semaine de {project} →",
    "weekly.direct": "Direct",
    // An import's end, to every Admin of the account.
    "import.source.ga4": "Google Analytics",
    "import.source.plausible": "Plausible",
    "import.source.fathom": "Fathom",
    "import.done.subject": "Votre historique {source} est dans {project}",
    "import.done.heading": "Historique importé",
    "import.done.lead":
        "AnalyticsTrend a importé l’historique de {project} depuis {source}, du {from} au {until}. Il apparaît dans tous les rapports, ombré et marqué de sa provenance.",
    "import.done.numbers":
        "Les jours importés sont des totaux quotidiens additionnés : sur plusieurs jours importés, les visiteurs sont donc plus nombreux que ce que {source} affiche pour les mêmes jours.",
    "import.done.withheld":
        "Google a omis certains petits nombres pour protéger la vie privée : quelques lignes de l’historique importé manquent donc.",
    "import.button": "Ouvrir l’import",
    "import.failed.subject": "L’import depuis {source} dans {project} n’a pas abouti",
    "import.failed.heading": "L’import s’est arrêté",
    "import.failed.importSignedOut":
        "{source} n’autorise plus AnalyticsTrend à lire les données : rien n’a été conservé. Reconnectez-vous et relancez l’import.",
    "import.failed.importQuota":
        "{source} nous a trop souvent demandé de ralentir et l’import n’a pas pu aboutir : rien n’a été conservé. Réessayez plus tard.",
    "import.failed.importInterrupted":
        "Une mise à jour d’AnalyticsTrend a interrompu l’import : rien n’a été conservé. Envoyez de nouveau le fichier.",
    "import.failed.importFailed":
        "Un problème est survenu pendant la lecture depuis {source} : rien n’a été conservé. Réessayez plus tard.",
    "import.failed.importNoDays":
        "{source} n’avait rien pour les jours demandés : rien n’a été importé. Vérifiez la propriété ou le site, ou choisissez un premier jour plus ancien.",
} satisfies Catalog<typeof en>;
