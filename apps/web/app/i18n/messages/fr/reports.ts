import type { Catalog } from "../../catalog.ts";
import type en from "../en/reports.ts";

export default {
    getFirstEvent: "Recevez votre premier événement",
    perDay: "{people} par jour",
    perWeek: "{people} par semaine",
    perMonth: "{people} par mois",
    noEventFigures:
        "Avec un filtre, les événements sont conservés 90 jours : cette période n’a donc aucun chiffre d’événements.",
    eventFiguresFrom:
        "Les chiffres d’événements sont comptés à partir du {day} : avec un filtre, les événements sont conservés 90 jours.",
    events: "Événements",
    notKept: "Non conservés pour cette période",
    since: "Depuis le {day}",
    newVisitors: "Nouveaux visiteurs",
    dayOnlyOnceADay: "Les visiteurs comptés sans rien enregistrer sont comptés une fois par jour.",
    newNeedsStoredId:
        "Seuls les visiteurs dont un identifiant est enregistré peuvent être nouveaux.",
    installsFirstOpens: "Installations (premières ouvertures)",
    installs: "Installations",
    activeToday: "Actifs aujourd’hui",
    soFarUtc: "jusqu’ici · {day}, UTC",
    activeLastDay: "Actifs le dernier jour",
    dayUtc: "{day}, UTC",
    uninstalls: "Désinstallations",
    average: "Moyenne",
    topEvents: "Principaux événements",
    eventsKeptRecent:
        "Avec un filtre, les événements ne sont conservés que pour les 90 derniers jours.",
    event: "Événement",
    seeAllEvents: "Voir tous les événements",
    recentActivity: "Activité récente",
    live: "En direct",
    filtersDoNotApply:
        "Les derniers événements de tous les visiteurs : les filtres ne s’appliquent pas ici.",
    noEventsYet: "Aucun événement pour l’instant.",
    latestCaption: "Les derniers événements reçus, du plus récent au plus ancien",
    seeEveryEvent: "Voir chaque événement",
    topCountries: "Principaux pays",
    country: "Pays",
    wordCountry: "pays",
    seeAllCountries: "Voir tous les pays",
    topScreens: "Principaux écrans",
    screen: "Écran",
    screenViews: "Vues d’écran",
    seeAllScreens: "Voir tous les écrans",
    topPages: "Principales pages",
    page: "Page",
    pageViews: "Pages vues",
    seeAllPages: "Voir toutes les pages",
    liveFootnote:
        "Les chiffres de visiteurs et l’activité récente sont en direct. Les nombres d’événements sont totalisés toutes les heures : les plus récents peuvent mettre jusqu’à une heure à apparaître.",
    noDeviceData: "Aucune donnée d’appareil sur cette période pour l’instant.",
    browser: "Navigateur",
    operatingSystem: "Système d’exploitation",
    device: "Appareil",
    wordBrowser: "navigateur",
    wordSystem: "système",
    wordDeviceType: "type d’appareil",
    wordDevice: "appareil",
    whyDeviceApp:
        "leur application n’en a déclaré aucun, ils sont venus avant qu’il soit enregistré, ou ils ont été envoyés depuis un serveur",
    whyDeviceWeb:
        "ils sont venus avant qu’il soit enregistré, ou ont été envoyés depuis un serveur",
    seeAllDevices: "Voir tous les appareils",
    noVersionsRecorded: "Aucune version enregistrée sur cette période.",
    howToSendVersion: "Comment envoyer une version",
    version: "Version",
    wordVersion: "version",
    seeAllVersions: "Voir toutes les versions",

    pagesNotKept:
        "Avec un filtre, les pages vues sont conservées 90 jours : aucune ne peut être comptée pour cette période.",
    screensNotKept:
        "Avec un filtre, les vues d’écran sont conservées 90 jours : aucune ne peut être comptée pour cette période.",
    pagesNothingYet:
        "Rien sur cette période pour l’instant. Les pages vues sont comptées toutes les heures : celles de la dernière heure apparaissent plus tard.",
    screensNothingYet:
        "Rien sur cette période pour l’instant. Les vues d’écran sont comptées toutes les heures : celles de la dernière heure apparaissent plus tard.",
    pagesMore: {
        one: "Et {count} page de plus, avec {views} pages vues au total.",
        many: "Et {count} pages de plus, avec {views} pages vues au total.",
        other: "Et {count} pages de plus, avec {views} pages vues au total.",
    },
    screensMore: {
        one: "Et {count} écran de plus, avec {views} vues d’écran au total.",
        many: "Et {count} écrans de plus, avec {views} vues d’écran au total.",
        other: "Et {count} écrans de plus, avec {views} vues d’écran au total.",
    },
    pagesPeopleFrom:
        "Les {people} sont comptés à partir du {day} : qui a vu quelle page est conservé 90 jours.",
    screensPeopleFrom:
        "Les {people} sont comptés à partir du {day} : qui a vu quel écran est conservé 90 jours.",
    pagesCountedFrom:
        "Comptées à partir du {day} : avec un filtre, les pages vues sont conservées 90 jours.",
    screensCountedFrom:
        "Comptées à partir du {day} : avec un filtre, les vues d’écran sont conservées 90 jours.",

    groupBy: "Regrouper par",
    channels: "Canaux",
    sources: "Sources",
    mediums: "Supports",
    campaigns: "Campagnes",
    contents: "Contenus",
    terms: "Termes",
    wordChannel: "canal",
    wordSource: "source",
    wordMedium: "support",
    wordCampaign: "campagne",
    wordContent: "contenu",
    wordTerm: "terme",
    wordChannels: "canaux",
    wordSources: "sources",
    wordMediums: "supports",
    wordCampaigns: "campagnes",
    wordContents: "contenus",
    wordTerms: "termes",
    eventNotCounted:
        "Avec un filtre, les événements sont conservés 90 jours : {event} ne peut pas être compté pour cette période.",
    noVisitorsYet: "Aucun visiteur sur cette période pour l’instant.",
    visitorsBy: "Visiteurs par {dimension}",
    sourcesCaption: "Visiteurs par {dimension}, du plus grand nombre de visiteurs au plus petit",
    sourcesCaptionEvent:
        "Visiteurs et {event} par {dimension}, du plus grand nombre de visiteurs au plus petit",
    versus: "par rapport {previous}",
    pagesOf: "Pages de {list}",
    conversionRateDefinition:
        "Le taux de conversion est la part des visites quotidiennes au cours desquelles {event} a eu lieu : parmi les jours où un visiteur est arrivé par ce chemin, la proportion de ceux où il l’a fait.",
    directMeans:
        "<strong>(direct)</strong> signifie que la visite n’indiquait aucune provenance : adresse saisie, favori, ou application qui masque la destination de ses liens.",
    notSetTag:
        "<strong>(not set)</strong> signifie que le lien n’avait pas de balise utm_{tag}, que la visite date d’avant l’enregistrement des balises, ou que la capture automatique était désactivée.",
    notSetSource:
        "<strong>(not set)</strong> signifie que la source est inconnue : la visite date d’avant l’enregistrement des sources, ou la capture automatique était désactivée.",
    visitDefinition:
        "Une visite est l’activité d’un visiteur jusqu’à 30 minutes sans rien. Le taux de rebond est la part des visites qui n’ont vu qu’une page, n’ont rien fait d’autre et, quand la page l’a signalé, sont restées moins de 10 secondes.",
    sourcesFootnote:
        "Les visiteurs sont en direct. Les totaux d’événements et les taux de conversion sont comptés toutes les heures : les événements les plus récents peuvent mettre jusqu’à une heure à apparaître ici.",

    referringSites: "Sites référents",
    site: "Site",
    wordSite: "site",
    noReferrerNote:
        "Les visites sans site référent (adresse saisie, favori ou simple lien balisé) se trouvent dans <sources>Sources</sources>.",
    landingPages: "Pages d’arrivée",

    everyEvent: "Tous les événements",
    noEventsSetup:
        "Aucun événement pour l’instant. <setup>Terminez l’installation</setup> pour commencer à en envoyer.",
    noneCounted:
        "Avec un filtre, les événements sont conservés 90 jours : aucun ne peut être compté pour cette période.",
    busiestEvents: "Événements les plus fréquents",
    wordEvents: "événements",
    nothingYetHourly:
        "Rien sur cette période pour l’instant. Les totaux sont comptés toutes les heures : les événements reçus dans la dernière heure apparaissent d’abord dans les derniers événements ci-dessous.",
    moreNames: {
        one: "Et {count} nom de plus, avec {events} événements au total.",
        many: "Et {count} noms de plus, avec {events} événements au total.",
        other: "Et {count} noms de plus, avec {events} événements au total.",
    },
    eventsCountedFrom:
        "Comptés à partir du {day} : avec un filtre, les événements sont conservés 90 jours.",
    latestEvents: "Derniers événements",
    nothingReceived: "Rien de reçu pour l’instant.",
    latestCaptionCount: "Les {count} derniers événements reçus, du plus récent au plus ancien",

    locationReports: "Rapports sur les lieux",
    countries: "Pays",
    languages: "Langues",
    language: "Langue",
    wordLanguage: "langue",
    whyLocation:
        "ils sont venus avant qu’il soit enregistré, ont refusé de le partager, ou ont été envoyés depuis un serveur",
    whyLanguage:
        "ils sont venus avant que les langues soient enregistrées, ou leur navigateur n’en a envoyé aucune",
    languagesFrom: "Les langues sont enregistrées depuis le {day}.",
    mapByCountry: "Carte des {people} par pays",
    mapByRegion: "Carte des {people} par région",
    world: "← Monde",
    regionsOf: "Régions : {country}",
    region: "Région",
    wordRegion: "région",
    regionsListed:
        "Les régions sont enregistrées pour 21 pays, ceux où la base de localisation nomme les États, provinces et territoires de façon fiable. <link>Quels pays</link>",

    browsers: "Navigateurs",
    operatingSystems: "Systèmes d’exploitation",
    deviceType: "Type d’appareil",
    deviceTypes: "Types d’appareil",
    deviceReports: "Rapports sur les appareils",

    shareByVersion: "Part des {people} par version",
    lastDay: "{title}, le dernier jour : {values}",
    lastWeek: "{title}, la dernière semaine : {values}",
    lastMonth: "{title}, le dernier mois : {values}",
    versionShare: "{version} {value}",
    versionNoData: "{version} aucune donnée",
    otherVersions: "Autres versions",
    newest: "La plus récente",
    newestVersion: "{version} (la plus récente)",
    noVersionsInRange: "Aucune version sur cette période.",
    whyVersion:
        "leur application n’en a envoyé aucune, ou ils sont venus avant que les versions soient conservées",
    theGoal: "l’objectif",
    shareOfPeople: "% des {people}",

    when: "Quand",
    details: "Détails",
    visitor: "Visiteur",
    unknown: "Inconnu",
    pagesOfLatest: "Pages des derniers événements",
    mapLoading: "Chargement de la carte",
    mapFailed: "La carte n’a pas pu être chargée.",
    mapNone: "Aucun",
    mapLegend: "Légende : {title}",
    mapNothing: "Pas de {unit} à afficher sur la carte pour cette période.",
    mapCredit: "Formes : Natural Earth",
    mapSummary: "{title} : {places} ; {top} en tête, avec {count}",
    mapEmpty: "{title} : pas de {unit} pour cette période",
    mapCountries: { one: "{count} pays", many: "{count} pays", other: "{count} pays" },
    mapRegions: { one: "{count} région", many: "{count} régions", other: "{count} régions" },
    mapCountriesMissing: {
        one: "{count} pays avec des {unit} est trop petit pour être dessiné à cette échelle ; il figure dans le tableau.",
        many: "{count} pays avec des {unit} sont trop petits pour être dessinés à cette échelle ; ils figurent dans le tableau.",
        other: "{count} pays avec des {unit} sont trop petits pour être dessinés à cette échelle ; ils figurent dans le tableau.",
    },
    mapRegionsMissing: {
        one: "{count} région avec des {unit} n’a pas de forme sur cette carte ; elle figure dans le tableau.",
        many: "{count} régions avec des {unit} n’ont pas de forme sur cette carte ; elles figurent dans le tableau.",
        other: "{count} régions avec des {unit} n’ont pas de forme sur cette carte ; elles figurent dans le tableau.",
    },
} satisfies Catalog<typeof en>;
