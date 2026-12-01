import type { Catalog } from "../../catalog.ts";
import type en from "../en/auth.ts";

export default {
    email: "E-Mail",
    password: "Passwort",
    createAccount: "Konto erstellen",
    createAnAccount: "Ein Konto erstellen",
    somethingWrong: "Etwas ist schiefgelaufen",
    backToSignIn: "Zurück zur Anmeldung",

    signupTitle: "Erstellen Sie Ihr Konto",
    alreadyHave: "Sie haben schon ein Konto? <signin>Anmelden</signin>.",
    inviteCode: "Einladungscode",
    // A self-hosted copy's signup (lib/site.tsx).
    setupCode: "Einrichtungscode",
    setupCodeHint: "Der Server hat ihn beim Start in sein Protokoll geschrieben.",
    signupClosed:
        "Die Registrierung ist hier geschlossen. Bitten Sie einen Admin Ihres Teams um eine Einladung.",
    runBy: "Diese Kopie von AnalyticsTrend wird von {organisation} betrieben, die für Ihre Daten verantwortlich ist.",
    accountName: "Kontoname",
    passwordRule: "Mindestens 12 Zeichen.",
    leaveBlank: "Dieses Feld leer lassen",
    productNews: "Schicken Sie mir gelegentlich Produktneuigkeiten",
    acceptsTerms:
        "Mit dem Erstellen eines Kontos akzeptieren Sie die <terms>Bedingungen</terms> und die <privacy>Datenschutzerklärung</privacy>.",
    couldNotCreate: "Das Konto konnte nicht erstellt werden.",
    tooManySignups:
        "Aus diesem Netzwerk wurden heute schon zwei Konten erstellt. Versuchen Sie es morgen, oder bitten Sie eine Kollegin oder einen Kollegen, Sie einzuladen.",

    signInTitle: "Anmelden",
    forgotPassword: "Passwort vergessen?",
    newHere: "Neu hier? <signup>Erstellen Sie ein Konto</signup>.",
    wrongEmailOrPassword: "E-Mail oder Passwort ist falsch",
    passwordChanged: "Ihr Passwort wurde geändert. Melden Sie sich mit dem neuen an.",
    tookTooLong: "Das hat zu lange gedauert. Melden Sie sich erneut an.",

    forgotTitle: "Passwort zurücksetzen",
    remembered: "Doch wieder eingefallen? <signin>Anmelden</signin>.",
    resetSent:
        "Wenn ein Konto diese Adresse verwendet, ist ein Link zum Festlegen eines neuen Passworts unterwegs. Er funktioniert eine Stunde lang. Sehen Sie im Spam-Ordner nach, wenn er in ein paar Minuten nicht angekommen ist.",
    forgotLead:
        "Geben Sie die E-Mail ein, mit der Sie sich registriert haben, und wir schicken Ihnen einen Link, um ein neues Passwort festzulegen.",
    sendLink: "Link senden",
    enterSignupEmail: "Geben Sie die E-Mail-Adresse ein, mit der Sie sich registriert haben",
    newPasswordTitle: "Neues Passwort festlegen",
    linkExpiredAsk: "Link abgelaufen? <request>Fordern Sie einen neuen an</request>.",
    newPassword: "Neues Passwort",
    newPasswordRule:
        "Mindestens 12 Zeichen. Jedes Gerät, das mit dem alten Passwort angemeldet ist, wird abgemeldet.",
    setNewPassword: "Neues Passwort speichern",
    linkIncomplete:
        "Dieser Link ist unvollständig. Öffnen Sie den Link aus der E-Mail erneut, oder <request>fordern Sie einen neuen an</request>.",
    resetFailed:
        "Das hat nicht geklappt. Fordern Sie einen neuen Link an und versuchen Sie es noch einmal.",

    codeTitle: "Code eingeben",
    useAppCode: "Stattdessen einen Code aus der App verwenden",
    useRecoveryCode: "Stattdessen einen Wiederherstellungscode verwenden",
    lostAuthenticator: "Authenticator verloren?",
    recoveryLead:
        "Geben Sie einen der Wiederherstellungscodes ein, die Sie beim Einrichten der Zwei-Faktor-Anmeldung gespeichert haben. Jeder funktioniert einmal.",
    codeLead:
        "Öffnen Sie Ihre Authenticator-App oder Ihren Passwortmanager und geben Sie den 6-stelligen Code für AnalyticsTrend ein.",
    recoveryCode: "Wiederherstellungscode",
    code: "Code",
    trustBrowser: "Diesem Browser 30 Tage lang vertrauen",
    trustDescription:
        "Bis dahin wird hier kein Code verlangt. Auf einem gemeinsam genutzten Computer nicht ankreuzen.",
    continue: "Weiter",

    setupTitle: "Zwei-Faktor-Anmeldung einrichten",
    setupLead:
        "Jeder AnalyticsTrend-Login verlangt neben dem Passwort einen Code aus einer Authenticator-App. Das dauert eine Minute.",
    scanStep:
        "<strong>Scannen Sie dies</strong> mit Ihrer Authenticator-App oder Ihrem Passwortmanager.",
    qrLabel: "QR-Code für Ihre Authenticator-App",
    orEnterKey: "Oder geben Sie diesen Schlüssel ein",
    copyKey: "Schlüssel kopieren",
    enterCodeStep: "<strong>Geben Sie den Code ein</strong>, den sie anzeigt.",
    turnOn: "Zwei-Faktor-Anmeldung einschalten",
    saveCodesTitle: "Speichern Sie Ihre Wiederherstellungscodes",
    saveCodesLead:
        "Wenn Sie Ihren Authenticator verlieren, meldet Sie jeder Code einmal an. Sie werden nur dieses eine Mal angezeigt.",
    recoveryCodes: "Wiederherstellungscodes",
    recoveryCodesFile: "AnalyticsTrend-Wiederherstellungscodes",
    copy: "Kopieren",
    download: "Herunterladen",
    savedThem: "Ich habe sie an einem sicheren Ort gespeichert",
    continueToDashboard: "Weiter zum Dashboard",

    checkEmailTitle: "Sehen Sie in Ihre E-Mails",
    emailedLead:
        "Wir haben einen Link an Ihre E-Mail-Adresse geschickt. Sobald Sie ihn bestätigen, wird die Zwei-Faktor-Anmeldung nach 7 Tagen entfernt, und Sie richten sie bei Ihrer nächsten Anmeldung neu ein.",
    emailedAdmins:
        "Jeder Admin Ihrer Konten wird informiert, und jeder von ihnen kann es abbrechen. Sie auch, indem Sie sich vorher mit einem Code anmelden.",
    emailedWait:
        "Die Wartezeit macht es sicher: Wer nur Ihr Passwort und Ihr Postfach hat, kommt nicht früher hinein.",
    resetWaitingTitle: "Eine Zurücksetzung wartet bereits",
    removedOn:
        "Die Zwei-Faktor-Anmeldung für diesen Login wird am {day} entfernt, und Sie richten sie bei Ihrer nächsten Anmeldung neu ein.",
    adminsWereTold:
        "Jeder Admin Ihrer Konten wurde informiert, und jeder von ihnen kann es abbrechen. Sie auch, indem Sie sich vorher mit einem Code anmelden.",
    backToCode: "Zurück zum Code",
    useRecoveryLead:
        "<recovery>Verwenden Sie einen Wiederherstellungscode</recovery>, einen der zehn, die Sie beim Einrichten gespeichert haben.",
    askAdminLead:
        "Oder bitten Sie einen Admin Ihres Kontos, sie unter Mitglieder zurückzusetzen. Sie richten sie dann bei Ihrer nächsten Anmeldung neu ein.",
    resetByEmailLead:
        "Oder setzen Sie sie per E-Mail zurück. Wir schicken einen Link an Ihre Adresse; sobald Sie ihn bestätigen, wird die Zwei-Faktor-Anmeldung nach 7 Tagen entfernt, und jeder Admin Ihrer Konten wird informiert. Die Wartezeit schützt Ihr Konto vor jemandem, der nur Ihr Passwort hat.",
    noEmailEither:
        "Wenn Sie auch nicht mehr in Ihre E-Mails kommen, stellen Sie zuerst Ihre E-Mail-Adresse wieder her.",
    emailResetLink: "Link zum Zurücksetzen per E-Mail senden",
    couldNotSend: "Das konnte nicht gesendet werden. Versuchen Sie es gleich noch einmal.",

    linkExpiredTitle: "Dieser Link ist abgelaufen",
    linkExpiredLead:
        "Er war älter als eine Stunde oder wurde schon verwendet. Melden Sie sich an und wählen Sie erneut Authenticator verloren?, um einen neuen zu erhalten.",
    resetIsWaitingTitle: "Die Zurücksetzung wartet",
    resetTwoFactorTitle: "Zwei-Faktor-Anmeldung zurücksetzen",
    resetFor:
        "Für <strong>{email}</strong>. Die Zwei-Faktor-Anmeldung wird 7 Tage nach Ihrer Bestätigung entfernt, und jeder Admin Ihrer Konten wird informiert, damit jeder von ihnen es stoppen kann.",
} satisfies Catalog<typeof en>;
