import type { Catalog } from "../../catalog.ts";
import type en from "../en/projects.ts";

export default {
    projectIsOne: "Ein Projekt ist eine Website oder eine Browsererweiterung.",
    projectsCount: {
        one: "{count} Projekt · letzte 7 Tage",
        other: "{count} Projekte · letzte 7 Tage",
    },
    noProjectsYet: "Noch keine Projekte",
    createFirst: "Erstellen Sie Ihr erstes Projekt",
    createFirstLead:
        "Geben Sie ihm einen Namen, sagen Sie, ob es eine Website oder eine Browsererweiterung ist, und Sie erhalten einen Schreibschlüssel und ein Installations-Snippet, in dem der Schlüssel schon steht. Ereignisse erscheinen hier Sekunden nach dem ersten Seitenaufruf.",
    createAProject: "Ein Projekt erstellen",
    noProjectsShared:
        "In diesem Konto wurden noch keine Projekte mit Ihnen geteilt. Ein Admin kann welche hinzufügen.",
    backToProjects: "Zurück zu Ihren Projekten",
    onePerProduct:
        "Ein Projekt pro Website, Erweiterung oder App. Sie können so viele erstellen, wie Sie brauchen.",
    roleAskAdmin:
        "Ihre Rolle in {account} ist {role}. Bitten Sie einen Admin um die Rolle Schreiben, um Projekte zu erstellen.",
    projectName: "Projektname",
    projectNameHint: "Der Name, unter dem Ihr Team es kennt. Sie können ihn später ändern.",
    whatMeasuring: "Was messen Sie?",
    aWebsite: "Eine Website",
    websiteHint:
        "Seitenaufrufe, Quellen und Ziele, per Script-Tag, npm, WordPress oder Google Tag Manager.",
    anExtension: "Eine Browsererweiterung",
    extensionHint:
        "Chrome und Firefox, sicher für Manifest V3, mit gezählten Installationen und Deinstallationen.",
    anApp: "Eine App",
    appHint: "Mobil, Desktop, Server oder Spiel, mit Ereignissen über HTTP.",
    createProject: "Projekt erstellen",
    nextStep: "Danach: der Schreibschlüssel des Projekts und wie Sie es installieren.",
    couldNotCreate: "Das Projekt konnte nicht erstellt werden.",
    writeKey: "Schreibschlüssel",
    public: "Öffentlich",
    copyKey: "Schlüssel kopieren",
    publicByDesign:
        "Bewusst öffentlich: Er kann nur Ereignisse an dieses Projekt senden, sie aber nie lesen. Er ist in clientseitigem Code sicher. Um ihn zu ersetzen, gehen Sie zu <settings>Einstellungen</settings>.",
    install: "Installation",
    name: "Name",
    rename: "Umbenennen",
    kind: "Art",
    created: "Erstellt",
    projectId: "Projekt-ID",
    rotateConfirm:
        "Ich verstehe, dass Ereignisse mit dem alten Schlüssel nicht mehr angenommen werden",
    rotateKey: "Schreibschlüssel erneuern",
    rotateNeedsWrite: "Zum Erneuern des Schlüssels ist die Rolle Schreiben nötig.",
    dataRetention: "Datenaufbewahrung",
    retentionText:
        "Einzelne Ereignisse werden {days} Tage aufbewahrt und dann gelöscht. Tagessummen und Zahlen aktiver Nutzer werden unbegrenzt aufbewahrt, damit Ihr Verlauf erhalten bleibt, wenn die Details verfallen.",
    exportRaw: "Rohereignisse exportieren",
    exportLead:
        "Jedes Ereignis der letzten 7, 30 oder 90 Tage als CSV. Jeder Export ersetzt Besucher-IDs durch Tokens, die nur innerhalb der Datei übereinstimmen.",
    days: "Tage",
    downloadRaw: "Rohereignisse herunterladen",
    deleteProject: "Projekt löschen",
    deleteLead:
        "Das Löschen von {name} entfernt seine Ereignisse, seine Summen und seinen Schreibschlüssel. Das kann nicht rückgängig gemacht werden.",
    typeToConfirm: "Geben Sie <name>{name}</name> zur Bestätigung ein",
    deleteThis: "Dieses Projekt löschen",
    nameNotSaved: "Dieser Name konnte nicht gespeichert werden.",
    renamedTo: "Umbenannt in {name}.",
    confirmBeforeRotating: "Bestätigen Sie die Änderung, bevor Sie den Schlüssel erneuern.",
    keyNotRotated: "Der Schlüssel konnte nicht erneuert werden.",
    keyRotated:
        "Schreibschlüssel erneuert. Aktualisieren Sie Ihr Installations-Snippet, um weiter Ereignisse zu senden.",
    originsNotSaved: "Die zugelassenen Domains konnten nicht gespeichert werden.",
    originsSaved: "Zugelassene Domains gespeichert.",
    uninstallPageHeading: "Nach einer Deinstallation",
    uninstallPageLabel: "Diese Seite öffnen",
    uninstallPageHelp:
        "Wenn jemand Ihre Erweiterung entfernt, öffnet der Browser diese Seite, sofern die Person Nutzungsdaten erlaubt: Hat sie sie abgeschaltet, löscht das SDK den Deinstallationslink. AnalyticsTrend zählt zuerst die Deinstallation und schickt die Person dann ohne jede Kennung hierher. Leer lassen für eine leere Seite.",
    uninstallPageSaved: "Seite nach der Deinstallation gespeichert.",
    uninstallPageNotSaved: "Die Seite nach der Deinstallation konnte nicht gespeichert werden.",
    uninstallPageNeedsWrite:
        "Nur Mitglieder, die das Projekt ändern dürfen, können diese Seite festlegen.",
    storageHeading: "Speicherung",
    storageIsOff:
        "Die Speicherung ist aus: Auf den Geräten der Besucher wird nichts gespeichert. Ein Besucher wird nur für einen Tag erkannt, daher enthalten Bindung, neue und wiederkehrende Besucher sowie Pfade und Funnels über Mitternacht hinaus ihn nicht.",
    storageIsOn:
        "Die Speicherung ist an: Das Skript behält eine zufällige ID im Browser jedes Besuchers, daher funktionieren die Bindung und alle anderen Berichte über Tage hinweg.",
    storageTurnOnEffect:
        'Mit eingeschalteter Speicherung bleibt eine zufällige ID im Browser jedes Besuchers. In der EU und im Vereinigten Königreich braucht das meist zuerst die Einwilligung des Besuchers: Geben Sie data-storage="on" nur Besuchern, die zugestimmt haben. Jeder Besucher beginnt als neu, da nichts gespeichert war, um ihn wiederzuerkennen.',
    storageTurnOffEffect:
        'Frühere Besucher lassen sich danach mit niemandem mehr verknüpfen, daher wachsen die Kohorten der Bindung ab heute nicht mehr. Nehmen Sie data-storage="on" auch aus dem Snippet: Das Skript entfernt dann die alte ID beim nächsten Besuch aus dem Browser jedes Besuchers.',
    storageWhenLink: "Wann Sie die Speicherung einschalten",
    storageConfirm: "Ich verstehe, was sich ändert",
    storageTurnOn: "Speicherung einschalten",
    storageTurnOff: "Speicherung ausschalten",
    confirmBeforeStorage: "Bestätigen Sie die Änderung, bevor Sie die Speicherung ändern.",
    storageSaved: "Speicherung gespeichert.",
    storageNotSaved: "Die Speicherung konnte nicht gespeichert werden.",
    storageNeedsWrite:
        "Nur Mitglieder, die das Projekt ändern dürfen, können die Speicherung ändern.",
    storageSnippetStoresId:
        "Das Snippet dieser Website speichert noch eine ID. Aktualisieren Sie das Skript, oder schalten Sie die Speicherung in den Projekteinstellungen ein.",
    storageSnippetStoresNothing:
        'Die Speicherung ist an, aber das Snippet dieser Website speichert nichts. Fügen Sie data-storage="on" hinzu, um die Bindung zu behalten.',
    originNotAllowed: "Diese Herkunft konnte nicht zugelassen werden.",
    originAllowed: "{origin} ist zugelassen.",
    typeExactly: "Geben Sie {name} genau ein, um es zu löschen.",
    notDeleted: "Das Projekt konnte nicht gelöscht werden.",
    warningUnlisted:
        "Ereignisse kamen von {count} Domains: {origins}. Wenn einige davon nicht Ihnen gehören, tragen Sie die ein, die es tun.",
    warningRefused:
        "{count} Ereignisse von {origins} wurden abgewiesen. Wenn eine davon Ihnen gehört, lassen Sie sie zu.",
    originNone: "Keine Herkunft (kein Browser)",
    originOther: "Andere Herkünfte (über die 50 gezählten hinaus)",
    originFirefox: "Firefox-Erweiterungen",
    originSafari: "Safari-Erweiterungen",
    allowed: "Zugelassen",
    allowNamed: "{origin} zulassen",
    allow: "Zulassen",
    turnedAway: "Abgewiesen",
    allowedExtensions: "Zugelassene Erweiterungen",
    allowedDomains: "Zugelassene Domains",
    onlyThese: "Nur diese können Ereignisse an dieses Projekt senden:",
    anySite: "Jede Website kann Ereignisse an dieses Projekt senden.",
    limitText:
        "Das verhindert, dass Ihr Snippet auf der Website von jemand anderem wiederverwendet wird, und streunenden Traffic von Kopien Ihrer Erweiterung. Es kann niemanden aufhalten, der Ereignisse aus einem Skript sendet, denn ein Skript kann behaupten, von jeder Domain zu kommen.",
    extensionIdsLabel: "Zugelassene Erweiterungs-IDs, eine pro Zeile",
    domainsLabel: "Zugelassene Domains, eine pro Zeile",
    extensionIdsHint:
        "Die 32-stellige ID aus der Adresse im Chrome Web Store oder bei Edge Add-ons. Eine Erweiterung hat in jedem Store eine andere ID, tragen Sie also beide ein.",
    domainsHint:
        "example.com lässt diesen Host zu. *.example.com lässt seine Subdomains zu, aber nicht example.com selbst. Leer lassen, um jede Website anzunehmen.",
    acceptFirefoxSafari: "Ereignisse von Firefox und Safari annehmen",
    firefoxSafariHint:
        "Das lässt jede Firefox- oder Safari-Erweiterung herein, nicht nur Ihre, weil sich ihre Adressen bei jeder Installation ändern.",
    save: "Speichern",
    seenCaption: "Woher die Ereignisse in den letzten 30 Tagen kamen",
    origin: "Herkunft",
    events: "Ereignisse",
    lastSeen: "Zuletzt gesehen",
    status: "Status",
    installWith: "Installieren mit",
    npmPackage: "npm-Paket",
    scriptTag: "Script-Tag",
    webGuide: "Installationsanleitung für Websites",
    chromeGuide: "Installationsanleitung für Chrome",
    firefoxGuide: "Installationsanleitung für Firefox",
    installPackage: "Paket installieren",
    copyCommand: "Befehl kopieren",
    addToSite: "Zu Ihrer Website hinzufügen",
    addToBackground: "Zu Ihrem Hintergrundskript hinzufügen",
    copyCode: "Code kopieren",
    singlePageApp:
        'Eine Single-Page-App? Fügen Sie <code>pageViews: "history"</code> zu <code>init</code> hinzu, dann zählen Routenwechsel als Seitenaufrufe.',
    callInitBackground:
        "Rufen Sie initBackground auf der obersten Ebene des Hintergrundskripts auf, vor jedem await.",
    checkItWorks: "Prüfen, ob es funktioniert",
    loadAPage: "Laden Sie eine Seite Ihrer Website.",
    runYourApp: "Starten Sie Ihre App.",
    openExtension: "Öffnen Sie Ihre Erweiterung.",
    firstEventAppears:
        "Das erste Ereignis erscheint innerhalb von Sekunden unter Letzte Aktivität.",
    sendFromApp: "Ereignisse aus Ihrer App senden",
    anyApp: 'Jede App, die eine HTTP-Anfrage senden kann: mobil, Desktop, Server oder Spiel. Behalten Sie eine zufällige ID pro Nutzer, und setzen Sie <code>"location": false</code>, wenn ein Server im Namen eines Nutzers sendet.',
    appGuide: "Installationsanleitung für Apps",
    addTag: "Das Tag zu jeder Seite hinzufügen",
    copyTag: "Tag kopieren",
    inTheHead:
        "Im <code>{head}</code>. Es zählt beim Laden und bei jedem Routenwechsel von selbst einen Seitenaufruf. Lassen Sie die Version fest: Der Integritäts-Hash passt nur zu dieser Datei.",
    declareManifest: "Im Manifest angeben",
    copyManifest: "Manifest kopieren",
    mergeManifest:
        "Übernehmen Sie dies in Ihre <code>manifest.json</code>. Ersetzen Sie die ID durch Ihre eigene, etwa <code>name@yourdomain.com</code>: Firefox braucht eine, die kein anderes Add-on verwendet. <code>storage</code> ist die einzige Berechtigung, die das SDK braucht. Firefox fragt bei der Installation, ob Statistiken geteilt werden sollen, und das SDK sendet nichts ohne Zustimmung.",
    preferScript: "Lieber ein Script-Tag?",
    useScript: "Script-Tag verwenden",
    // Installing from a platform.
    platformGuide: "Installationsanleitung für {platform}",
    installPlugin: "Plugin installieren",
    wordpressUpload:
        "Laden Sie das ZIP des Plugins aus der <link>neuesten Version</link> herunter. Gehen Sie in WordPress zu Plugins → Neues Plugin hinzufügen → Plugin hochladen, wählen Sie die Datei und dann Jetzt installieren und Aktivieren.",
    wordpressFromStore:
        "Gehen Sie in WordPress zu Plugins → Neues Plugin hinzufügen, suchen Sie nach AnalyticsTrend und wählen Sie Jetzt installieren und Aktivieren.",
    wordpressUploadInstead: "Oder laden Sie das ZIP aus der <link>neuesten Version</link> hoch.",
    pasteKey: "Schreibschlüssel einfügen",
    wordpressPasteKey:
        "Gehen Sie zu Einstellungen → AnalyticsTrend, fügen Sie diesen Schlüssel ein und speichern Sie. Angemeldete Administratoren und Redakteure werden nicht gezählt; prüfen Sie es daher in einem privaten Fenster.",
    addTemplate: "Vorlage hinzufügen",
    gtmImport:
        "Laden Sie <link>template.tpl</link> herunter. Gehen Sie im Tag Manager zu Vorlagen → Tag-Vorlagen → Neu, öffnen Sie das Menü ⋮, wählen Sie Importieren, dann die Datei, und speichern Sie.",
    gtmFromGallery:
        "Gehen Sie im Tag Manager zu Vorlagen → Tag-Vorlagen → Galerie durchsuchen, suchen Sie nach AnalyticsTrend und fügen Sie die Vorlage Ihrem Arbeitsbereich hinzu.",
    gtmImportInstead: "Oder importieren Sie <link>template.tpl</link> von Hand.",
    addGtmTag: "Tag hinzufügen",
    gtmTag: "Gehen Sie zu Tags → Neu und wählen Sie AnalyticsTrend. Fügen Sie diesen Schlüssel ein, setzen Sie den Trigger auf Initialisierung – Alle Seiten und senden Sie den Container.",
    addWebflowApp: "AnalyticsTrend-App hinzufügen",
    webflowFromApp:
        "Öffnen Sie in Webflow das Apps-Panel, suchen Sie AnalyticsTrend im Marketplace und installieren Sie die App auf Ihrer Website. Sie fragt nach diesem Schlüssel, fügt das Script jeder Seite hinzu und entfernt es wieder, wenn Sie die App deinstallieren.",
    webflowPaidPlan:
        "Eigener Code braucht bei Webflow einen kostenpflichtigen Site-Plan oder Workspace-Plan.",
    publishSite: "Website veröffentlichen",
    webflowPublish:
        "Eigener Code läuft nur auf der veröffentlichten Website; veröffentlichen Sie sie also, bevor Sie prüfen.",
    ghostHead:
        "Gehen Sie in Ghost Admin zu Settings → Code injection, fügen Sie dies unter Site header ein und speichern Sie.",
    usingFramework: "Sie nutzen ein Framework?",
    codeLanguage: "Sprache",
    codeOf: "{language}-Code",
    fullExample:
        "<link>Das vollständige {language}-Beispiel ansehen</link>, mit Warteschlange und Wiederholung, auf GitHub.",
    trend14: "Trend über 14 Tage",
    trendOf: "Trend von {name}",
    finishSetup: "Einrichtung abschließen",
    // Importing history.
    importHistory: "Verlauf importieren",
    importPanelLead:
        "Übernehmen Sie Ihren Verlauf aus Google Analytics, Plausible oder Fathom, damit Ihre Diagramme dort weitergehen, wo er aufhört.",
    importNone: "Noch nichts importiert.",
    importSourceGa4: "Google Analytics",
    importSourcePlausible: "Plausible",
    importSourceFathom: "Fathom",
    importDays: "{from} bis {to}",
    importQueued: "Wartet auf den Start",
    importRunning: "Wird importiert, {percent} erledigt",
    importDone: "Importiert",
    importFailed: "Abgebrochen",
    importWithheld: "Google hat zum Schutz der Privatsphäre einige kleine Zahlen weggelassen.",
    importDelete: "Löschen",
    importDeleted: "Der Import wurde gelöscht, mitsamt seinen Tagen.",
    importNotDeleted: "Der Import konnte nicht gelöscht werden.",
    importWhatTitle: "Was übernommen wird",
    importCarries:
        "Besucher, Seitenaufrufe, Besuche, Absprungrate und Besuchsdauer; Seiten und Einstiegsseiten; Kanäle, Quellen und Kampagnen; Länder, Regionen, Geräte und Sprachen; und die Tagessumme jedes Ereignisses.",
    importNotCarried:
        "Trichter, Pfade, Bindung, Versionen und Umsatz lassen sich nicht importieren, ebenso nichts über eine einzelne Person: Die Summen der anderen Tools enthalten sie nicht.",
    importNumbers:
        "Importierte Tage sind addierte Tagessummen. Ein Besucher, der an mehreren importierten Tagen kam, zählt einmal pro Tag, daher zeigt ein Zeitraum importierter Tage mehr Besucher als das andere Tool. Die Tage gelten in der Zeitzone des anderen Tools.",
    importStops:
        "Der Verlauf endet am Tag vor dem ersten eigenen Ereignis dieses Projekts, damit kein Tag doppelt zählt.",
    importFree: "Importe sind kostenlos und zählen nie zu Ihren monatlichen Ereignissen.",
    importGoogleLead:
        "Melden Sie sich mit Google an und wählen Sie eine GA4-Property. AnalyticsTrend liest sie einmal und vergisst den Zugriff danach.",
    importGoogleButton: "Mit Google anmelden",
    importGoogleOff: "Auf diesem Server noch nicht verfügbar.",
    importProperty: "GA4-Property",
    importHostname: "Zu importierende Website",
    importHostnameLead:
        "Diese Property hat mehr als eine Website erfasst. Wählen Sie die, die dieses Projekt misst.",
    importFirstDay: "Erster zu importierender Tag",
    importFirstDayHint: "Leer lassen, um alles zu importieren.",
    importStart: "Import starten",
    importPlausibleLead:
        "Öffnen Sie in Plausible die Website-Einstellungen, dann Imports & Exports, und wählen Sie den CSV-Export. Laden Sie die ZIP-Datei, die Sie erhalten, hier hoch, bis zu 50 MB.",
    importFile: "Exportdatei (.zip)",
    importUpload: "Hochladen und importieren",
    importHostnames:
        "Dieser Export enthält mehr als eine Website ({hostnames}), und sie wurden zusammen importiert.",
    importFathomLead:
        "Fügen Sie ein API-Token aus Fathom ein (Settings, dann API) mit Lesezugriff. Es wird nur aufbewahrt, solange der Import läuft, und jede Anfrage des Imports zählt zu Ihren Fathom-Seitenaufrufen.",
    importToken: "API-Token",
    importConnect: "Verbinden",
    importSite: "Fathom-Website",
    importOverlap: "Diese Tage überschneiden sich mit Ihrem {source}-Import. Ersetzen?",
    importReplace: "Ersetzen",
    importReplaceUpload: "Einen Import ersetzen, mit dem sich diese Tage überschneiden",
    importStarted:
        "Der Import hat begonnen. Er läuft im Hintergrund, und jeder Admin erhält eine E-Mail, wenn er fertig ist.",
    importBack: "Zurück zu den Einstellungen",
    importChoose: "Property wählen",
    importGoogleRefused:
        "Google hat keinen Zugriff gewährt, daher wurde nichts importiert. Versuchen Sie es erneut.",
    importDeleteNamed: "{source}-Import löschen",
    importTooLarge:
        "Diese Datei ist größer als 50 MB. Exportieren Sie einen kürzeren Zeitraum aus Plausible und laden Sie jeden Teil hoch.",
    importTruncated:
        "Fathom liefert höchstens {rows} Zeilen pro Tag, daher fehlen an den stärksten Tagen die kleinsten Seiten oder Quellen.",
    // The Webflow app's page; each refusal as the API words it.
    webflowPageTitle: "AnalyticsTrend zu Webflow hinzufügen",
    webflowAddTitle: "AnalyticsTrend zu {site} hinzufügen",
    webflowPasteLead:
        "Fügen Sie den Schreibschlüssel Ihres Website-Projekts ein. Sie finden ihn auf der Einrichtungsseite des Projekts in AnalyticsTrend; er beginnt mit wk_.",
    webflowKeyLabel: "Schreibschlüssel",
    webflowAdd: "Jeder Seite hinzufügen",
    webflowLinkEvents: "Klicks auf Links zu anderen Websites und Datei-Downloads zählen",
    webflowInstalledTitle: "AnalyticsTrend ist auf {site}",
    webflowInstalledWith: "Hinzugefügt mit <code>{key}</code>.",
    webflowInstalledLinks:
        "Es zählt außerdem Klicks auf Links zu anderen Websites und Datei-Downloads.",
    webflowChange: "Ändern",
    webflowRemove: "Entfernen",
    webflowDoneTitle: "Jeder Seite hinzugefügt",
    webflowDoneLead:
        "Veröffentlichen Sie Ihre Website in Webflow, damit gezählt wird: Eigener Code läuft nur auf der veröffentlichten Website. Um es später zu ändern oder zu entfernen, öffnen Sie die App erneut im Apps-Panel Ihrer Website.",
    webflowRemovedTitle: "Von jeder Seite entfernt",
    webflowRemovedLead:
        "Veröffentlichen Sie Ihre Website in Webflow, damit das Script von der Live-Website verschwindet. AnalyticsTrend hat keinen Zugriff mehr auf Ihre Website.",
    webflowExpiredTitle: "Öffnen Sie die App erneut in Webflow",
    webflowExpiredLead:
        "Diese Seite kann Ihre Website eine Stunde lang ändern, nachdem Webflow Sie hierher geschickt hat. Öffnen Sie die App im Apps-Panel Ihrer Website, um zurückzukehren.",
    webflowOffTitle: "Hinzufügen über Webflow ist nicht verfügbar",
    webflowRefusedTitle: "Keine Verbindung zu Webflow",
    webflowOffRefusal:
        "AnalyticsTrend lässt sich gerade nicht über Webflow hinzufügen. Versuchen Sie es später erneut oder schreiben Sie an info@analyticstrend.com.",
    webflowRefusedRefusal:
        "Webflow hat keinen Zugriff auf Ihre Website gegeben. Öffnen Sie die AnalyticsTrend-App in Webflow erneut und erlauben Sie den Zugriff.",
    webflowOneSiteRefusal:
        "Webflow hat Zugriff auf mehr als eine Website gegeben. Öffnen Sie die App erneut und erlauben Sie den Zugriff auf nur eine Website.",
    webflowExpiredRefusal:
        "Diese Verbindung zu Webflow ist beendet. Öffnen Sie die AnalyticsTrend-App in Webflow erneut.",
    webflowBadKeyRefusal:
        "Das ist kein Schreibschlüssel. Kopieren Sie ihn von der Einrichtungsseite Ihres Projekts in AnalyticsTrend: Er beginnt mit wk_, gefolgt von 32 Buchstaben und Ziffern.",
    webflowNotWebsiteRefusal:
        "Dieser Schreibschlüssel gehört zu einem Erweiterungs- oder App-Projekt. Fügen Sie den Schlüssel eines Website-Projekts ein.",
    webflowNoProjectRefusal:
        "Kein Projekt hat diesen Schreibschlüssel. Prüfen Sie, ob Sie ihn vollständig kopiert haben.",
    webflowFailedRefusal:
        "Webflow hat die Änderung nicht übernommen. Versuchen Sie es gleich noch einmal.",
    webflowRateRefusal:
        "Zu viele Versuche aus diesem Netzwerk in dieser Stunde. Versuchen Sie es später erneut.",
} satisfies Catalog<typeof en>;
