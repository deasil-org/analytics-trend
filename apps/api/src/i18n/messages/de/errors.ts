import type { Catalog } from "../../catalog.ts";
import type en from "../en/errors.ts";

export default {
    notSignedIn: "Nicht angemeldet",
    signupFieldsWithCode: "Einladungscode, E-Mail und Kontoname sind erforderlich",
    signupFields: "E-Mail und Kontoname sind erforderlich",
    notAnEmail: "Das sieht nicht nach einer E-Mail-Adresse aus",
    passwordTooShort: "Das Passwort muss mindestens {min} Zeichen lang sein",
    accountExists: "Für diese E-Mail gibt es bereits ein Konto",
    inviteInvalid: "Dieser Einladungscode ist nicht gültig",
    signupClosed:
        "Die Registrierung ist hier geschlossen. Bitten Sie einen Admin Ihres Teams um eine Einladung.",
    setupCodeInvalid:
        "Dieser Einrichtungscode stimmt nicht. Der Server hat ihn beim Start in sein Protokoll geschrieben.",
    wrongEmailOrPassword: "E-Mail oder Passwort ist falsch",
    tooManySignIns: "Zu viele Anmeldeversuche. Versuchen Sie es in 15 Minuten noch einmal.",
    enterSignupEmail: "Geben Sie die E-Mail-Adresse ein, mit der Sie sich registriert haben",
    resetLinkExpired:
        "Dieser Link zum Zurücksetzen ist abgelaufen oder wurde schon verwendet. Fordern Sie einen neuen an.",
    sendOnBoolean: "Senden Sie on: true oder false",
    wrongCode: "Dieser Code stimmt nicht. Codes ändern sich alle 30 Sekunden.",
    signInAgain: "Melden Sie sich erneut an",
    tooManyCodes: "Zu viele Codes. Versuchen Sie es später noch einmal.",
    setUpFirst: "Richten Sie zuerst die Zwei-Faktor-Anmeldung ein",
    alreadySetUp: "Die Zwei-Faktor-Anmeldung ist bereits eingerichtet",
    scanFirst: "Scannen Sie zuerst den Code",
    tooManyEmails: "Zu viele E-Mails. Versuchen Sie es in einer Stunde noch einmal.",
    linkExpired: "Dieser Link ist abgelaufen oder wurde schon verwendet.",
    startAgain: "Beginnen Sie neu unter Konto → Allgemein",
    notALanguage: "Wählen Sie Englisch, Französisch, Spanisch, Portugiesisch oder Deutsch",
    notFound: "Nicht gefunden",

    noSuchProject: "Projekt nicht gefunden",
    noSuchAccount: "Konto nicht gefunden",
    notInAnyAccount: "Sie sind in keinem Konto",
    roleIsRead: "Ihre Rolle in {account} ist Lesen",
    roleIsWrite: "Ihre Rolle in {account} ist Schreiben",
    roleIsAdmin: "Ihre Rolle in {account} ist Admin",

    confirmLinkDead: "Dieser Link ist abgelaufen oder wurde schon verwendet.",
    threeLinksToday:
        "Heute wurden schon drei Links gesendet. Sehen Sie in Ihrem Spam-Ordner nach, oder versuchen Sie es morgen noch einmal.",
    emailNotSent:
        "Die E-Mail konnte nicht gesendet werden. Versuchen Sie es in ein paar Minuten noch einmal.",
    noSuchLogin: "Login nicht gefunden",
    typeEmailToDelete: "Geben Sie Ihre E-Mail genau ein, um Ihr Login zu löschen",
    deleteAccountsFirst: "Löschen Sie zuerst diese Konten: Sie sind ihr einziger Admin",
    noSuchMember: "Mitglied nicht gefunden",
    resetOwnOnGeneral: "Setzen Sie Ihre eigene unter Konto → Allgemein zurück",
    memberOfOtherAccounts:
        "Diese Person gehört auch zu einem Konto, das Sie nicht verwalten. Sie kann ihren Authenticator selbst über die Anmeldeseite zurücksetzen.",
    nameRequired: "Ein Name ist erforderlich, bis zu {max} Zeichen",
    inviteCodeRequired:
        "Solange AnalyticsTrend in der Beta ist, ist ein Einladungscode erforderlich",
    chooseTimeZone: "Wählen Sie eine Zeitzone aus der Liste",
    typeAccountToDelete: "Geben Sie {account} genau ein, um es zu löschen",
    accountNotDeletedNow:
        "Das Konto konnte gerade nicht gelöscht werden. Es wurde nichts entfernt. Versuchen Sie es in ein paar Minuten noch einmal.",
    sendRoleOrTokens: "Senden Sie role oder tokensAllowed.",
    roleChoice: "Die Rolle muss read, write oder admin sein",
    mustBeBoolean: "{field} muss true oder false sein",
    lastAdmin:
        "{account} braucht mindestens einen Admin. Machen Sie zuerst jemand anderen zum Admin.",
    unsubscribeInvalid: "Dieser Abmeldelink ist nicht gültig",

    noSuchInvitation: "Einladung nicht gefunden",
    addressHasLogin: "Diese Adresse hat bereits ein Login. Melden Sie sich an, um beizutreten.",
    invitationClosed:
        "Diese Einladung ist abgelaufen oder wurde zurückgezogen. Bitten Sie um eine neue.",
    invitationIsFor: "Diese Einladung gilt für {email}",
    confirmBeforeInviting: "Bestätigen Sie Ihre E-Mail-Adresse, bevor Sie jemanden einladen.",
    markedExternal: "{email} liegt außerhalb von {domains} und wird als Extern markiert.",
    alreadyMember: "{email} ist bereits Mitglied",
    betaFull:
        "In der kostenlosen Testphase hat ein Konto höchstens {limit} Personen, offene Einladungen mitgezählt. Ziehen Sie zuerst eine Einladung zurück oder entfernen Sie ein Mitglied.",
    teamFull:
        "Dieses Konto hat höchstens {limit} Personen, offene Einladungen mitgezählt. Ziehen Sie zuerst eine Einladung zurück oder entfernen Sie ein Mitglied.",

    noSuchDomain: "Domain nicht gefunden",
    checkedMomentsAgo: {
        one: "Gerade eben geprüft. Versuchen Sie es in {count} Sekunde noch einmal.",
        other: "Gerade eben geprüft. Versuchen Sie es in {count} Sekunden noch einmal.",
    },
    enterDomain: "Geben Sie eine Domain ein, etwa acme.com",
    justTheDomain: "Geben Sie nur die Domain ein, etwa acme.com",
    ipNotDomain: "Eine IP-Adresse ist keine Domain",
    domainNeedsDot: "Eine Domain hat mindestens einen Punkt, etwa acme.com",
    domainOnAccount: "{domain} ist bereits in diesem Konto",
    domainVerified: "{domain} ist bereits bestätigt",
    domainPending: "{domain} wartet bereits auf Freigabe",
    publicProvider:
        "{domain} ist ein öffentlicher E-Mail-Anbieter und kann keiner Organisation gehören.",

    choosePlan: "Wählen Sie starter, growth, pro oder scale",
    chooseInterval: "Wählen Sie month oder year",
    chooseBillingCurrency: "Wählen Sie usd, cad oder eur",
    billingNotOpen: "Die Abrechnung ist noch nicht geöffnet",
    noSubscription: "Dieses Konto hat kein Abonnement, das sich verwalten ließe",
    signatureMismatch: "Die Signatur stimmt nicht",

    projectKind: "Die Art muss 'web', 'extension' oder 'app' sein",
    originsList: "allowedOrigins muss eine Liste sein",
    uninstallPageInvalid:
        "Die Seite muss eine https-Adresse sein, etwa https://example.com/auf-wiedersehen",
    uninstallPageKind: "Nur ein Erweiterungsprojekt hat eine Seite nach der Deinstallation",
    appAnyOrigin:
        "Eine App nimmt Anfragen von überall an: Ihr Schreibschlüssel ist ihr Berechtigungsnachweis",
    originExtensionId:
        "{entry}: Eine Erweiterungs-ID besteht aus 32 Buchstaben von a bis p, wie in der Adresse ihrer Store-Seite",
    originDomainRule: "{entry}: Geben Sie eine Domain wie example.com oder *.example.com ein",
    originWildcard: "{entry}: Nach einem Platzhalter muss eine Domain folgen, etwa *.example.com",
    originsAtMost: "Höchstens {max} Einträge",
    originNotListable:
        "Dieser Ursprung kann nicht aufgeführt werden; verwenden Sie die Einstellung für Firefox und Safari",
    noSuchToken: "Token nicht gefunden",
    tokensNotAllowed: "Kein Admin hat Ihnen in diesem Konto Zugriffstokens erlaubt.",
    tokenKind: "Die Art muss read oder manage sein.",
    manageTokenRole:
        "Nur Mitglieder mit Schreiben und Admin können ein Token erstellen, das Projekte erstellt sowie Ziele und Funnels ändert.",
    tokenExpiry: "Der Ablauf muss 1w, 2w, 1m oder 6m sein.",
    maxTokens:
        "Sie können in diesem Konto höchstens {max} Tokens haben. Widerrufen Sie zuerst eines.",
    oauthInvalidClient:
        "Diese App konnte nicht erkannt werden und kann sich daher nicht verbinden.",
    oauthInvalidRedirect:
        "Diese App wollte Sie zu einer Adresse zurückschicken, die sie nicht registriert hat, und kann sich daher nicht verbinden.",
    oauthBadRequest: "Dieser Anmeldelink ist unvollständig. Beginnen Sie in Ihrer App neu.",
    oauthTooMany: "Zu viele Anfragen, eine App zu verbinden. Versuchen Sie es später noch einmal.",
    demoBusy: "Die Demo ist ausgelastet. Versuchen Sie es gleich noch einmal.",
    exportRunning: "Es läuft bereits ein Export.",

    noSuchGoal: "Ziel nicht gefunden",
    noSuchFunnel: "Funnel nicht gefunden",
    nameLength: "Der Name muss 1 bis {max} Zeichen lang sein.",
    maxGoals: "Ein Projekt kann höchstens {max} Ziele haben.",
    goalExists: "Ein Ziel namens „{name}“ gibt es bereits.",
    goalInFunnel: "Dieses Ziel ist ein Schritt im Funnel „{name}“.",
    revenueBoth: "Umsatz braucht eine Eigenschaft und eine Währung.",
    revenueOwnProperty:
        "Umsatz kommt aus einer eigenen Eigenschaft, nicht aus einer, die mit $ beginnt.",
    propertyNameLength: "Ein Eigenschaftsname ist höchstens {max} Zeichen lang.",
    chooseCurrency: "Wählen Sie eine Währung aus der Liste.",
    goalNeedsNameRule: "Ein Ziel braucht einen Namen und eine Regel.",
    revenueEventOnly: "Nur ein Ereignisziel kann Umsatz haben.",
    pagesWebsiteOnly: "Nur eine Website hat Seiten, aus denen sich ein Ziel machen lässt.",
    pageStartsSlash: "Eine Seite beginnt mit /.",
    pageLength: "Eine Seite ist höchstens {max} Zeichen lang.",
    pageStar: "Ein * darf nur am Ende einer Seite stehen, um alles darunter zu erfassen.",
    screensAppOnly: "Nur eine App hat Screens, aus denen sich ein Ziel machen lässt.",
    screenNeedsName: "Ein Screen-Ziel braucht den Namen eines Screens.",
    screenLength: "Ein Screen ist höchstens {max} Zeichen lang.",
    screenStar:
        "Ein * darf nur am Ende eines Screens stehen, um jeden Screen zu erfassen, der so beginnt.",
    goalKinds: "Ein Ziel ist ein Ereignis, eine Seite oder ein Screen.",
    eventNameRule:
        "Ein Ereignisname besteht aus 1 bis 64 Kleinbuchstaben, Ziffern und Unterstrichen.",
    engagementNotGoal:
        "page_engagement ist das eigene Signal des SDK für sichtbare Zeit und kann daher kein Ziel sein.",
    propertyBoth: "Eine Eigenschaft braucht einen Namen und einen Wert.",
    reservedProperties:
        "Von den Eigenschaften, die AnalyticsTrend hinzufügt, lassen sich nur $host, $file und $form verwenden.",
    propertyValueLength: "Ein Eigenschaftswert ist höchstens {max} Zeichen lang.",
    funnelWindow: "Das Zeitfenster muss 1h, 1d oder 7d sein.",
    funnelSteps: "Ein Funnel hat {min} bis {max} Schritte.",
    differentGoals: "Jeder Schritt muss ein anderes Ziel sein.",
    projectGoals: "Jeder Schritt muss eines der Ziele dieses Projekts sein.",
    maxFunnels: "Ein Projekt kann höchstens {max} Funnels haben.",
    funnelExists: "Einen Funnel namens „{name}“ gibt es bereits.",

    limitRange: "limit muss zwischen 1 und {max} liegen",
    dimensionOneOf: "dimension muss eine von {dimensions} sein",
    dimensionRegion: "die Dimension region braucht einen Filter auf country",
    funnelRequired: "funnel ist erforderlich",
    modeChoice: "mode muss entry, after oder before sein",
    depthRange: "depth muss zwischen {min} und {max} liegen",
    rowsRange: "rows muss zwischen {min} und {max} liegen",
    hideAtMost: "hide nimmt höchstens {max} Schritte",
    hiddenStepLength: "jeder ausgeblendete Schritt ist 1 bis {max} Zeichen lang",
    throughAtMost: "through nimmt höchstens {max} Schritte",
    modeNeedsAnchor: "der Modus {mode} braucht einen Schritt oder ein Ziel",
    anchorHidden: "der Schritt, an dem ein Pfad beginnt oder endet, kann nicht ausgeblendet werden",
    weeksPositive: "weeks muss eine positive ganze Zahl sein",
    filterShape: "filter muss dimension:wert sein, mit einer Dimension aus {dimensions}",
    filterValueLength: "die Werte von filter sind 1 bis {max} Zeichen lang",
    filterNotSet: "der filter-Wert (not set) gilt nur für die Tags channel, source und campaign",
    filterOnce: "filter darf jede Dimension nur einmal nennen",
    filterRegion: "ein Filter auf region braucht einen Filter auf country",
    fromToTogether: "from und to müssen zusammen angegeben werden",
    fromDate: "from muss ein Datum sein (JJJJ-MM-TT)",
    toDate: "to muss ein Datum sein (JJJJ-MM-TT)",
    fromAfterTo: "from darf nicht nach to liegen",
    fromBeforeCreated: "from darf nicht vor der Erstellung des Projekts liegen",
    toAfterToday: "to darf nicht nach heute liegen",
    rangeChoice: "range muss 7, 30, 90, 365 oder all sein",
    // Importing history.
    importWebOnly: "Nur ein Website-Projekt kann einen Verlauf importieren",
    importGoogleOff: "Der Import aus Google Analytics ist auf diesem Server nicht eingerichtet",
    importGoogleDenied:
        "Google hat keinen Zugriff gewährt, daher wurde nichts importiert. Versuchen Sie es erneut.",
    importNoSuch: "Diesen Import gibt es nicht",
    importOverlaps: "Diese Tage überschneiden sich mit einem bereits vorhandenen Import",
    importFathomToken:
        "Fathom hat dieses API-Token abgelehnt. Prüfen Sie es und fügen Sie es erneut ein.",
    importNotPlausible: "Das ist kein Plausible-Export: Es fehlt die Besucherdatei",
    importTooLarge: "Diese Datei ist größer als 50 MB oder wäre entpackt größer als 150 MB",
    importUnreadable:
        "Diese Datei konnte nicht gelesen werden. Laden Sie den Export erneut aus Plausible herunter.",
    importRate:
        "In dieser Stunde wurden zu viele Importe gestartet. Versuchen Sie es später erneut.",
    importTooMany: "Ein Projekt enthält höchstens 5 Importe. Löschen Sie zuerst einen.",
    importBusy: "Für dieses Projekt läuft bereits ein Import. Warten Sie, bis er fertig ist.",
    importProperty: "Diese Anmeldung kann diese Property oder Website nicht lesen",
    importBadDay: "Der erste Tag muss ein Datum wie 2023-01-31 sein",
    importNoDays:
        "Ab diesem ersten Tag gibt es nichts zu importieren: Er liegt nach dem letzten Tag, den dieses Projekt importieren kann",
    // Adding the script from Webflow.
    webflowOff:
        "AnalyticsTrend lässt sich gerade nicht über Webflow hinzufügen. Versuchen Sie es später erneut oder schreiben Sie an info@analyticstrend.com.",
    webflowRefused:
        "Webflow hat keinen Zugriff auf Ihre Website gegeben. Öffnen Sie die AnalyticsTrend-App in Webflow erneut und erlauben Sie den Zugriff.",
    webflowOneSite:
        "Webflow hat Zugriff auf mehr als eine Website gegeben. Öffnen Sie die App erneut und erlauben Sie den Zugriff auf nur eine Website.",
    webflowExpired:
        "Diese Verbindung zu Webflow ist beendet. Öffnen Sie die AnalyticsTrend-App in Webflow erneut.",
    webflowBadKey:
        "Das ist kein Schreibschlüssel. Kopieren Sie ihn von der Einrichtungsseite Ihres Projekts in AnalyticsTrend: Er beginnt mit wk_, gefolgt von 32 Buchstaben und Ziffern.",
    webflowNotWebsite:
        "Dieser Schreibschlüssel gehört zu einem Erweiterungs- oder App-Projekt. Fügen Sie den Schlüssel eines Website-Projekts ein.",
    webflowNoProject:
        "Kein Projekt hat diesen Schreibschlüssel. Prüfen Sie, ob Sie ihn vollständig kopiert haben.",
    webflowFailed:
        "Webflow hat die Änderung nicht übernommen. Versuchen Sie es gleich noch einmal.",
    webflowRate:
        "Zu viele Versuche aus diesem Netzwerk in dieser Stunde. Versuchen Sie es später erneut.",
} satisfies Catalog<typeof en>;
