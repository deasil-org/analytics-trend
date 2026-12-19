import type { Catalog } from "../../catalog.ts";
import type en from "../en/reports.ts";

export default {
    getFirstEvent: "Empfangen Sie Ihr erstes Ereignis",
    perDay: "{people} pro Tag",
    perWeek: "{people} pro Woche",
    perMonth: "{people} pro Monat",
    noEventFigures:
        "Mit einem Filter werden Ereignisse 90 Tage aufbewahrt, daher hat dieser Zeitraum keine Ereigniszahlen.",
    eventFiguresFrom:
        "Ereigniszahlen werden ab dem {day} gezählt: Mit einem Filter werden Ereignisse 90 Tage aufbewahrt.",
    events: "Ereignisse",
    notKept: "Für diesen Zeitraum nicht aufbewahrt",
    since: "Seit dem {day}",
    newVisitors: "Neue Besucher",
    dayOnlyOnceADay: "Besucher, die ohne Speichern gezählt werden, werden einmal pro Tag gezählt.",
    newNeedsStoredId: "Nur Besucher mit einer gespeicherten ID können neu sein.",
    installsFirstOpens: "Installationen (erste Starts)",
    installs: "Installationen",
    activeToday: "Heute aktiv",
    soFarUtc: "bisher · {day}, UTC",
    activeLastDay: "Am letzten Tag aktiv",
    dayUtc: "{day}, UTC",
    uninstalls: "Deinstallationen",
    average: "Durchschnitt",
    topEvents: "Häufigste Ereignisse",
    eventsKeptRecent: "Mit einem Filter werden Ereignisse nur für die letzten 90 Tage aufbewahrt.",
    event: "Ereignis",
    seeAllEvents: "Alle Ereignisse ansehen",
    recentActivity: "Letzte Aktivität",
    live: "Live",
    filtersDoNotApply: "Die neuesten Ereignisse aller Besucher: Filter gelten hier nicht.",
    noEventsYet: "Noch keine Ereignisse.",
    latestCaption: "Die zuletzt empfangenen Ereignisse, neueste zuerst",
    seeEveryEvent: "Jedes Ereignis ansehen",
    topCountries: "Häufigste Länder",
    country: "Land",
    wordCountry: "Land",
    seeAllCountries: "Alle Länder ansehen",
    topScreens: "Häufigste Bildschirme",
    screen: "Bildschirm",
    screenViews: "Bildschirmaufrufe",
    seeAllScreens: "Alle Bildschirme ansehen",
    topPages: "Häufigste Seiten",
    page: "Seite",
    pageViews: "Seitenaufrufe",
    seeAllPages: "Alle Seiten ansehen",
    liveFootnote:
        "Besucherzahlen und letzte Aktivität sind live. Ereignisse werden stündlich summiert, daher kann es bis zu einer Stunde dauern, bis die neuesten dort erscheinen.",
    noDeviceData: "In diesem Zeitraum gibt es noch keine Gerätedaten.",
    browser: "Browser",
    operatingSystem: "Betriebssystem",
    device: "Gerät",
    wordBrowser: "Browser",
    wordSystem: "System",
    wordDeviceType: "Gerätetyp",
    wordDevice: "Gerät",
    whyDeviceApp:
        "ihre App hat keines angegeben, sie kamen, bevor es erfasst wurde, oder sie wurden von einem Server gesendet",
    whyDeviceWeb: "sie kamen, bevor es erfasst wurde, oder wurden von einem Server gesendet",
    seeAllDevices: "Alle Geräte ansehen",
    noVersionsRecorded: "In diesem Zeitraum wurden keine Versionen erfasst.",
    howToSendVersion: "So senden Sie eine Version",
    version: "Version",
    wordVersion: "Version",
    seeAllVersions: "Alle Versionen ansehen",

    pagesNotKept:
        "Mit einem Filter werden Seitenaufrufe 90 Tage aufbewahrt, daher kann für diesen Zeitraum keiner gezählt werden.",
    screensNotKept:
        "Mit einem Filter werden Bildschirmaufrufe 90 Tage aufbewahrt, daher kann für diesen Zeitraum keiner gezählt werden.",
    pagesNothingYet:
        "In diesem Zeitraum gibt es noch nichts. Seitenaufrufe werden stündlich gezählt, die der letzten Stunde erscheinen später.",
    screensNothingYet:
        "In diesem Zeitraum gibt es noch nichts. Bildschirmaufrufe werden stündlich gezählt, die der letzten Stunde erscheinen später.",
    pagesMore: {
        one: "Und {count} weitere Seite, mit zusammen {views} Seitenaufrufen.",
        other: "Und {count} weitere Seiten, mit zusammen {views} Seitenaufrufen.",
    },
    screensMore: {
        one: "Und {count} weiterer Bildschirm, mit zusammen {views} Bildschirmaufrufen.",
        other: "Und {count} weitere Bildschirme, mit zusammen {views} Bildschirmaufrufen.",
    },
    pagesPeopleFrom:
        "{people} werden ab dem {day} gezählt: Wer welche Seite gesehen hat, wird 90 Tage aufbewahrt.",
    screensPeopleFrom:
        "{people} werden ab dem {day} gezählt: Wer welchen Bildschirm gesehen hat, wird 90 Tage aufbewahrt.",
    pagesCountedFrom:
        "Gezählt ab dem {day}: Mit einem Filter werden Seitenaufrufe 90 Tage aufbewahrt.",
    screensCountedFrom:
        "Gezählt ab dem {day}: Mit einem Filter werden Bildschirmaufrufe 90 Tage aufbewahrt.",

    groupBy: "Gruppieren nach",
    channels: "Kanäle",
    sources: "Quellen",
    mediums: "Medien",
    campaigns: "Kampagnen",
    contents: "Inhalte",
    terms: "Begriffe",
    wordChannel: "Kanal",
    wordSource: "Quelle",
    wordMedium: "Medium",
    wordCampaign: "Kampagne",
    wordContent: "Inhalt",
    wordTerm: "Begriff",
    wordChannels: "Kanälen",
    wordSources: "Quellen",
    wordMediums: "Medien",
    wordCampaigns: "Kampagnen",
    wordContents: "Inhalten",
    wordTerms: "Begriffen",
    eventNotCounted:
        "Mit einem Filter werden Ereignisse 90 Tage aufbewahrt, daher kann {event} für diesen Zeitraum nicht gezählt werden.",
    noVisitorsYet: "In diesem Zeitraum gibt es noch keine Besucher.",
    visitorsBy: "Besucher nach {dimension}",
    sourcesCaption: "Besucher nach {dimension}, meiste Besucher zuerst",
    sourcesCaptionEvent: "Besucher und {event} nach {dimension}, meiste Besucher zuerst",
    versus: "gegenüber {previous}",
    pagesOf: "Seiten der {list}",
    conversionRateDefinition:
        "Die Conversion-Rate ist der Anteil der täglichen Besuche, in denen {event} stattfand: von den Tagen, an denen ein Besucher auf diesem Weg kam, der Anteil, an dem er es tat.",
    directMeans:
        "<strong>(direct)</strong> bedeutet, dass der Besuch ohne Hinweis auf eine Herkunft kam: eingetippt, aus einem Lesezeichen oder aus einer App, die verbirgt, wohin ihre Links führen.",
    notSetTag:
        "<strong>(not set)</strong> bedeutet, dass der Link kein utm_{tag}-Tag hatte, der Besuch vor dem Erfassen der Tags kam oder die automatische Erfassung ausgeschaltet war.",
    notSetSource:
        "<strong>(not set)</strong> bedeutet, dass die Quelle unbekannt ist: Der Besuch kam vor dem Erfassen der Quellen oder bei ausgeschalteter automatischer Erfassung.",
    visitDefinition:
        "Ein Besuch ist die Aktivität eines Besuchers, bis 30 Minuten ohne Aktivität vergehen. Die Absprungrate ist der Anteil der Besuche, die eine Seite sahen, nichts anderes taten und, wo die Seite es meldete, unter 10 Sekunden blieben.",
    sourcesFootnote:
        "Besucher sind live. Ereignissummen und Conversion-Raten werden stündlich gezählt, daher kann es bis zu einer Stunde dauern, bis die neuesten Ereignisse hier erscheinen.",

    referringSites: "Verweisende Websites",
    site: "Website",
    wordSite: "Website",
    noReferrerNote:
        "Besuche ohne verweisende Website (eingetippt, aus einem Lesezeichen oder nur über einen getaggten Link) finden Sie unter <sources>Quellen</sources>.",
    landingPages: "Landingpages",

    everyEvent: "Alle Ereignisse",
    noEventsSetup:
        "Noch keine Ereignisse. <setup>Schließen Sie die Einrichtung ab</setup>, um welche zu senden.",
    noneCounted:
        "Mit einem Filter werden Ereignisse 90 Tage aufbewahrt, daher kann für diesen Zeitraum keines gezählt werden.",
    busiestEvents: "Häufigste Ereignisse",
    wordEvents: "Ereignisse",
    nothingYetHourly:
        "In diesem Zeitraum gibt es noch nichts. Summen werden stündlich gezählt, daher erscheinen Ereignisse der letzten Stunde zuerst unten bei den neuesten Ereignissen.",
    moreNames: {
        one: "Und {count} weiterer Name, mit zusammen {events} Ereignissen.",
        other: "Und {count} weitere Namen, mit zusammen {events} Ereignissen.",
    },
    eventsCountedFrom:
        "Gezählt ab dem {day}: Mit einem Filter werden Ereignisse 90 Tage aufbewahrt.",
    latestEvents: "Neueste Ereignisse",
    nothingReceived: "Noch nichts empfangen.",
    latestCaptionCount: "Die letzten {count} empfangenen Ereignisse, neueste zuerst",

    locationReports: "Standortberichte",
    countries: "Länder",
    languages: "Sprachen",
    language: "Sprache",
    wordLanguage: "Sprache",
    whyLocation:
        "sie kamen, bevor er erfasst wurde, wollten ihn nicht teilen oder wurden von einem Server gesendet",
    whyLanguage: "sie kamen, bevor Sprachen erfasst wurden, oder ihr Browser hat keine gesendet",
    languagesFrom: "Sprachen werden seit dem {day} erfasst.",
    mapByCountry: "Karte der {people} nach Land",
    mapByRegion: "Karte der {people} nach Region",
    world: "← Welt",
    regionsOf: "Regionen: {country}",
    region: "Region",
    wordRegion: "Region",
    regionsListed:
        "Regionen werden für 21 Länder erfasst, in denen die Standortdatenbank Bundesstaaten, Provinzen und Territorien zuverlässig benennt. <link>Welche Länder</link>",

    browsers: "Browser",
    operatingSystems: "Betriebssysteme",
    deviceType: "Gerätetyp",
    deviceTypes: "Gerätetypen",
    deviceReports: "Geräteberichte",

    shareByVersion: "Anteil der {people} nach Version",
    lastDay: "{title}, am letzten Tag: {values}",
    lastWeek: "{title}, in der letzten Woche: {values}",
    lastMonth: "{title}, im letzten Monat: {values}",
    versionShare: "{version} {value}",
    versionNoData: "{version} keine Daten",
    otherVersions: "Andere Versionen",
    newest: "Neueste",
    newestVersion: "{version} (neueste)",
    noVersionsInRange: "In diesem Zeitraum gibt es keine Versionen.",
    whyVersion: "ihre App hat keine gesendet, oder sie kamen, bevor Versionen aufbewahrt wurden",
    theGoal: "das Ziel",
    shareOfPeople: "% der {people}",

    when: "Wann",
    details: "Details",
    visitor: "Besucher",
    unknown: "Unbekannt",
    pagesOfLatest: "Seiten der neuesten Ereignisse",
    mapLoading: "Karte wird geladen",
    mapFailed: "Die Karte konnte nicht geladen werden.",
    mapNone: "Keine",
    mapLegend: "Legende: {title}",
    mapNothing: "Keine {unit} in diesem Zeitraum für die Karte.",
    mapCredit: "Formen: Natural Earth",
    mapSummary: "{title}: {places}; vorn {top}, mit {count}",
    mapEmpty: "{title}: keine {unit} in diesem Zeitraum",
    mapCountries: { one: "{count} Land", other: "{count} Länder" },
    mapRegions: { one: "{count} Region", other: "{count} Regionen" },
    mapCountriesMissing: {
        one: "{count} Land mit {unit} ist in diesem Maßstab zu klein zum Zeichnen; es steht in der Tabelle.",
        other: "{count} Länder mit {unit} sind in diesem Maßstab zu klein zum Zeichnen; sie stehen in der Tabelle.",
    },
    mapRegionsMissing: {
        one: "{count} Region mit {unit} hat auf dieser Karte keine Form; sie steht in der Tabelle.",
        other: "{count} Regionen mit {unit} haben auf dieser Karte keine Form; sie stehen in der Tabelle.",
    },
} satisfies Catalog<typeof en>;
